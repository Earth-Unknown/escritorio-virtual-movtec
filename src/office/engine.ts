import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import {
  ACCESS_TTL_MS, DEFAULT_DAILY, ICE_SERVERS, ROOM, SUPABASE_KEY, SUPABASE_URL, TEAMS, isMasterTeam, teamName,
  type TeamId,
} from "../config";
import { renderStaticMap } from "./art";
import { drawAvatarFull, normalizeLook } from "./sprite";
import type {
  Avatar, AvatarClick, ChatMessage, ChatPayload, ChatScope, DailyConfig, Dir, KnockPayload, KnockPrompt,
  KnockReplyPayload, MediaSession, OfficeUiState, PersonInfo, Point, PosPayload, PresenceMeta, Profile,
  RemoteAvatar, SignalData, Status, Toast, WavePayload,
} from "./types";
import { VoiceMesh, audioLevel } from "./voice";
import {
  DAILY_SCREEN, SPAWN, SPEED, TILE, WORLD_H, WORLD_W, audibility, findPath, isBlocked, isNear, seatAt, zoneAt,
  zoneById, zoneOfTile, type Zone,
} from "./world";

const SPEAKING_LEVEL = 0.04;
const SEND_EVERY_MS = 120;
const VOICE_TICK_MS = 150;
const BUBBLE_MS = 6000;
const WAVE_MS = 3500;
const POS_KEY = "movtec-pos";
const CHAT_KEY = "movtec-chat";
const DAILY_KEY = "movtec-daily";
const ZOOM_MIN = 0.5, ZOOM_MAX = 2.5;

/** Só aceita links https (evita javascript: e afins). */
export const isSafeUrl = (u: string) => /^https:\/\/[^\s]+$/i.test(u);

export interface EngineCallbacks {
  onUi: (s: OfficeUiState) => void;
  onChat: (msgs: ChatMessage[]) => void;
  onToast: (t: Toast) => void;
  onAvatarClick: (c: AvatarClick | null) => void;
  onDailyClick: () => void;
  onKnockPrompt: (k: KnockPrompt | null) => void;
}

/**
 * Motor do escritório: mapa, movimento, tempo real (Supabase), voz (WebRTC), chat e aceno.
 * O React só cria/destrói o motor e mostra o que ele emite.
 */
export class OfficeEngine {
  readonly myId = crypto.randomUUID();
  private me: Avatar;
  private others = new Map<string, RemoteAvatar>();
  private voice: VoiceMesh;
  private sb: SupabaseClient;
  private channel: RealtimeChannel | null = null;
  private subscribed = false;
  private reconnecting = false;
  private online = 1;
  private needTap = false;
  private chat: ChatMessage[] = [];
  private pendingPos = new Map<string, PosPayload>();
  private daily: DailyConfig = { ...DEFAULT_DAILY, updatedAt: 0 };
  private userZoom = 1;
  private overview = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private mapRes = 0;
  private mapResTimer = 0;
  /** salas liberadas pra mim: zoneId -> expira em (ms) */
  private grants = new Map<string, number>();
  private knock: KnockPrompt | null = null;
  private knockRequestId = "";
  private lastKnockPromptAt = 0;

  private ctx: CanvasRenderingContext2D;
  private staticMap: HTMLCanvasElement;
  private view = { scale: 1, ox: 0, oy: 0 };
  private path: Point[] = [];
  private keys = new Set<string>();
  private click: (Point & { t: number }) | null = null;
  private lastFrame = performance.now();
  private lastSent = 0;
  private lastPosKey = "";
  private raf = 0;
  private voiceTimer = 0;
  private lastUi = "";
  private localAnalyser: AnalyserNode | null = null;
  private resizeObserver: ResizeObserver;
  private titleTimer = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private session: MediaSession,
    private cb: EngineCallbacks,
  ) {
    const { profile, stream, audioCtx } = session;
    const localTrack = stream?.getAudioTracks()[0] ?? null;
    this.me = {
      id: this.myId, name: profile.name, look: normalizeLook(profile.look), team: profile.team, status: "disponivel",
      muted: !localTrack, speaking: false, dir: "down", moving: false, bubble: null, waveUntil: 0,
      sitting: false, x: 0, y: 0,
    };
    Object.assign(this.me, this.savedPosition());

    if (audioCtx && stream) {
      this.localAnalyser = audioCtx.createAnalyser();
      this.localAnalyser.fftSize = 512;
      audioCtx.createMediaStreamSource(stream).connect(this.localAnalyser);
    }

    this.voice = new VoiceMesh({
      myId: this.myId, localTrack, audioCtx, iceServers: ICE_SERVERS,
      sendSignal: (to, data) => this.broadcast("signal", { from: this.myId, to, data }),
      onNeedTap: () => { this.needTap = true; },
    });

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponível");
    this.ctx = ctx;
    this.staticMap = renderStaticMap(2);
    this.mapRes = 2;
    this.sb = createClient(SUPABASE_URL, SUPABASE_KEY);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    try {
      this.chat = (JSON.parse(localStorage.getItem(CHAT_KEY) ?? "[]") as ChatMessage[]).slice(-100);
    } catch { this.chat = []; }
    try {
      const d = JSON.parse(localStorage.getItem(DAILY_KEY) ?? "null") as DailyConfig | null;
      if (d && typeof d.title === "string" && (!d.url || isSafeUrl(d.url))) this.daily = d;
    } catch { /* ignora */ }
  }

  // ================================================================ ciclo de vida
  start() {
    this.resize();
    this.resizeObserver.observe(this.canvas);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("pointerdown", this.unlockAudio, true);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.connect();
    this.cb.onChat([...this.chat]);
    this.raf = requestAnimationFrame(this.loop);
    // voz e interface num timer (continua com a aba em segundo plano)
    this.voiceTimer = window.setInterval(() => { this.updateVoice(); this.emitUi(); }, VOICE_TICK_MS);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    clearInterval(this.voiceTimer);
    clearInterval(this.titleTimer);
    clearTimeout(this.mapResTimer);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("pointerdown", this.unlockAudio, true);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.voice.closeAll();
    if (this.channel) void this.sb.removeChannel(this.channel);
    this.session.stream?.getTracks().forEach((t) => t.stop());
  }

  // ================================================================ ações da interface
  toggleMute() {
    if (!this.session.stream) return;
    this.me.muted = !this.me.muted;
    void this.trackPresence();
    this.emitUi();
  }

  setStatus(status: Status) {
    this.me.status = status;
    void this.trackPresence();
    this.updateVoice();
    this.emitUi();
  }

  unlockAudio = () => {
    this.voice.unlock();
    this.needTap = false;
  };

  /** Anda até perto da pessoa. */
  goTo(id: string) {
    const o = this.others.get(id);
    if (!o?.hasPos) return;
    this.walkTo({ x: o.tx, y: o.ty }, true);
    this.cb.onAvatarClick(null);
  }

  wave(id: string) {
    const payload: WavePayload = { from: this.myId, to: id };
    this.broadcast("wave", payload);
    this.me.waveUntil = performance.now() + WAVE_MS;
    this.cb.onAvatarClick(null);
  }

  sendChat(text: string, scope: ChatScope, dmId?: string) {
    const clean = text.trim().slice(0, 500);
    if (!clean) return;
    let to: string[] = [];
    let toName: string | undefined;
    if (scope === "nearby") to = [...this.others].filter(([, o]) => o.hasPos && isNear(this.me, { x: o.tx, y: o.ty })).map(([id]) => id);
    if (scope === "dm" && dmId) {
      to = [dmId];
      toName = this.others.get(dmId)?.name;
    }
    const payload: ChatPayload = {
      id: crypto.randomUUID(), fromId: this.myId, fromName: this.me.name, text: clean, scope, to, toName, ts: Date.now(),
    };
    this.broadcast("chat", payload);
    this.addChat({ ...payload, mine: true });
    if (scope !== "dm") this.me.bubble = { text: clean, until: performance.now() + BUBBLE_MS };
  }

  // ---------------- perfil (trocar visual sem sair)
  updateProfile(p: Profile) {
    this.me.name = p.name.trim().slice(0, 20) || this.me.name;
    this.me.look = normalizeLook(p.look);
    this.me.team = p.team;
    void this.trackPresence();
    this.emitUi();
  }

  // ---------------- salas de equipe
  /** Posso entrar nessa área? */
  canEnter(z: Zone): boolean {
    if (!z.team) return true;
    if (isMasterTeam(this.me.team) || z.team === this.me.team) return true;
    return (this.grants.get(z.id) ?? 0) > Date.now();
  }
  private allowedTile = (tx: number, ty: number) => this.canEnter(zoneOfTile(tx, ty));

  private promptKnock(z: Zone) {
    if (this.knock?.zoneId === z.id && this.knock.state === "waiting") return;
    this.knock = { zoneId: z.id, zoneName: z.name, teamName: teamName(z.team ?? ""), state: "ask" };
    this.cb.onKnockPrompt(this.knock);
  }
  closeKnock() {
    this.knock = null;
    this.cb.onKnockPrompt(null);
  }

  /** Bate na porta: pede a quem está dentro da sala ou é da equipe dela. */
  requestEntry() {
    if (!this.knock) return;
    const z = zoneById(this.knock.zoneId);
    if (!z) return;
    const approvers = [...this.others.values()].filter(
      (o) => o.team === z.team || (o.hasPos && zoneAt({ x: o.tx, y: o.ty }).id === z.id),
    );
    if (!approvers.length) {
      this.knock = { ...this.knock, state: "nobody" };
      this.cb.onKnockPrompt(this.knock);
      return;
    }
    this.knockRequestId = crypto.randomUUID();
    const payload: KnockPayload = { requestId: this.knockRequestId, from: this.myId, fromName: this.me.name, zoneId: z.id };
    this.broadcast("knock", payload);
    this.knock = { ...this.knock, state: "waiting" };
    this.cb.onKnockPrompt(this.knock);
  }

  /** Responder um pedido de entrada. */
  answerKnock(t: Toast, ok: boolean) {
    if (!t.requestId || !t.zoneId) return;
    const reply: KnockReplyPayload = { requestId: t.requestId, to: t.fromId, zoneId: t.zoneId, ok, byName: this.me.name };
    this.broadcast("knock-reply", reply);
  }

  // ---------------- zoom
  zoomBy(f: number) {
    this.overview = false;
    this.userZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, this.userZoom * f));
    this.emitUi();
  }
  setOverview(on: boolean) {
    this.overview = on;
    this.emitUi();
  }

  // ---------------- Daily
  setDaily(d: { title: string; time: string; url: string }) {
    const url = d.url.trim();
    if (url && !isSafeUrl(url)) return false;
    this.daily = {
      title: d.title.trim().slice(0, 60) || DEFAULT_DAILY.title,
      time: d.time.trim().slice(0, 40),
      url: url.slice(0, 300),
      updatedAt: Date.now(),
      updatedBy: this.me.name,
    };
    this.saveDaily();
    this.broadcast("daily", this.daily);
    this.emitUi();
    return true;
  }
  private saveDaily() {
    try { localStorage.setItem(DAILY_KEY, JSON.stringify(this.daily)); } catch { /* ignora */ }
  }

  personName(id: string) {
    return id === this.myId ? this.me.name : this.others.get(id)?.name ?? "";
  }

  // ================================================================ tempo real
  private connect() {
    const channel = this.sb.channel(ROOM, {
      config: { presence: { key: this.myId }, broadcast: { self: false } },
    });
    this.channel = channel;

    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState<PresenceMeta>();
      const ids = new Set(Object.keys(state));
      for (const id of ids) {
        if (id === this.myId) continue;
        const meta = cleanMeta(state[id][0]);
        if (!meta) continue; // versão antiga ou dado inválido: ignora
        const o = this.others.get(id) ?? this.newRemote(id, meta);
        o.name = meta.name;
        o.look = meta.look;
        o.team = meta.team;
        o.status = meta.status;
        o.muted = meta.muted;
        this.others.set(id, o);
        const pending = this.pendingPos.get(id);
        if (pending) { this.applyPos(o, pending); this.pendingPos.delete(id); }
        this.voice.ensure(id);
      }
      for (const id of [...this.others.keys()]) {
        if (!ids.has(id)) {
          this.others.delete(id);
          this.voice.close(id);
        }
      }
      this.online = ids.size;
    });

    channel.on("broadcast", { event: "pos" }, ({ payload }) => {
      const p = payload as PosPayload;
      if (typeof p?.id !== "string" || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      if (!["down", "up", "left", "right"].includes(p.d)) p.d = "down";
      const o = this.others.get(p.id);
      if (o) this.applyPos(o, p);
      else this.pendingPos.set(p.id, p); // presença ainda não chegou
    });

    channel.on("broadcast", { event: "hello" }, () => {
      this.sendPos(true);
      if (this.daily.updatedAt > 0) this.broadcast("daily", this.daily);
    });

    channel.on("broadcast", { event: "daily" }, ({ payload }) => {
      const d = payload as DailyConfig;
      if (typeof d?.title !== "string" || typeof d.updatedAt !== "number") return;
      if (d.url && !isSafeUrl(d.url)) return;
      if (d.updatedAt <= this.daily.updatedAt) return;
      this.daily = {
        title: d.title.slice(0, 60), time: String(d.time ?? "").slice(0, 40), url: (d.url ?? "").slice(0, 300),
        updatedAt: d.updatedAt, updatedBy: d.updatedBy ? String(d.updatedBy).slice(0, 40) : undefined,
      };
      this.saveDaily();
      this.emitUi();
    });

    channel.on("broadcast", { event: "signal" }, ({ payload }) => {
      const { from, to, data } = payload as { from: string; to: string; data: SignalData };
      if (to === this.myId) void this.voice.handleSignal(from, data);
    });

    channel.on("broadcast", { event: "wave" }, ({ payload }) => {
      const w = payload as WavePayload;
      const from = this.others.get(w.from);
      if (from) from.waveUntil = performance.now() + WAVE_MS;
      if (w.to === this.myId && from) {
        this.notify({ id: crypto.randomUUID(), kind: "wave", fromId: w.from, title: `${from.name} acenou pra você 👋` });
      }
    });

    channel.on("broadcast", { event: "knock" }, ({ payload }) => {
      const k = payload as KnockPayload;
      const z = zoneById(k?.zoneId);
      if (!z?.team || k.from === this.myId) return;
      const inside = zoneAt(this.me).id === z.id;
      if (!inside && this.me.team !== z.team) return; // não sou quem libera essa sala
      this.notify({
        id: k.requestId, kind: "knock", fromId: k.from, requestId: k.requestId, zoneId: z.id,
        title: `🚪 ${String(k.fromName).slice(0, 20)} quer entrar em ${z.name}`,
      });
    });

    channel.on("broadcast", { event: "knock-reply" }, ({ payload }) => {
      const r = payload as KnockReplyPayload;
      if (r?.to !== this.myId || r.requestId !== this.knockRequestId) return;
      const z = zoneById(r.zoneId);
      if (!z) return;
      const by = String(r.byName).slice(0, 20);
      if (r.ok) {
        this.knockRequestId = "";
        this.grants.set(z.id, Date.now() + ACCESS_TTL_MS);
        this.closeKnock();
        this.cb.onToast({ id: crypto.randomUUID(), kind: "info", fromId: "", title: `✅ ${by} liberou ${z.name}` });
        if (z.door) this.walkTo(z.door.inside, false);
      } else if (this.knock) {
        this.knock = { ...this.knock, state: "ask" };
        this.cb.onKnockPrompt(this.knock);
        this.cb.onToast({ id: crypto.randomUUID(), kind: "info", fromId: "", title: `${by} pediu pra esperar um pouco` });
      }
    });

    channel.on("broadcast", { event: "chat" }, ({ payload }) => {
      const m = payload as ChatPayload;
      if (m.scope !== "all" && !m.to.includes(this.myId)) return;
      this.addChat({ ...m, mine: false });
      const from = this.others.get(m.fromId);
      if (from && m.scope !== "dm") from.bubble = { text: m.text, until: performance.now() + BUBBLE_MS };
      if (m.scope === "dm") {
        this.notify({ id: m.id, kind: "dm", fromId: m.fromId, title: `Mensagem de ${m.fromName}`, body: m.text });
      }
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        this.subscribed = true;
        this.reconnecting = false;
        await this.trackPresence();
        this.broadcast("hello", { id: this.myId });
        this.sendPos(true);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        this.subscribed = false;
        this.reconnecting = true;
      }
    });
  }

  private applyPos(o: RemoteAvatar, p: PosPayload) {
    if (!o.hasPos) {
      o.x = p.x;
      o.y = p.y;
      o.hasPos = true;
    }
    o.tx = p.x;
    o.ty = p.y;
    o.dir = p.d;
    o.sitting = p.s === 1;
    if (o.sitting) { o.x = p.x; o.y = p.y; }
  }

  private newRemote(id: string, meta: PresenceMeta): RemoteAvatar {
    return {
      id, name: meta.name, look: meta.look, team: meta.team, status: meta.status, muted: meta.muted,
      x: 0, y: 0, tx: 0, ty: 0, hasPos: false, speaking: false, dir: "down", moving: false,
      bubble: null, waveUntil: 0, sitting: false,
    };
  }

  private trackPresence() {
    const meta: PresenceMeta = {
      name: this.me.name, look: this.me.look, team: this.me.team, status: this.me.status, muted: this.me.muted,
    };
    return this.channel?.track(meta);
  }

  private broadcast(event: string, payload: object) {
    if (!this.channel || !this.subscribed) return;
    void this.channel.send({ type: "broadcast", event, payload });
  }

  /** Envia posição só quando muda (no máx. ~8x/s). Sem "heartbeat" para economizar mensagens. */
  private sendPos(force: boolean) {
    const now = performance.now();
    const key = `${Math.round(this.me.x)},${Math.round(this.me.y)},${this.me.dir},${this.me.sitting}`;
    if (!force && (key === this.lastPosKey || now - this.lastSent < SEND_EVERY_MS)) return;
    if (!this.subscribed) return;
    if (key !== this.lastPosKey && !this.me.moving) this.savePosition();
    this.lastSent = now;
    this.lastPosKey = key;
    const payload: PosPayload = { id: this.myId, x: Math.round(this.me.x), y: Math.round(this.me.y), d: this.me.dir };
    if (this.me.sitting) payload.s = 1;
    this.broadcast("pos", payload);
  }

  private addChat(m: ChatMessage) {
    this.chat = [...this.chat, m].slice(-100);
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(this.chat)); } catch { /* cheio/privado */ }
    this.cb.onChat(this.chat);
  }

  private notify(t: Toast) {
    this.cb.onToast(t);
    this.beep();
    if (document.hidden) {
      const original = "Escritório Virtual Movtec";
      let on = false;
      clearInterval(this.titleTimer);
      this.titleTimer = window.setInterval(() => {
        on = !on;
        document.title = on ? t.title : original;
      }, 1000);
    }
  }

  private onVisibility = () => {
    if (!document.hidden) {
      clearInterval(this.titleTimer);
      document.title = "Escritório Virtual Movtec";
    }
  };

  private beep() {
    const ctx = this.session.audioCtx;
    if (!ctx) return;
    try {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(880, ctx.currentTime);
      o.frequency.setValueAtTime(1320, ctx.currentTime + 0.12);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.4);
    } catch { /* sem áudio */ }
  }

  // ================================================================ posição salva
  private savedPosition(): Point {
    try {
      const p = JSON.parse(localStorage.getItem(POS_KEY) ?? "null") as Point | null;
      if (p && !isBlocked(p.x, p.y) && this.canEnter(zoneAt(p))) return p;
    } catch { /* ignora */ }
    // primeira vez: um ponto livre aleatório no corredor (pra ninguém nascer em cima do outro)
    for (let i = 0; i < 30; i++) {
      const p = { x: SPAWN.x + (Math.random() - 0.5) * 12 * TILE, y: SPAWN.y + (Math.random() - 0.5) * 2 * TILE };
      if (!isBlocked(p.x, p.y)) return p;
    }
    return { ...SPAWN };
  }
  private savePosition() {
    try { localStorage.setItem(POS_KEY, JSON.stringify({ x: this.me.x, y: this.me.y })); } catch { /* ignora */ }
  }

  // ================================================================ entrada
  private onKeyDown = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    this.keys.add(e.key.toLowerCase());
    if (e.key.startsWith("Arrow")) e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());

  private onPointerDown = (e: PointerEvent) => {
    if (e.isPrimary) this.pointers.clear(); // novo toque: esquece dedos que ficaram presos
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      // começou pinça: não anda
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.path = [];
      return;
    }
    if (this.pointers.size > 2) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const w = { x: (sx - this.view.ox) / this.view.scale, y: (sy - this.view.oy) / this.view.scale };

    // tocou no telão da Daily?
    if (w.y >= 0 && w.y <= TILE && w.x >= DAILY_SCREEN.x * TILE && w.x <= (DAILY_SCREEN.x + DAILY_SCREEN.w) * TILE) {
      this.cb.onDailyClick();
      return;
    }

    // tocou em alguém? abre o menu da pessoa
    for (const [id, o] of this.others) {
      if (!o.hasPos) continue;
      if (Math.abs(w.x - o.x) < 15 && w.y > o.y - 46 && w.y < o.y + 6) {
        this.cb.onAvatarClick({ id, sx, sy });
        return;
      }
    }
    this.cb.onAvatarClick(null);
    this.walkTo(w, false);
    this.click = { ...w, t: performance.now() };
  };

  /** Anda até um ponto. Se for numa sala sem permissão, vai até a porta e oferece "pedir pra entrar". */
  private walkTo(target: Point, stopBeside: boolean) {
    const z = zoneAt(target);
    if (!this.canEnter(z) && z.door && zoneAt(this.me).id !== z.id) {
      this.path = findPath(this.me, z.door.outside, this.allowedTile);
      this.me.sitting = false;
      this.promptKnock(z);
      return;
    }
    const path = findPath(this.me, target, this.allowedTile);
    if (stopBeside && path.length > 1) path.pop(); // para do lado, não em cima
    this.path = path;
    if (path.length) this.me.sitting = false;
    else if (!stopBeside) this.trySit(); // tocou na própria cadeira
  }

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2 && this.pinchDist > 0) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (Math.abs(d - this.pinchDist) > 4) {
        this.zoomBy(d / this.pinchDist);
        this.pinchDist = d;
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchDist = 0;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  };

  /** Se parou em cima de uma cadeira, senta. */
  private trySit() {
    const seat = seatAt(this.me);
    if (!seat) return;
    this.me.x = seat.x;
    this.me.y = seat.y;
    this.me.dir = seat.facing;
    this.me.sitting = true;
    this.sendPos(true);
  }

  // ================================================================ loop
  private loop = (t: number) => {
    // agenda o próximo quadro antes: um erro num quadro nunca trava o escritório
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (t - this.lastFrame) / 1000);
    this.lastFrame = t;
    try {
      this.step(dt);
      this.sendPos(false);
      this.computeView();
      this.draw(t);
    } catch (e) {
      console.error(e);
    }
  };

  private step(dt: number) {
    const k = this.keys, me = this.me;
    let vx = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
    let vy = (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0);
    const before = { x: me.x, y: me.y };

    if (vx || vy) {
      this.path = [];
      if (me.sitting) {
        // levanta e sai da cadeira para a frente
        me.sitting = false;
        me.y -= 6;
      }
      const n = Math.hypot(vx, vy);
      vx = (vx / n) * SPEED * dt;
      vy = (vy / n) * SPEED * dt;
      const before2 = { x: me.x, y: me.y };
      if (!isBlocked(me.x + vx, me.y, this.allowedTile)) me.x += vx;
      if (!isBlocked(me.x, me.y + vy, this.allowedTile)) me.y += vy;
      if (me.x === before2.x && me.y === before2.y) {
        // travou numa porta de sala sem permissão?
        const ahead = zoneAt({ x: me.x + Math.sign(vx) * 20, y: me.y + Math.sign(vy) * 20 });
        if (!this.canEnter(ahead) && performance.now() - this.lastKnockPromptAt > 1500) {
          this.lastKnockPromptAt = performance.now();
          this.promptKnock(ahead);
        }
      }
    } else if (this.path.length) {
      const target = this.path[0];
      const dx = target.x - me.x, dy = target.y - me.y;
      const d = Math.hypot(dx, dy), s = SPEED * dt;
      if (d <= s) {
        me.x = target.x;
        me.y = target.y;
        this.path.shift();
        if (!this.path.length) this.trySit();
      } else {
        me.x += (dx / d) * s;
        me.y += (dy / d) * s;
      }
    }
    const mdx = me.x - before.x, mdy = me.y - before.y;
    me.moving = Math.abs(mdx) + Math.abs(mdy) > 0.01;
    if (me.moving && !me.sitting) me.dir = dirOf(mdx, mdy, me.dir);

    const ease = Math.min(1, dt * 9);
    for (const o of this.others.values()) {
      if (!o.hasPos) continue;
      const dx = o.tx - o.x, dy = o.ty - o.y;
      o.moving = !o.sitting && Math.abs(dx) + Math.abs(dy) > 1;
      o.x += dx * ease;
      o.y += dy * ease;
    }
  }

  private updateVoice() {
    for (const [id, o] of this.others) {
      const volume = o.hasPos ? audibility(this.me, { x: o.tx, y: o.ty, status: o.status }) : 0;
      this.voice.setProximity(id, volume, this.me.muted);
      o.speaking = volume > 0 && this.voice.level(id) > SPEAKING_LEVEL;
    }
    this.me.speaking = !this.me.muted && this.me.status === "disponivel" && audioLevel(this.localAnalyser) > SPEAKING_LEVEL;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
  }

  /** Câmera segue o bonequinho (como no Gather). */
  private computeView() {
    const r = this.canvas.getBoundingClientRect();
    if (this.overview) {
      // escritório inteiro numa tela só
      const s = Math.min(r.width / WORLD_W, r.height / WORLD_H) * 0.98;
      this.view = { scale: s, ox: (r.width - WORLD_W * s) / 2, oy: (r.height - WORLD_H * s) / 2 };
      this.ensureMapRes(s);
      return;
    }
    const base = Math.max(0.85, Math.min(2.2, Math.min(r.width / (22 * TILE), r.height / (14 * TILE))));
    const scale = base * this.userZoom;
    this.ensureMapRes(scale);
    const vw = r.width / scale, vh = r.height / scale;
    const cx = WORLD_W <= vw ? WORLD_W / 2 : Math.max(vw / 2, Math.min(WORLD_W - vw / 2, this.me.x));
    const cy = WORLD_H <= vh ? WORLD_H / 2 : Math.max(vh / 2, Math.min(WORLD_H - vh / 2, this.me.y - 16));
    this.view = { scale, ox: r.width / 2 - cx * scale, oy: r.height / 2 - cy * scale };
  }

  private draw(t: number) {
    const ctx = this.ctx, dpr = window.devicePixelRatio || 1, { scale, ox, oy } = this.view;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#1c1a2b";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.staticMap, 0, 0, WORLD_W, WORLD_H);
    this.drawDailyScreen(ctx, t);

    if (this.click && t - this.click.t < 600) {
      ctx.strokeStyle = "#7c5cff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.click.x, this.click.y, 6 + (t - this.click.t) / 50, 3 + (t - this.click.t) / 100, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const frameOf = (a: Avatar) => (a.moving ? 1 + (Math.floor(t / 140) % 2) : 0);
    const list: [Avatar, boolean][] = [...this.others.values()].filter((o) => o.hasPos).map((o) => [o, false]);
    list.push([this.me, true]);
    list.sort((a, b) => a[0].y - b[0].y);
    for (const [a, isMe] of list) drawAvatarFull(ctx, a, frameOf(a), isMe, t);
  }

  /** Redesenha o mapa na resolução da tela (nítido em qualquer zoom), com um pequeno atraso. */
  private ensureMapRes(scale: number) {
    const dpr = window.devicePixelRatio || 1;
    const want = Math.max(1, Math.min(4, Math.ceil(scale * dpr * 2) / 2));
    if (want === this.mapRes || this.mapResTimer) return;
    this.mapResTimer = window.setTimeout(() => {
      this.mapResTimer = 0;
      this.staticMap = renderStaticMap(want);
      this.mapRes = want;
    }, 200);
  }

  /** Texto ao vivo no telão da sala de reunião. */
  private drawDailyScreen(ctx: CanvasRenderingContext2D, t: number) {
    const x = DAILY_SCREEN.x * TILE + 5, w = DAILY_SCREEN.w * TILE - 10, y = 4, h = TILE - 9;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = "#2a2350";
    ctx.fillRect(x, y, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.fillText(`🎥 ${this.daily.title}${this.daily.time ? " · " + this.daily.time : ""}`, x + w / 2, y + 7);
    ctx.font = "600 7px system-ui, sans-serif";
    const blink = Math.floor(t / 700) % 2 === 0;
    ctx.fillStyle = this.daily.url ? (blink ? "#8ef0b4" : "#5bd18c") : "#b9b2e6";
    ctx.fillText(this.daily.url ? "toque aqui para entrar no Meet" : "toque aqui para adicionar o link", x + w / 2, y + 17);
    ctx.restore();
  }

  private emitUi() {
    const meZone = zoneAt(this.me);
    const people: PersonInfo[] = [
      {
        id: this.myId, name: this.me.name, look: this.me.look, team: this.me.team, status: this.me.status, muted: this.me.muted,
        zone: meZone.name, inPrivate: !!meZone.private, nearby: false, voice: null, isMe: true,
      },
    ];
    for (const [id, o] of this.others) {
      const pos = { x: o.tx, y: o.ty };
      const z = o.hasPos ? zoneAt(pos) : null;
      people.push({
        id, name: o.name, look: o.look, team: o.team, status: o.status, muted: o.muted,
        zone: z?.name ?? "…", inPrivate: !!z?.private,
        nearby: o.hasPos && audibility(this.me, { ...pos, status: o.status }) > 0,
        voice: this.voice.state(id), isMe: false,
      });
    }
    const ui: OfficeUiState = {
      online: this.online, reconnecting: this.reconnecting, people,
      zone: meZone.name, inPrivate: !!meZone.private, status: this.me.status,
      muted: this.me.muted, hasMic: !!this.session.stream, needTap: this.needTap,
      zoneId: meZone.id, overview: this.overview, daily: this.daily,
    };
    const key = JSON.stringify(ui);
    if (key !== this.lastUi) {
      this.lastUi = key;
      this.cb.onUi(ui);
    }
  }
}

const LOOK_KEYS = ["skin", "hair", "hairColor", "shirt", "pants"] as const;
const STATUSES: Status[] = ["disponivel", "focado", "ausente"];
const TEAM_IDS = TEAMS.map((t) => t.id) as string[];

/** Confere a presença recebida; devolve null se vier de versão antiga ou inválida. */
function cleanMeta(m: unknown): PresenceMeta | null {
  const meta = m as Partial<PresenceMeta> | null;
  if (!meta || typeof meta.name !== "string" || !meta.look || typeof meta.look !== "object") return null;
  for (const k of LOOK_KEYS) if (!Number.isInteger(meta.look[k])) return null;
  return {
    name: meta.name.slice(0, 20),
    look: normalizeLook(meta.look),
    team: (TEAM_IDS.includes(meta.team as string) ? meta.team : "helpdesk") as TeamId,
    status: STATUSES.includes(meta.status as Status) ? (meta.status as Status) : "disponivel",
    muted: !!meta.muted,
  };
}

function dirOf(dx: number, dy: number, prev: Dir): Dir {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return prev;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}
