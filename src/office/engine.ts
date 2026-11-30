import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { ICE_SERVERS, ROOM, SUPABASE_KEY, SUPABASE_URL } from "../config";
import { MAP_RES, renderStaticMap } from "./art";
import { drawAvatarFull } from "./sprite";
import type {
  Avatar, AvatarClick, ChatMessage, ChatPayload, ChatScope, Dir, MediaSession, OfficeUiState,
  PersonInfo, Point, PosPayload, PresenceMeta, RemoteAvatar, SignalData, Status, Toast, WavePayload,
} from "./types";
import { VoiceMesh, audioLevel } from "./voice";
import {
  SPAWN, SPEED, TILE, WORLD_H, WORLD_W, audibility, findPath, isBlocked, isNear, zoneAt,
} from "./world";

const SPEAKING_LEVEL = 0.04;
const SEND_EVERY_MS = 120;
const VOICE_TICK_MS = 150;
const BUBBLE_MS = 6000;
const WAVE_MS = 3500;
const POS_KEY = "movtec-pos";
const CHAT_KEY = "movtec-chat";

export interface EngineCallbacks {
  onUi: (s: OfficeUiState) => void;
  onChat: (msgs: ChatMessage[]) => void;
  onToast: (t: Toast) => void;
  onAvatarClick: (c: AvatarClick | null) => void;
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
      id: this.myId, name: profile.name, look: profile.look, status: "disponivel",
      muted: !localTrack, speaking: false, dir: "down", moving: false, bubble: null, waveUntil: 0,
      ...this.savedPosition(),
    };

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
    this.staticMap = renderStaticMap();
    this.sb = createClient(SUPABASE_URL, SUPABASE_KEY);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    try {
      this.chat = (JSON.parse(localStorage.getItem(CHAT_KEY) ?? "[]") as ChatMessage[]).slice(-100);
    } catch { this.chat = []; }
  }

  // ================================================================ ciclo de vida
  start() {
    this.resize();
    this.resizeObserver.observe(this.canvas);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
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
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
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
    const path = findPath(this.me, { x: o.tx, y: o.ty });
    if (path.length > 1) path.pop(); // para do lado, não em cima
    this.path = path;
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
        const meta = state[id][0];
        const o = this.others.get(id) ?? this.newRemote(id, meta);
        o.name = meta.name;
        o.look = meta.look;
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
      const o = this.others.get(p.id);
      if (o) this.applyPos(o, p);
      else this.pendingPos.set(p.id, p); // presença ainda não chegou
    });

    channel.on("broadcast", { event: "hello" }, () => this.sendPos(true));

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
  }

  private newRemote(id: string, meta: PresenceMeta): RemoteAvatar {
    return {
      id, name: meta.name, look: meta.look, status: meta.status, muted: meta.muted,
      x: 0, y: 0, tx: 0, ty: 0, hasPos: false, speaking: false, dir: "down", moving: false,
      bubble: null, waveUntil: 0,
    };
  }

  private trackPresence() {
    const meta: PresenceMeta = { name: this.me.name, look: this.me.look, status: this.me.status, muted: this.me.muted };
    return this.channel?.track(meta);
  }

  private broadcast(event: string, payload: object) {
    if (!this.channel || !this.subscribed) return;
    void this.channel.send({ type: "broadcast", event, payload });
  }

  /** Envia posição só quando muda (no máx. ~8x/s). Sem "heartbeat" para economizar mensagens. */
  private sendPos(force: boolean) {
    const now = performance.now();
    const key = `${Math.round(this.me.x)},${Math.round(this.me.y)},${this.me.dir}`;
    if (!force && (key === this.lastPosKey || now - this.lastSent < SEND_EVERY_MS)) return;
    if (!this.subscribed) return;
    if (key !== this.lastPosKey && !this.me.moving) this.savePosition();
    this.lastSent = now;
    this.lastPosKey = key;
    const payload: PosPayload = { id: this.myId, x: Math.round(this.me.x), y: Math.round(this.me.y), d: this.me.dir };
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
      if (p && !isBlocked(p.x, p.y)) return p;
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
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const w = { x: (sx - this.view.ox) / this.view.scale, y: (sy - this.view.oy) / this.view.scale };

    // tocou em alguém? abre o menu da pessoa
    for (const [id, o] of this.others) {
      if (!o.hasPos) continue;
      if (Math.abs(w.x - o.x) < 15 && w.y > o.y - 46 && w.y < o.y + 6) {
        this.cb.onAvatarClick({ id, sx, sy });
        return;
      }
    }
    this.cb.onAvatarClick(null);
    this.path = findPath(this.me, w);
    this.click = { ...w, t: performance.now() };
  };

  // ================================================================ loop
  private loop = (t: number) => {
    const dt = Math.min(0.05, (t - this.lastFrame) / 1000);
    this.lastFrame = t;
    this.step(dt);
    this.sendPos(false);
    this.computeView();
    this.draw(t);
    this.raf = requestAnimationFrame(this.loop);
  };

  private step(dt: number) {
    const k = this.keys, me = this.me;
    let vx = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
    let vy = (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0);
    const before = { x: me.x, y: me.y };

    if (vx || vy) {
      this.path = [];
      const n = Math.hypot(vx, vy);
      vx = (vx / n) * SPEED * dt;
      vy = (vy / n) * SPEED * dt;
      if (!isBlocked(me.x + vx, me.y)) me.x += vx;
      if (!isBlocked(me.x, me.y + vy)) me.y += vy;
    } else if (this.path.length) {
      const target = this.path[0];
      const dx = target.x - me.x, dy = target.y - me.y;
      const d = Math.hypot(dx, dy), s = SPEED * dt;
      if (d <= s) {
        me.x = target.x;
        me.y = target.y;
        this.path.shift();
      } else {
        me.x += (dx / d) * s;
        me.y += (dy / d) * s;
      }
    }
    const mdx = me.x - before.x, mdy = me.y - before.y;
    me.moving = Math.abs(mdx) + Math.abs(mdy) > 0.01;
    if (me.moving) me.dir = dirOf(mdx, mdy, me.dir);

    const ease = Math.min(1, dt * 9);
    for (const o of this.others.values()) {
      if (!o.hasPos) continue;
      const dx = o.tx - o.x, dy = o.ty - o.y;
      o.moving = Math.abs(dx) + Math.abs(dy) > 1;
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
    const scale = Math.max(0.85, Math.min(2.2, Math.min(r.width / (22 * TILE), r.height / (14 * TILE))));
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
    ctx.imageSmoothingEnabled = scale * dpr < MAP_RES;
    ctx.drawImage(this.staticMap, 0, 0, WORLD_W, WORLD_H);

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

  private emitUi() {
    const meZone = zoneAt(this.me);
    const people: PersonInfo[] = [
      {
        id: this.myId, name: this.me.name, look: this.me.look, status: this.me.status, muted: this.me.muted,
        zone: meZone.name, inPrivate: !!meZone.private, nearby: false, voice: null, isMe: true,
      },
    ];
    for (const [id, o] of this.others) {
      const pos = { x: o.tx, y: o.ty };
      const z = o.hasPos ? zoneAt(pos) : null;
      people.push({
        id, name: o.name, look: o.look, status: o.status, muted: o.muted,
        zone: z?.name ?? "…", inPrivate: !!z?.private,
        nearby: o.hasPos && audibility(this.me, { ...pos, status: o.status }) > 0,
        voice: this.voice.state(id), isMe: false,
      });
    }
    const ui: OfficeUiState = {
      online: this.online, reconnecting: this.reconnecting, people,
      zone: meZone.name, inPrivate: !!meZone.private, status: this.me.status,
      muted: this.me.muted, hasMic: !!this.session.stream, needTap: this.needTap,
    };
    const key = JSON.stringify(ui);
    if (key !== this.lastUi) {
      this.lastUi = key;
      this.cb.onUi(ui);
    }
  }
}

function dirOf(dx: number, dy: number, prev: Dir): Dir {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return prev;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}
