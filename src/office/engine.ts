import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { ICE_SERVERS, ROOM, SUPABASE_KEY, SUPABASE_URL } from "../config";
import { drawScene, type View } from "./draw";
import {
  DEFAULT_SPAWN, SPAWN, SPEED, TILE, WORLD_H, WORLD_W,
  audibility, findPath, inMeeting, isBlocked,
} from "./map";
import type {
  Avatar, MediaSession, OfficeUiState, Point, PosPayload, PresenceMeta, RemoteAvatar, SignalData,
} from "./types";
import { VoiceMesh, audioLevel } from "./voice";

const SPEAKING_LEVEL = 0.04;
const SEND_EVERY_MS = 90;
const HEARTBEAT_MS = 2000;

/**
 * Motor do escritório: estado do mapa, tempo real (Supabase), voz (WebRTC) e o loop de desenho.
 * O React só cria/destrói o motor e mostra o OfficeUiState.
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
  private muted: boolean;
  private needTap = false;

  private ctx: CanvasRenderingContext2D;
  private view: View = { scale: 1, ox: 0, oy: 0 };
  private path: Point[] = [];
  private keys = new Set<string>();
  private click: (Point & { t: number }) | null = null;
  private lastFrame = performance.now();
  private lastSent = 0;
  private lastPosKey = "";
  private raf = 0;
  private lastUi = "";
  private localAnalyser: AnalyserNode | null = null;
  private resizeObserver: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private session: MediaSession,
    private onUi: (s: OfficeUiState) => void,
  ) {
    const { person, stream, audioCtx } = session;
    const spawn = SPAWN[person.name] ?? DEFAULT_SPAWN;
    const localTrack = stream?.getAudioTracks()[0] ?? null;
    this.muted = !localTrack;
    this.me = { ...person, ...spawn, muted: this.muted, speaking: false };

    if (audioCtx && stream) {
      this.localAnalyser = audioCtx.createAnalyser();
      this.localAnalyser.fftSize = 512;
      audioCtx.createMediaStreamSource(stream).connect(this.localAnalyser);
    }

    this.voice = new VoiceMesh({
      myId: this.myId,
      localTrack,
      audioCtx,
      iceServers: ICE_SERVERS,
      sendSignal: (to, data) => this.broadcast("signal", { from: this.myId, to, data }),
      onNeedTap: () => { this.needTap = true; },
    });

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponível");
    this.ctx = ctx;
    this.sb = createClient(SUPABASE_URL, SUPABASE_KEY);
    this.resizeObserver = new ResizeObserver(() => this.resize());
  }

  // ---------------------------------------------------------------- ciclo de vida
  start() {
    this.resize();
    this.resizeObserver.observe(this.canvas);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("pointerdown", this.unlockAudio, true);
    this.connect();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("pointerdown", this.unlockAudio, true);
    this.voice.closeAll();
    if (this.channel) this.sb.removeChannel(this.channel);
    this.session.stream?.getTracks().forEach((t) => t.stop());
  }

  // ---------------------------------------------------------------- ações da interface
  toggleMute() {
    if (!this.session.stream) return;
    this.muted = !this.muted;
    this.me.muted = this.muted;
    this.trackPresence();
    this.emitUi();
  }

  unlockAudio = () => {
    this.voice.unlock();
    this.needTap = false;
  };

  // ---------------------------------------------------------------- tempo real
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
        const o = this.others.get(id) ?? this.newRemote(meta.name, meta.color);
        o.name = meta.name;
        o.color = meta.color;
        o.muted = meta.muted;
        this.others.set(id, o);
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
      const o = this.others.get(p.id) ?? this.newRemote(p.name, p.color);
      if (!o.hasPos) {
        o.x = p.x;
        o.y = p.y;
        o.hasPos = true;
      }
      o.tx = p.x;
      o.ty = p.y;
      o.name = p.name;
      o.color = p.color;
      this.others.set(p.id, o);
    });

    channel.on("broadcast", { event: "hello" }, () => this.sendPos(true));

    channel.on("broadcast", { event: "signal" }, ({ payload }) => {
      const { from, to, data } = payload as { from: string; to: string; data: SignalData };
      if (to === this.myId) void this.voice.handleSignal(from, data);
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

  private newRemote(name: string, color: string): RemoteAvatar {
    return { name, color, x: 0, y: 0, tx: 0, ty: 0, hasPos: false, muted: false, speaking: false };
  }

  private trackPresence() {
    const meta: PresenceMeta = { name: this.me.name, color: this.me.color, muted: this.muted };
    return this.channel?.track(meta);
  }

  private broadcast(event: string, payload: object) {
    if (!this.channel || !this.subscribed) return;
    void this.channel.send({ type: "broadcast", event, payload });
  }

  private sendPos(force: boolean) {
    const now = performance.now();
    const key = `${Math.round(this.me.x)},${Math.round(this.me.y)}`;
    if (!force) {
      if (key === this.lastPosKey && now - this.lastSent < HEARTBEAT_MS) return;
      if (now - this.lastSent < SEND_EVERY_MS) return;
    }
    if (!this.subscribed) return;
    this.lastSent = now;
    this.lastPosKey = key;
    const payload: PosPayload = {
      id: this.myId, name: this.me.name, color: this.me.color,
      x: Math.round(this.me.x), y: Math.round(this.me.y),
    };
    this.broadcast("pos", payload);
  }

  // ---------------------------------------------------------------- entrada
  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.key.toLowerCase());
    if (e.key.startsWith("Arrow")) e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());

  private onPointerDown = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    const target = {
      x: (e.clientX - r.left - this.view.ox) / this.view.scale,
      y: (e.clientY - r.top - this.view.oy) / this.view.scale,
    };
    this.path = findPath(this.me, target);
    this.click = { ...target, t: performance.now() };
  };

  // ---------------------------------------------------------------- loop
  private loop = (t: number) => {
    const dt = Math.min(0.05, (t - this.lastFrame) / 1000);
    this.lastFrame = t;
    this.step(dt);
    this.sendPos(false);
    this.updateVoice();
    this.computeView();
    const visible = [...this.others.values()].filter((o) => o.hasPos);
    drawScene(this.ctx, this.canvas, this.view, this.me, visible, this.click, t);
    this.emitUi();
    this.raf = requestAnimationFrame(this.loop);
  };

  private step(dt: number) {
    const k = this.keys;
    let vx = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
    let vy = (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0);
    const me = this.me;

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

    const ease = Math.min(1, dt * 10);
    for (const o of this.others.values()) {
      if (!o.hasPos) continue;
      o.x += (o.tx - o.x) * ease;
      o.y += (o.ty - o.y) * ease;
    }
  }

  private updateVoice() {
    for (const [id, o] of this.others) {
      const volume = o.hasPos ? audibility(this.me, o) : 0;
      this.voice.setProximity(id, volume, this.muted);
      o.speaking = volume > 0 && this.voice.level(id) > SPEAKING_LEVEL;
    }
    this.me.speaking = !this.muted && audioLevel(this.localAnalyser) > SPEAKING_LEVEL;
  }

  private resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
  }

  private computeView() {
    const r = this.canvas.getBoundingClientRect();
    const fit = Math.min(r.width / WORLD_W, r.height / WORLD_H);
    if (fit >= 0.8) {
      // tela grande: mapa inteiro centralizado
      this.view = { scale: fit, ox: (r.width - WORLD_W * fit) / 2, oy: (r.height - WORLD_H * fit) / 2 };
      return;
    }
    // celular: câmera segue o bonequinho
    const scale = Math.max(0.8, Math.min(1.3, r.height / (9 * TILE)));
    const vw = r.width / scale, vh = r.height / scale;
    const cx = WORLD_W <= vw ? WORLD_W / 2 : Math.max(vw / 2, Math.min(WORLD_W - vw / 2, this.me.x));
    const cy = WORLD_H <= vh ? WORLD_H / 2 : Math.max(vh / 2, Math.min(WORLD_H - vh / 2, this.me.y));
    this.view = { scale, ox: r.width / 2 - cx * scale, oy: r.height / 2 - cy * scale };
  }

  private emitUi() {
    const nearby = [...this.others.entries()]
      .filter(([, o]) => o.hasPos && audibility(this.me, o) > 0)
      .map(([id, o]) => ({ name: o.name, voice: this.voice.state(id) }));
    const ui: OfficeUiState = {
      online: this.online,
      reconnecting: this.reconnecting,
      nearby,
      inMeeting: inMeeting(this.me),
      muted: this.muted,
      hasMic: !!this.session.stream,
      needTap: this.needTap,
    };
    const key = JSON.stringify(ui);
    if (key !== this.lastUi) {
      this.lastUi = key;
      this.onUi(ui);
    }
  }
}
