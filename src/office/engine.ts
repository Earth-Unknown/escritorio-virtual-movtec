import { YT_SEARCH_URL } from "../config";
import { validMood } from "./mood";
import { validWork, type WorkInfo } from "./work";
import { rideSpeed } from "./mobility";
import { openTransport, type Transport } from "./transport";
import {
  ACCESS_TTL_MS, DEFAULT_DAILY, DEFAULT_ONBOARDING, ICE_SERVERS, TEAMS, isMasterTeam, teamName,
  type TeamId,
} from "../config";
import { CAFE_DURATION, cafeItem, playCafeSound, type CafeItem } from "./cafe";
import { playPianoNote } from "./piano";
import { OfficeScene, type AvatarState } from "./pixelScene";
import { normalizeLook } from "./look";
import { landscapeTool, landscapeAction, type FarmTool, gardenBedAt, nextGardenBed, gardenAction, gardenState, mergeGarden, type GardenAction, type Seed } from "./garden";
import type {
  Avatar, OfficeInteraction, AvatarClick, BoardState, ChatGroup, ChatMessage, ChatPayload, ChatScope, DailyConfig, RoomLights, Dir, KnockPayload,
  KnockPrompt, KnockReplyPayload, MediaSession, MuralItem, MuralState, MusicState, OfficeUiState, QueueItem, PersonInfo, Point, PosPayload,
  PresenceMeta, Profile, RemoteAvatar, SignalData, Status, Stroke, Toast, TvState, PokePayload, WavePayload, PongGameUi, PongRank, BoardKind, BoardGameUi,
} from "./types";
import { VoiceMesh, audioLevel } from "./voice";
import { cleanDecor, defaultDecor, ownerKey, type DeskDecor } from "./decor";
import { Npcs } from "./npc";
import { PowerGrid, power } from "./power";
import {
  applyLayout, emptyLayout, layoutFits, layoutItem, loadLayout, saveLayout, LAYOUT_ITEMS, type LayoutState,
  BOARDS, COLS, DESKS, EXTRA_SLOTS, SEATS, activateExtraDesk, extraDeskIds, FURNITURE, HUG_DURATION, MURALS, ROWS, SCREENS, SPAWN, SPEED, TILE, ZONES, audibility, clearSegment, findPath, isBlocked, isNear, seatAt, seatApproaches, zoneAt, zoneById,
  zoneOfTile, type Furn, type Seat, type Zone,
} from "./world";

const RUN_MULTIPLIER = 1.52;
const HUG_RANGE = 52;
const HUG_OFFER_TTL = 9000;
type HugInvite = { id: string; from: string; to: string };
const SPEAKING_LEVEL = 0.04;
const SEND_EVERY_MS = 120;
const VOICE_TICK_MS = 150;
const BUBBLE_MS = 6000;
const DANCE_MS = 8000;
const WAVE_MS = 3500;
const ZOOM_MIN = 0.5, ZOOM_MAX = 2.5;
const POS_KEY = "movtec-pos";
const CHAT_KEY = "movtec-chat";
const GROUPS_KEY = "movtec-grupos";
const DAILY_KEY = "movtec-daily";
const ONB_KEY = "movtec-onboarding-meet";
const LIGHTS_KEY = "movtec-luzes-musica";
const TVS_KEY = "movtec-tvs";
const BOARDS_KEY = "movtec-boards";
const validLights = (l: unknown): l is RoomLights => {
  const x = l as RoomLights;
  return !!x && ["on", "off", "color", "party"].includes(x.mode) && typeof x.color === "string" && /^#[0-9a-f]{6}$/i.test(x.color) && typeof x.updatedAt === "number";
};
const MUSIC_KEY = "movtec-music";
const PONG_KEY = "movtec-pong";
const BOARD_KEY = "movtec-boards";
const MACHINE = "Máquina";
const MURAL_KEY = "movtec-mural";
const WORK_KEY = "movtec-work";
const DECOR_KEY = "movtec-mesas";
export const MURAL_COLORS = ["#fde68a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#ddd6fe", "#fed7aa"];
const MAX_STROKES = 300;

/** Só aceita links https (evita javascript: e afins). */
export const isSafeUrl = (u: string) => /^https:\/\/[^\s]+$/i.test(u);

/** Pega o ID de um link do YouTube (watch, youtu.be, shorts, embed). */
export function youtubeId(url: string): string | null {
  const m = url.trim().match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{11}$/.test(url.trim()) ? url.trim() : null;
}

export interface EngineCallbacks {
  onUi: (s: OfficeUiState) => void;
  onChat: (msgs: ChatMessage[]) => void;
  onToast: (t: Toast) => void;
  onAvatarClick: (c: AvatarClick | null) => void;
  onDailyClick: () => void;
  onKnockPrompt: (k: KnockPrompt | null) => void;
  /** tocou na TV de uma sala de equipe ou na TV da Sala de Lazer */
  onScreen: (id: string) => void;
  /** tocou num quadro branco */
  onBoard: (id: string) => void;
  /** o quadro mudou (para atualizar a tela de desenho aberta) */
  onBoardChange: (id: string) => void;
  /** tocou no mural de links */
  onMural: (id: string) => void;
  /** tocou numa mesa de trabalho */
  onDesk: (id: string) => void;
  /** tocou na Central Cloud (conserto da energia) */
  onCloud?: () => void;
}

function officeId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
}

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* cheio ou privado */ }
}

/**
 * Motor do escritório: movimento, tempo real (Supabase), voz (WebRTC), regras das salas,
 * chat, aceno, Daily, TVs, quadros e música. O desenho em pixel art fica no OfficeScene.
 */
export class OfficeEngine {
  readonly myId = officeId();
  /** identidade estável (conta Google) usada nos grupos; sem login, cai no id da sessão */
  private myUid: string;
  private me: Avatar;
  private others = new Map<string, RemoteAvatar>();
  private voice: VoiceMesh;
  private tr: Transport | null = null;
  private subscribed = false;
  private reconnecting = false;
  private online = 1;
  private needTap = false;
  private chat: ChatMessage[] = [];
  private pendingPos = new Map<string, PosPayload>();
  private presenceIds: string[] = [];

  // estado compartilhado
  private daily: DailyConfig = { ...DEFAULT_DAILY, updatedAt: 0 };
  private onb: DailyConfig = { ...DEFAULT_ONBOARDING, updatedAt: 0 };
  private lastPianoIn = 0;
  private lights: RoomLights = { mode: "on", color: "#a855f7", updatedAt: 0 };
  private tvs: Record<string, TvState> = {};
  private boards: Record<string, BoardState> = {};
  private music: MusicState | null = null;
  private pongRank: PongRank = {};
  private pongTick = 0;
  private boardOpen: BoardKind | null = null;
  private boardGame: BoardGameUi | null = null;
  private boardInvites = new Map<string, { from: string; kind: BoardKind }>();
  private boardListeners = new Set<(data: unknown) => void>();
  private boardRank: Record<BoardKind, PongRank> = { chess: {}, ttt: {}, pool: {} };
  private boardApplied: string[] = [];
  private pongApplied: string[] = [];
  private pongGame: PongGameUi | null = null;
  private pongInvites = new Map<string, string>();
  private pongListeners = new Set<(data: unknown) => void>();
  private mural: MuralState = { items: [], deleted: [] };
  private images = new Map<string, HTMLImageElement>();

  // salas
  private grants = new Map<string, number>();
  private knock: KnockPrompt | null = null;
  private knockRequestId = "";
  private lastKnockPromptAt = 0;
  private lastZoneOf = new Map<string, string>();
  private lastEnterToast = new Map<string, number>();

  // câmera e entrada
  private scene: OfficeScene;
  private userZoom = 1;
  private overview = false;
  private pointers = new Map<number, { x: number; y: number }>();
  /** arrastando o dedo: de onde começou (tela) e onde a câmera estava (mundo) */
  private drag: { id: number; sx: number; sy: number; cx: number; cy: number; moved: boolean } | null = null;
  /** vista solta (arrastada); null = segue a minha bonequinha */
  private camFree: Point | null = null;
  /** mesas decoradas (Lojinha) */
  private decors: Record<string, DeskDecor> = {};
  private pinchDist = 0;
  private path: Point[] = [];
  /** assento escolhido: senta quando chegar perto */
  private selectedBed?:Point;
  private gardenTool?: {action:FarmTool; seed:Seed; report:(message:string)=>void};
  equipGardenTool(action:FarmTool | undefined, seed:Seed, report:(message:string)=>void) {
    this.gardenTool = action ? {action,seed,report} : undefined;
  }
  private pendingGarden?:{action:FarmTool;seed:Seed;target:Point;report:(message:string)=>void};
  private pendingSeat: { seat: Seat; approach: Point } | null = null;
  private hugOffers = new Map<string, HugInvite & { expires: number }>();
  /** onde estava antes de sentar (pra levantar pro lado, ex.: sofá) */
  private seatExit: Point | null = null;
  private keys = new Set<string>();
  private lastFrame = performance.now();
  private lastSent = 0;
  private lastPosKey = "";
  private raf = 0;
  private voiceTimer = 0;
  private titleTimer = 0;
  private lastUi = "";
  private stopped = false;
  private requestingMic = false;
  private localAnalyser: AnalyserNode | null = null;
  private resizeObserver: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    overlay: HTMLDivElement,
    private session: MediaSession,
    private cb: EngineCallbacks,
  ) {
    if (typeof location !== "undefined" && location.search.includes("debug")) (window as unknown as { __eng: unknown }).__eng = this;
    const { profile, stream, audioCtx } = session;
    this.myUid = session.uid ?? this.myId;
    // uma conta = um boneco: se abrir outra aba, esta fica de lado (a mais nova assume)
    if (session.uid && typeof BroadcastChannel !== "undefined") {
      const started = Date.now(), ch = new BroadcastChannel("movtec-aba-" + session.uid);
      this.tabCh = ch;
      ch.onmessage = (e) => {
        const m = e.data as { t?: string; id?: string; at?: number } | null;
        if (m?.t !== "hello" || !m.id || m.id === this.myId || typeof m.at !== "number") return;
        if (m.at > started || (m.at === started && m.id > this.myId)) this.supersede();
      };
      ch.postMessage({ t: "hello", id: this.myId, at: started });
    }
    for (const g of load<ChatGroup[]>(GROUPS_KEY, [])) if (Array.isArray(g?.members) && g.members.includes(this.myUid)) this.groups.set(g.id, g);
    const localTrack = stream?.getAudioTracks()[0] ?? null;
    this.me = {
      id: this.myId, name: profile.name, look: normalizeLook(profile.look), team: profile.team, status: "disponivel",
      muted: !localTrack, speaking: false, dir: "down", moving: false, bubble: null, waveUntil: 0,
      sitting: false, x: 0, y: 0,
    };
    Object.assign(this.me, this.savedPosition());
    this.me.work = validWork(load<unknown>(WORK_KEY, null));

    if (audioCtx && stream) {
      this.localAnalyser = audioCtx.createAnalyser();
      this.localAnalyser.fftSize = 512;
      audioCtx.createMediaStreamSource(stream).connect(this.localAnalyser);
    }

    this.voice = new VoiceMesh({
      myId: this.myId, localTrack, audioCtx, iceServers: ICE_SERVERS,
      sendSignal: (to, data) => this.broadcast("signal", { from: this.myId, to, data }),
      onNeedTap: () => { this.needTap = true; },
      sendAudio: (to, c) => this.broadcast("wsaudio", { from: this.myId, to, c }),
    });
    if (stream) this.voice.startFallback(stream);

    this.scene = new OfficeScene(canvas, overlay, zone=>this.canEnter(zone));
    if (import.meta.env.MODE === "test") (window as unknown as { __engine: OfficeEngine }).__engine = this; // só nos testes
    this.resizeObserver = new ResizeObserver(() => this.scene.resize());

    // estado salvo neste aparelho
    this.chat = load<ChatMessage[]>(CHAT_KEY, []).slice(-100);
    const d = load<DailyConfig | null>(DAILY_KEY, null);
    if (d && typeof d.title === "string" && (!d.url || isSafeUrl(d.url))) this.daily = d;
    const lt = load<RoomLights | null>(LIGHTS_KEY, null);
    if (lt && validLights(lt)) { this.lights = lt; this.scene.setLights(lt); }
    const ob = load<DailyConfig | null>(ONB_KEY, null);
    if (ob && typeof ob.title === "string" && (!ob.url || isSafeUrl(ob.url))) this.onb = ob;
    this.tvs = load<Record<string, TvState>>(TVS_KEY, {});
    this.boards = load<Record<string, BoardState>>(BOARDS_KEY, {});
    this.music = load<MusicState | null>(MUSIC_KEY, null);
    const savedPong = load<{ rank?: PongRank; applied?: string[] }>(PONG_KEY, {});
    this.pongRank = savedPong.rank && typeof savedPong.rank === "object" ? savedPong.rank : {};
    this.pongApplied = Array.isArray(savedPong.applied) ? savedPong.applied.slice(-300) : [];
    const savedBoards = load<{ rank?: Record<string, PongRank>; applied?: string[] }>(BOARD_KEY, {});
    for (const k of ["chess", "ttt", "pool"] as BoardKind[]) {
      const r = savedBoards.rank?.[k];
      if (r && typeof r === "object") this.boardRank[k] = r;
    }
    this.boardApplied = Array.isArray(savedBoards.applied) ? savedBoards.applied.slice(-300) : [];
    if (this.music && !Array.isArray(this.music.queue)) this.music.queue = [];
    const mu = load<MuralState | null>(MURAL_KEY, null);
    if (mu && Array.isArray(mu.items)) this.mural = { items: mu.items.filter(validMural), deleted: Array.isArray(mu.deleted) ? mu.deleted : [] };
    for (const x of Object.values(load<Record<string, unknown>>(DECOR_KEY, {}))) {
      const dc = cleanDecor(x);
      if (dc) this.decors[dc.deskId] = dc;
    }
  }

  // ================================================================ ciclo de vida
  start() {
    this.scene.resize();
    this.resizeObserver.observe(this.canvas);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.clearKeys);
    window.addEventListener("pointerdown", this.unlockAudio, true);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.connect();
    this.cb.onChat([...this.chat]);
    this.redrawAllScreens();
    for (const dc of Object.values(this.decors)) this.drawDesk(dc.deskId);
    this.raf = requestAnimationFrame(this.loop);
    // voz e interface num timer (continua com a aba em segundo plano)
    this.voiceTimer = window.setInterval(() => {
      this.updateVoice();
      this.checkEntries();
      this.emitUi();
      if (this.subscribed && ++this.pongTick % 100 === 0) { this.sharePongRank(); this.shareBoardRank(); }
    }, VOICE_TICK_MS);
  }

  private tabCh: BroadcastChannel | null = null;
  /** Outra aba da mesma conta abriu: esta desconecta pra não duplicar o boneco. */
  private supersede() {
    if (this.stopped) return;
    this.stop();
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;z-index:99999;background:#1b1830f2;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:600 16px system-ui;text-align:center;padding:24px";
    box.innerHTML = "<div style='font-size:34px'>🪑</div><div>O escritório foi aberto em outra aba.<br><span style='font-weight:400;opacity:.8'>Cada conta tem um boneco só.</span></div>";
    const btn = document.createElement("button");
    btn.textContent = "Usar nesta aba";
    btn.style.cssText = "padding:12px 22px;border-radius:12px;border:0;font:700 16px system-ui;background:#f59e0b;color:#222;cursor:pointer";
    btn.onclick = () => location.reload();
    box.append(btn);
    document.body.append(box);
  }
  stop() {
    this.stopped = true;
    this.tabCh?.close();
    cancelAnimationFrame(this.raf);
    clearInterval(this.voiceTimer);
    clearInterval(this.titleTimer);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.clearKeys);
    window.removeEventListener("pointerdown", this.unlockAudio, true);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.voice.closeAll();
    this.scene.dispose();
    this.stopCafeSound?.();
    if (this.cafeAudio) void this.cafeAudio.close();
    this.tr?.close();
    this.session.stream?.getTracks().forEach((t) => t.stop());
  }

  // ================================================================ ações da interface
  async toggleMute() {
    if (!this.session.stream) {
      if (this.requestingMic) return;
      this.requestingMic = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (this.stopped) { stream.getTracks().forEach(t => t.stop()); return; }
        const track = stream.getAudioTracks()[0];
        this.voice.setLocalTrack(track);
        this.voice.startFallback(stream);
        this.session.stream = stream;
        const ctx = this.session.audioCtx;
        if (ctx) {
          this.localAnalyser = ctx.createAnalyser();
          this.localAnalyser.fftSize = 512;
          ctx.createMediaStreamSource(stream).connect(this.localAnalyser);
        }
      } catch {
        if (!this.stopped) this.notify({ id: officeId(), kind: "info", fromId: "", title: "Microfone indisponível. Confira a permissão do navegador e tente novamente." });
        return;
      } finally { this.requestingMic = false; }
    }
    this.me.muted = !this.me.muted;
    void this.trackPresence();
    this.emitUi();
  }

  setWork(w: WorkInfo) {
    this.me.work = validWork(w);
    save(WORK_KEY, this.me.work ?? null);
    void this.trackPresence();
    this.emitUi();
  }

  setMood(value: string) {
    this.me.mood = validMood(value);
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

  updateProfile(p: Profile) {
    this.me.name = p.name.trim().slice(0, 20) || this.me.name;
    this.me.look = normalizeLook(p.look);
    this.me.team = p.team;
    void this.trackPresence();
    this.redrawAllScreens();
    this.emitUi();
  }

  goTo(id: string) {
    const o = this.others.get(id);
    if (!o?.hasPos) return;
    this.walkTo({ x: o.tx, y: o.ty }, true);
    this.cb.onAvatarClick(null);
  }

  private closeEnoughToHug(a: Avatar, b: Avatar) {
    return !a.sitting && !b.sitting && zoneAt(a).id === zoneAt(b).id &&
      Math.hypot(a.x - b.x, a.y - b.y) <= HUG_RANGE && clearSegment(a, b);
  }

  requestHug(id: string) {
    const other = this.others.get(id);
    if (this.consuming() || this.playing || this.cafeOpen || !other?.hasPos) return;
    if (!this.closeEnoughToHug(this.me, other)) {
      this.cb.onAvatarClick(null);
      this.notify({ id: officeId(), kind: "info", fromId: id, title: "Aproxime-se de pé para abraçar" });
      return;
    }
    const now = performance.now();
    for (const [key, offer] of this.hugOffers) {
      if (offer.expires < now) this.hugOffers.delete(key);
      else if (offer.to === id && offer.from === this.myId) return;
    }
    const offer = { id: officeId(), from: this.myId, to: id };
    this.hugOffers.set(offer.id, { ...offer, expires: now + HUG_OFFER_TTL });
    this.broadcast("hug-invite", offer);
    this.cb.onAvatarClick(null);
    this.notify({ id: offer.id, kind: "info", fromId: id, title: `Pedido de abraço enviado a ${other.name}` });
  }

  answerHug(toast: Toast, accept: boolean) {
    const invite = this.hugOffers.get(toast.id);
    if (!invite || invite.to !== this.myId) return;
    this.hugOffers.delete(invite.id);
    const other = this.others.get(invite.from);
    if (!accept || this.consuming() || this.playing || this.cafeOpen || !other?.hasPos ||
      performance.now() > invite.expires || !this.closeEnoughToHug(this.me, other)) return;
    this.poseHug(this.me, other);
    this.poseHug(other, this.me);
    this.broadcast("hug-accept", invite);
  }

  private poseHug(a: Avatar, toward: Avatar) {
    if (a === this.me) {
      this.keys.clear();
      this.path = [];
      this.pendingSeat = null;
    }
    a.dir = dirOf(toward.x - a.x, toward.y - a.y, a.dir);
    a.moving = false;
    a.running = false;
    a.hugUntil = performance.now() + HUG_DURATION;
    a.hugWith = toward.id;
  }

  // ---------------- ping pong: convite, partida online e ranking
    pongInvite(toId: string) {
    const other = this.others.get(toId);
    if (!other) return;
    this.pongLeave(false);
    const id = officeId();
    this.pongGame = { id, role: "host", opponentId: toId, opponentName: other.name, status: "waiting" };
    this.broadcast("pong-invite", { id, from: this.myId, fromName: this.me.name, to: toId });
    this.emitUi();
  }
  acceptPong(inviteId: string) {
    const from = this.pongInvites.get(inviteId);
    const other = from ? this.others.get(from) : undefined;
    this.pongInvites.delete(inviteId);
    if (!from || !other) return;
    this.pongGame = { id: inviteId, role: "guest", opponentId: from, opponentName: other.name, status: "playing" };
    this.playing = true;
    this.keys.clear();
    this.broadcast("pong-reply", { id: inviteId, from: this.myId, to: from, ok: true });
    this.emitUi();
  }
  declinePong(inviteId: string) {
    const from = this.pongInvites.get(inviteId);
    this.pongInvites.delete(inviteId);
    if (from) this.broadcast("pong-reply", { id: inviteId, from: this.myId, to: from, ok: false });
  }
  /** Dados rápidos da partida (posição da bola/raquetes) direto pro adversário. */
  pongSend(data: object) {
    if (!this.pongGame) return;
    this.broadcast("pong-data", { id: this.pongGame.id, from: this.myId, to: this.pongGame.opponentId, data });
  }
  pongListen(fn: (data: unknown) => void) {
    this.pongListeners.add(fn);
    return () => { this.pongListeners.delete(fn); };
  }
  /** Quem hospeda a partida informa quem ganhou: o ranking é atualizado pra todo mundo. */
  pongReport(hostWon: boolean, round = 0) {
    const g = this.pongGame;
    if (!g || g.role !== "host") return;
    const opponent = this.others.get(g.opponentId);
    if (!opponent) return;
    const winner = hostWon ? this.me.name : opponent.name;
    const loser = hostWon ? opponent.name : this.me.name;
    const rid = round ? `${g.id}-${round}` : g.id;
    this.applyPongResult(rid, winner, loser);
    this.broadcast("pong-result", { id: rid, winner, loser });
    this.sharePongRank();
  }
  /** Partida contra a máquina: conta só pra você (a máquina não entra no ranking). */
  pongReportCpu(won: boolean) {
    const id = officeId();
    const winner = won ? this.me.name : MACHINE, loser = won ? MACHINE : this.me.name;
    this.applyPongResult(id, winner, loser);
    this.broadcast("pong-result", { id, winner, loser });
    this.sharePongRank();
  }
  private applyPongResult(id: string, winner: string, loser: string) {
    if (this.pongApplied.includes(id)) return;
    this.pongApplied = [...this.pongApplied, id].slice(-300);
    const bump = (name: string, key: "wins" | "losses") => {
      if (name === MACHINE) return;
      const k = ownerKey(name);
      const cur = this.pongRank[k] ?? { name: name.slice(0, 20), wins: 0, losses: 0 };
      this.pongRank = { ...this.pongRank, [k]: { ...cur, name: name.slice(0, 20), [key]: cur[key] + 1 } };
    };
    bump(winner, "wins");
    bump(loser, "losses");
    this.savePong();
  }
  private sharePongRank() {
    if (Object.keys(this.pongRank).length) this.broadcast("pong-sync", { rank: this.pongRank, applied: this.pongApplied });
  }
  private savePong() {
    save(PONG_KEY, { rank: this.pongRank, applied: this.pongApplied });
    this.drawPongBoard();
    this.emitUi();
  }
  pongLeave(notify = true) {
    const g = this.pongGame;
    if (!g) return;
    if (notify) this.broadcast("pong-leave", { id: g.id, from: this.myId, to: g.opponentId });
    this.pongGame = null;
  }

  // ---------------- xadrez e jogo da velha: convite, partida online e ranking (um por jogo)
  boardInvite(toId: string) {
    const kind = this.boardOpen;
    const other = this.others.get(toId);
    if (!kind || !other) return;
    this.boardLeave(false);
    const id = officeId();
    this.boardGame = { kind, id, role: "host", opponentId: toId, opponentName: other.name, status: "waiting" };
    this.broadcast("bg-invite", { id, kind, from: this.myId, fromName: this.me.name, to: toId });
    this.emitUi();
  }
  acceptBoard(inviteId: string) {
    const inv = this.boardInvites.get(inviteId);
    const other = inv ? this.others.get(inv.from) : undefined;
    this.boardInvites.delete(inviteId);
    if (!inv || !other) return;
    this.boardLeave(true);
    this.boardGame = { kind: inv.kind, id: inviteId, role: "guest", opponentId: inv.from, opponentName: other.name, status: "playing" };
    this.boardOpen = inv.kind;
    this.playing = true;
    this.keys.clear();
    this.broadcast("bg-reply", { id: inviteId, from: this.myId, to: inv.from, ok: true });
    this.emitUi();
  }
  declineBoard(inviteId: string) {
    const inv = this.boardInvites.get(inviteId);
    this.boardInvites.delete(inviteId);
    if (inv) this.broadcast("bg-reply", { id: inviteId, from: this.myId, to: inv.from, ok: false });
  }
  boardSend(data: object) {
    const g = this.boardGame;
    if (!g) return;
    this.broadcast("bg-data", { id: g.id, from: this.myId, to: g.opponentId, data });
  }
  boardListen(fn: (data: unknown) => void) {
    this.boardListeners.add(fn);
    return () => { this.boardListeners.delete(fn); };
  }
  /** Fim de partida (online ou contra a máquina). winner/loser = nome de quem ganhou/perdeu. Idempotente por id. */
  boardReport(kind: BoardKind, id: string, winner: string, loser: string) {
    this.applyBoardResult(kind, id, winner, loser);
    this.broadcast("bg-result", { kind, id, winner, loser });
    this.shareBoardRank();
  }
  private applyBoardResult(kind: BoardKind, id: string, winner: string, loser: string) {
    if (kind !== "chess" && kind !== "ttt" && kind !== "pool") return;
    const key = kind + ":" + id;
    if (this.boardApplied.includes(key)) return;
    this.boardApplied = [...this.boardApplied, key].slice(-300);
    const bump = (name: string, field: "wins" | "losses") => {
      if (name === MACHINE) return;
      const k = ownerKey(name);
      const cur = this.boardRank[kind][k] ?? { name: name.slice(0, 20), wins: 0, losses: 0 };
      this.boardRank = { ...this.boardRank, [kind]: { ...this.boardRank[kind], [k]: { ...cur, name: name.slice(0, 20), [field]: cur[field] + 1 } } };
    };
    bump(winner, "wins");
    bump(loser, "losses");
    this.saveBoards();
  }
  private shareBoardRank() {
    if (Object.values(this.boardRank).some((r) => Object.keys(r).length)) this.broadcast("bg-sync", { rank: this.boardRank, applied: this.boardApplied });
  }
  private saveBoards() {
    save(BOARD_KEY, { rank: this.boardRank, applied: this.boardApplied });
    this.emitUi();
  }
  boardLeave(notify = true) {
    const g = this.boardGame;
    if (!g) return;
    if (notify) this.broadcast("bg-leave", { id: g.id, from: this.myId, to: g.opponentId });
    this.boardGame = null;
  }
  closeBoard() {
    this.boardLeave();
    this.boardOpen = null;
    this.playing = false;
    this.keys.clear();
    this.emitUi();
  }
  private rankingList() {
    return Object.values(this.pongRank).sort((a, b) => b.wins - a.wins || a.losses - b.losses || a.name.localeCompare(b.name));
  }
  private drawPongBoard() {
    const list = this.rankingList().slice(0, 5);
    this.scene.drawScreen("pong", (ctx, w, h) => {
      ctx.fillStyle = "#0f3d3d";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#1f6f6f";
      ctx.fillRect(0, 0, w, h * 0.2);
      ctx.fillStyle = "#fff2ce";
      ctx.textAlign = "center";
      ctx.font = `800 ${Math.round(h * 0.13)}px system-ui, sans-serif`;
      ctx.fillText("🏓 Ranking Ping Pong", w / 2, h * 0.15);
      ctx.font = `700 ${Math.round(h * 0.1)}px system-ui, sans-serif`;
      if (!list.length) {
        ctx.fillStyle = "#cfe9e0";
        ctx.fillText("Ninguém jogou ainda!", w / 2, h * 0.55);
        ctx.fillText("Convide alguém na mesa", w / 2, h * 0.72);
        return;
      }
      list.forEach((r, i) => {
        const y = h * (0.33 + i * 0.15);
        ctx.fillStyle = i === 0 ? "#ffd54a" : "#e7f5ef";
        ctx.textAlign = "left";
        ctx.fillText(`${["🥇", "🥈", "🥉", "4º", "5º"][i]} ${r.name.length > 12 ? r.name.slice(0, 11) + "…" : r.name}`, w * 0.06, y);
        ctx.textAlign = "right";
        ctx.fillText(`${r.wins}V · ${r.losses}D`, w * 0.94, y);
      });
    });
  }

  /** Cutuca alguém (principalmente quem está focado): aparece um aviso pra pessoa. */
  poke(id: string) {
    this.broadcast("poke", { from: this.myId, to: id } satisfies PokePayload);
    this.cb.onAvatarClick(null);
    this.notify({ id: officeId(), kind: "info", fromId: id, title: `Você cutucou ${this.others.get(id)?.name ?? "a pessoa"} 👉` });
  }

  dance() {
    if (this.me.sitting || this.me.moving || this.me.ride) {
      this.notify({ id: officeId(), kind: "info", fromId: this.myId, title: "Fique de pé e pare de andar para dançar." });
      return;
    }
    const now = performance.now();
    const active = (this.me.danceUntil ?? 0) <= now;
    this.me.danceUntil = active ? now + DANCE_MS : 0;
    this.me.waveUntil = 0;
    this.broadcast("dance", { from: this.myId, active });
  }

  wave(id = "") {
    this.me.danceUntil = 0;
    const payload: WavePayload = { from: this.myId, to: id };
    this.broadcast("wave", payload);
    this.me.waveUntil = performance.now() + WAVE_MS;
    this.cb.onAvatarClick(null);
  }

  // ---------------- grupos de conversa
  private groups = new Map<string, ChatGroup>();
  private saveGroups() { save(GROUPS_KEY, [...this.groups.values()]); }
  private uidOf(id: string) { return this.others.get(id)?.uid ?? id; }
  private nameOfUid(uid: string, g?: ChatGroup) {
    if (uid === this.myUid) return "você";
    for (const o of this.others.values()) if ((o.uid ?? o.id) === uid) return o.name;
    return g?.names[uid] ?? "alguém";
  }
  private groupInfo(g: ChatGroup, text: string) {
    this.addChat({ id: officeId(), fromId: "", fromName: "Grupo", text: `👥 ${text}`, scope: "group", gid: g.id, gname: g.name, ts: Date.now(), mine: false });
  }
  private cleanGroup(g: ChatGroup): ChatGroup | null {
    if (!g || typeof g.id !== "string" || !Array.isArray(g.members)) return null;
    const names: Record<string, string> = {};
    for (const [k, v] of Object.entries(g.names ?? {})) if (typeof v === "string") names[String(k).slice(0, 64)] = v.slice(0, 20);
    return { id: g.id.slice(0, 64), name: String(g.name ?? "Grupo").slice(0, 30), members: [...new Set(g.members.map((m) => String(m).slice(0, 64)))].slice(0, 40), by: String(g.by ?? "").slice(0, 20), owner: String(g.owner ?? "").slice(0, 64), names };
  }
  private namesFor(uids: string[], base: Record<string, string> = {}) {
    const out = { ...base };
    for (const u of uids) { const n = this.nameOfUid(u); if (n !== "você" && n !== "alguém") out[u] = n; else if (u === this.myUid) out[u] = this.me.name; }
    return out;
  }
  private putGroup(g: ChatGroup) { this.groups.set(g.id, g); this.saveGroups(); this.emitUi(); }
  private dropGroup(gid: string) { this.groups.delete(gid); this.saveGroups(); this.emitUi(); }

  createGroup(name: string, ids: string[]): string | null {
    const members = [...new Set([this.myUid, ...ids.filter((i) => this.others.has(i)).map((i) => this.uidOf(i))])];
    if (members.length < 2) return null;
    const g: ChatGroup = { id: officeId(), name: name.trim().slice(0, 30) || "Grupo", members, by: this.me.name, owner: this.myUid, names: this.namesFor(members) };
    this.putGroup(g);
    this.broadcast("group-update", g);
    this.groupInfo(g, `Você criou o grupo “${g.name}” com: ${members.filter((u) => u !== this.myUid).map((u) => this.nameOfUid(u, g)).join(", ")}`);
    return g.id;
  }

  /** Só quem criou: renomear, adicionar (ids de pessoas online) e remover (uids). */
  updateGroup(gid: string, patch: { name?: string; add?: string[]; remove?: string[] }) {
    const g = this.groups.get(gid);
    if (!g || g.owner !== this.myUid) return;
    const addUids = (patch.add ?? []).filter((i) => this.others.has(i)).map((i) => this.uidOf(i)).filter((u) => !g.members.includes(u));
    const rem = (patch.remove ?? []).filter((u) => u !== this.myUid && g.members.includes(u));
    const ng: ChatGroup = { ...g, name: patch.name?.trim().slice(0, 30) || g.name, members: [...g.members.filter((u) => !rem.includes(u)), ...addUids] };
    ng.names = this.namesFor(ng.members, g.names);
    this.putGroup(ng);
    // avisa também quem saiu, pra o grupo sumir pra essa pessoa
    this.broadcast("group-update", { ...ng, removed: rem });
    if (ng.name !== g.name) this.groupInfo(ng, `Você renomeou o grupo para “${ng.name}”`);
    if (addUids.length) this.groupInfo(ng, `Você adicionou ${addUids.map((u) => this.nameOfUid(u, ng)).join(", ")}`);
    if (rem.length) this.groupInfo(ng, `Você removeu ${rem.map((u) => g.names[u] ?? this.nameOfUid(u, g)).join(", ")}`);
  }

  /** Só quem criou: apaga o grupo para todos. */
  deleteGroup(gid: string) {
    const g = this.groups.get(gid);
    if (!g || g.owner !== this.myUid) return;
    this.broadcast("group-delete", { id: g.id, owner: g.owner, by: this.me.name, name: g.name });
    this.dropGroup(gid);
  }

  /** Qualquer membro pode sair. Se quem sai é quem administra, passa para o próximo membro. */
  leaveGroup(gid: string) {
    const g = this.groups.get(gid);
    if (!g) return;
    this.broadcast("group-leave", { id: gid, uid: this.myUid, name: this.me.name });
    this.dropGroup(gid);
  }

  private applyLeave(gid: string, uid: string, name: string) {
    const g = this.groups.get(gid);
    if (!g || !g.members.includes(uid) || uid === this.myUid) return;
    const members = g.members.filter((u) => u !== uid);
    if (members.length < 2) { this.dropGroup(gid); this.notify({ id: officeId(), kind: "info", fromId: "", title: `${name} saiu e o grupo “${g.name}” acabou` }); return; }
    const ng: ChatGroup = { ...g, members, owner: g.owner === uid ? members[0] : g.owner };
    this.putGroup(ng);
    this.groupInfo(ng, `${name} saiu do grupo`);
    if (g.owner === uid && ng.owner === this.myUid) this.groupInfo(ng, "Você agora administra o grupo");
  }

  private learnGroup(raw: ChatGroup & { removed?: string[] }, announce: boolean) {
    const g = this.cleanGroup(raw);
    if (!g) return;
    const old = this.groups.get(g.id);
    if (old && old.owner && g.owner && old.owner !== g.owner) return; // só quem administra altera
    if (!g.members.includes(this.myUid)) {
      if (old) { this.dropGroup(g.id); this.notify({ id: officeId(), kind: "dm", fromId: "", title: `Você foi removido do grupo “${old.name}”` }); }
      return;
    }
    if (!old) {
      this.putGroup(g);
      if (announce) {
        this.groupInfo(g, `${g.by} criou o grupo “${g.name}” com: ${g.members.filter((u) => u !== this.myUid).map((u) => this.nameOfUid(u, g)).join(", ")}`);
        this.notify({ id: officeId(), kind: "dm", fromId: "", title: `${g.by} adicionou você ao grupo “${g.name}”` });
      }
      return;
    }
    if (!announce) return; // mensagem comum não altera o grupo
    this.putGroup(g);
    if (g.name !== old.name) this.groupInfo(g, `O grupo agora se chama “${g.name}”`);
    const added = g.members.filter((u) => !old.members.includes(u)), gone = old.members.filter((u) => !g.members.includes(u));
    if (added.length) this.groupInfo(g, `${added.map((u) => this.nameOfUid(u, g)).join(", ")} entrou no grupo`);
    if (gone.length) this.groupInfo(g, `${gone.map((u) => this.nameOfUid(u, old)).join(", ")} saiu do grupo`);
  }

  sendChat(text: string, scope: ChatScope, dmId?: string, gid?: string, img?: string) {
    const clean = text.trim().slice(0, 500);
    if (!clean && !img) return;
    let to: string[] = [];
    let toName: string | undefined;
    const grp = scope === "group" && gid ? this.groups.get(gid) : undefined;
    if (scope === "group") { if (!grp) return; to = grp.members.filter((i) => i !== this.myUid); }
    if (scope === "nearby") to = [...this.others].filter(([, o]) => o.hasPos && isNear(this.me, { x: o.tx, y: o.ty })).map(([id]) => id);
    if (scope === "dm" && dmId) {
      to = [dmId];
      toName = this.others.get(dmId)?.name;
    }
    const payload: ChatPayload = {
      id: officeId(), fromId: this.myId, fromName: this.me.name, text: clean, scope, to, toName, ts: Date.now(),
      ...(grp ? { gid: grp.id, gname: grp.name, members: grp.members, gown: grp.owner, gnames: grp.names } : {}),
      ...(img ? { img } : {}),
    };
    this.broadcast("chat", payload);
    this.addChat({ ...payload, mine: true });
    if (scope === "all" || scope === "nearby") if (clean) this.me.bubble = { text: clean, until: performance.now() + BUBBLE_MS };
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

  // ---------------- Piano da Sala de Música
  playPiano(note: number) {
    if (power.out || !Number.isInteger(note) || note < 36 || note > 96) return;
    playPianoNote(note, this.session.audioCtx);
    this.broadcast("piano", { n: note });
  }

  // ---------------- Luzes da Sala de Música
  setLights(mode: RoomLights["mode"], color?: string) {
    if (power.out) return;
    const c = color && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : this.lights.color;
    this.lights = { mode, color: c, updatedAt: Date.now(), by: this.me.name };
    save(LIGHTS_KEY, this.lights);
    this.scene.setLights(this.lights);
    this.broadcast("luzes", this.lights);
    this.emitUi();
  }

  // ---------------- Meet da Sala de Onboarding (vale pra todos, como a Daily)
  setOnboarding(d: { title: string; time: string; url: string }) {
    const url = d.url.trim();
    if (url && !isSafeUrl(url)) return false;
    this.onb = {
      title: d.title.trim().slice(0, 60) || DEFAULT_ONBOARDING.title, time: d.time.trim().slice(0, 40),
      url: url.slice(0, 300), updatedAt: Date.now(), updatedBy: this.me.name,
    };
    save(ONB_KEY, this.onb);
    this.broadcast("onb-meet", this.onb);
    this.emitUi();
    return true;
  }

  // ---------------- Daily
  setDaily(d: { title: string; time: string; url: string }) {
    const url = d.url.trim();
    if (url && !isSafeUrl(url)) return false;
    this.daily = {
      title: d.title.trim().slice(0, 60) || DEFAULT_DAILY.title, time: d.time.trim().slice(0, 40),
      url: url.slice(0, 300), updatedAt: Date.now(), updatedBy: this.me.name,
    };
    save(DAILY_KEY, this.daily);
    this.broadcast("daily", this.daily);
    this.drawDaily();
    this.emitUi();
    return true;
  }

  // ---------------- TV da equipe
  canEditTv(zoneId: string) {
    if (zoneId === "onboarding") return true; // TV da Sala de Onboarding: qualquer pessoa troca a foto
    const z = zoneById(zoneId);
    return !!z?.team && (z.team === this.me.team || isMasterTeam(this.me.team));
  }
  tvImage(zoneId: string) {
    return this.tvs[zoneId]?.img ?? null;
  }
  setTv(zoneId: string, img: string) {
    if (!this.canEditTv(zoneId) || !img.startsWith("data:image/jpeg;base64,") || img.length > 200_000) return;
    const tv: TvState = { zoneId, img, updatedAt: Date.now(), by: this.me.name };
    this.applyTv(tv);
    this.broadcast("tv", tv);
  }
  private applyTv(tv: TvState) {
    if ((this.tvs[tv.zoneId]?.updatedAt ?? 0) >= tv.updatedAt) return;
    this.tvs[tv.zoneId] = tv;
    save(TVS_KEY, this.tvs);
    this.drawTv(tv.zoneId);
    this.emitUi();
  }

  // ---------------- quadro branco
  board(id: string): BoardState {
    return this.boards[id] ?? { strokes: [], clearedAt: 0 };
  }
  addStroke(boardId: string, stroke: Stroke) {
    if (!BOARDS.some((b) => b.id === boardId)) return;
    const s: Stroke = { ...stroke, p: stroke.p.slice(0, 400).map((n) => Math.round(n)) };
    this.applyStroke(boardId, s);
    this.broadcast("board-stroke", { boardId, stroke: s });
  }
  clearBoard(boardId: string) {
    const at = Date.now();
    this.boards[boardId] = { strokes: [], clearedAt: at };
    this.afterBoard(boardId);
    this.broadcast("board-clear", { boardId, at });
  }
  private applyStroke(boardId: string, s: Stroke) {
    const b = this.board(boardId);
    if (b.strokes.some((x) => x.id === s.id)) return;
    this.boards[boardId] = { ...b, strokes: [...b.strokes, s].slice(-MAX_STROKES) };
    this.afterBoard(boardId);
  }
  private afterBoard(boardId: string) {
    save(BOARDS_KEY, this.boards);
    this.drawBoard(boardId);
    this.cb.onBoardChange(boardId);
  }

  // ---------------- mural de links
  addMural(title: string, url: string, color: string, board = "mural") {
    const t = title.trim().slice(0, 60);
    const u = url.trim();
    if (!t || (u && !isSafeUrl(u))) return false;
    const item: MuralItem = {
      id: officeId(), board: MURALS.some((m) => m.id === board) ? board : "mural", title: t, url: u.slice(0, 400),
      color: MURAL_COLORS.includes(color) ? color : MURAL_COLORS[0], by: this.me.name, ts: Date.now(),
    };
    this.applyMuralAdd(item);
    this.broadcast("mural-add", item);
    return true;
  }
  removeMural(id: string) {
    this.applyMuralDel(id);
    this.broadcast("mural-del", { id });
  }
  private applyMuralAdd(item: MuralItem) {
    if (this.mural.deleted.includes(item.id) || this.mural.items.some((i) => i.id === item.id)) return;
    this.mural = { ...this.mural, items: [...this.mural.items, item].sort((a, b) => a.ts - b.ts).slice(-80) };
    this.afterMural();
  }
  private applyMuralDel(id: string) {
    this.mural = { items: this.mural.items.filter((i) => i.id !== id), deleted: [...this.mural.deleted, id].slice(-300) };
    this.afterMural();
  }
  private afterMural() {
    save(MURAL_KEY, this.mural);
    this.drawMural();
    this.emitUi();
  }

  // ---------------- Lojinha: cada um decora a própria mesa
  private decorOf(deskId: string): DeskDecor {
    const d = DESKS.find((k) => k.id === deskId)!;
    return this.decors[deskId] ?? defaultDecor(d);
  }
  deskDecor(deskId: string): DeskDecor | null {
    return DESKS.some((k) => k.id === deskId) ? this.decorOf(deskId) : null;
  }
  myDeskId(): string | null {
    const me = ownerKey(this.me.name);
    return Object.values(this.decors).find((d) => d.owner === me)?.deskId ?? null;
  }
  /** Reserva física no espaço de expansão. Todas as equipes podem usar suas mesas. */
  addExtraDesk():string {
    const used=new Set(extraDeskIds()),avatars=this.avatarStates();
    const slot=EXTRA_SLOTS.find(s=>!used.has(s.id)&&!avatars.some(a=>a.x>=(s.x-.4)*TILE&&a.x<=(s.x+2.4)*TILE&&a.y>=(s.y-.4)*TILE&&a.y<=(s.y+2.4)*TILE));
    if(!slot)return "Não há espaço livre agora (máximo de nove mesas extras).";
    this.applyExtraDesks([slot.id]);this.broadcast("extra-desks",extraDeskIds());
    return "Mesa adicional criada. Selecione-a na lista.";
  }
  private applyExtraDesks(raw:unknown){
    if(!Array.isArray(raw))return;
    let changed=false;
    for(const id of raw.slice(0,9))if(typeof id==="string"&&activateExtraDesk(id)){this.drawDesk(id);changed=true;}
    if(!changed)return;
    // Se a mesa chegou enquanto alguém andava pelo espaço, recupere um ponto livre.
    if(!this.me.sitting&&isBlocked(this.me.x,this.me.y)){
      const p={x:this.me.x,y:this.me.y};let found:Point|undefined;
      for(let radius=8;radius<=96&&!found;radius+=8)for(let i=0;i<16;i++){const a=i*Math.PI/8;const q={x:p.x+radius*Math.cos(a),y:p.y+radius*Math.sin(a)};if(!isBlocked(q.x,q.y,this.allowedTile)){found=q;break;}}
      if(found){Object.assign(this.me,found);this.path=[];this.pendingSeat=null;this.sendPos(true);}
    }
    this.emitUi();
  }
  /** Pega uma mesa livre da própria equipe ou da expansão (solta a anterior). */
  claimDesk(deskId: string): boolean {
    const d = DESKS.find((k) => k.id === deskId);
    if (!d || (d.team !== this.me.team && d.zoneId!=="flex")) return false;
    const cur = this.decors[deskId];
    const me = ownerKey(this.me.name);
    if (cur?.owner && cur.owner !== me) return false;
    const old = this.myDeskId();
    if (old === deskId) return true;
    if (old) this.releaseDesk();
    this.publishDecor({ ...defaultDecor(d), owner: me, ownerName: this.me.name.slice(0, 20) });
    return true;
  }
  /** Reserva uma mesa livre pra outra pessoa (ela passa a ser a dona). */
  assignDesk(deskId: string, rawName: string): string {
    const name = rawName.trim().slice(0, 20);
    const d = DESKS.find((k) => k.id === deskId);
    if (!d || !name) return "Escolha a mesa e o nome.";
    if (this.decors[deskId]?.owner) return "Essa mesa já tem dona.";
    const key = ownerKey(name);
    if (Object.values(this.decors).some((x) => x.owner === key)) return `${name} já tem uma mesa. Libere a dela primeiro.`;
    this.publishDecor({ ...defaultDecor(d), owner: key, ownerName: name });
    return `Mesa reservada pra ${name}.`;
  }
  /** Tira o nome de qualquer mesa (volta ao padrão). */
  releaseDeskOf(deskId: string) {
    const d = DESKS.find((k) => k.id === deskId);
    if (d) this.publishDecor({ ...defaultDecor(d) });
  }
  releaseDesk() {
    const old = this.myDeskId();
    if (old) this.publishDecor({ ...defaultDecor(DESKS.find((k) => k.id === old)!) });
  }
  /** Muda a própria mesa (só a sua). */
  updateMyDesk(patch: Partial<Pick<DeskDecor, "screens" | "laptop" | "chair" | "color" | "items" | "plate">>) {
    const id = this.myDeskId();
    if (!id) return;
    this.publishDecor({ ...this.decorOf(id), ...patch });
  }
  /** Leva a câmera até uma mesa (pra ver a decoração enquanto escolhe). */
  focusDesk(deskId: string) {
    const d = DESKS.find((k) => k.id === deskId);
    if (!d) return;
    this.overview = false;
    this.camFree = { x: (d.x + d.w / 2) * TILE, y: (d.y + 1.4) * TILE };
    this.emitUi();
  }
  private publishDecor(dc: DeskDecor) {
    const clean = cleanDecor({ ...dc, updatedAt: Math.max(Date.now(), (this.decors[dc.deskId]?.updatedAt ?? 0) + 1) });
    if (!clean) return;
    this.applyDecor(clean);
    this.broadcast("decor", clean);
  }
  private applyDecor(dc: DeskDecor) {
    if ((this.decors[dc.deskId]?.updatedAt ?? 0) >= dc.updatedAt) return;
    this.decors[dc.deskId] = dc;
    save(DECOR_KEY, this.decors);
    this.drawDesk(dc.deskId);
    this.emitUi();
  }
  private drawDesk(deskId: string) {
    const d = DESKS.find((k) => k.id === deskId);
    if (d) this.scene.setDeskKit(d, this.decorOf(deskId));
  }

  // ---------------- música da Sala de Lazer
  private publishMusic(m: MusicState) {
    this.applyMusic(m);
    this.broadcast("music", m);
  }
  private get queue(): QueueItem[] {
    return this.music?.queue ?? [];
  }
  /** Coloca uma música: toca já se não tiver nada tocando; senão entra na fila. */
  addMusic(urlOrId: string): "playing" | "queued" | false {
    const id = youtubeId(urlOrId);
    if (!id) return false;
    const now = Date.now();
    const item: QueueItem = { id: officeId(), videoId: id, title: "", by: this.me.name };
    const playingNow = !this.music?.videoId;
    if (playingNow) {
      this.publishMusic({ videoId: id, title: "", startedAt: now, by: this.me.name, updatedAt: now, queue: this.queue });
    } else {
      this.publishMusic({ ...this.music!, updatedAt: now, queue: [...this.queue, item].slice(0, 30) });
    }
    void this.fetchTitle(id);
    return playingNow ? "playing" : "queued";
  }
  private played: string[] = [];
  /** Toca a próxima da fila (ao acabar ou ao pular). Sem fila, escolhe uma parecida sozinho (como o YouTube). */
  nextMusic(endedVideoId?: string | null) {
    const cur = this.music;
    if (!cur?.videoId) return;
    if (endedVideoId && endedVideoId !== cur.videoId) return;
    this.played = [...this.played.filter((v) => v !== cur.videoId), cur.videoId].slice(-25);
    const [next, ...rest] = cur.queue;
    const now = Date.now();
    if (next) {
      this.publishMusic({ videoId: next.videoId, title: next.title, startedAt: now, by: next.by, updatedAt: now, queue: rest });
      return;
    }
    void this.autoNext(cur);
  }
  /** Sem fila: procura músicas do mesmo artista/estilo e toca a primeira que ainda não passou. */
  private async autoNext(cur: MusicState) {
    const clean = (t: string) => t
      .replace(/\(.*?\)|\[.*?\]/g, " ")
      .replace(/\|.*$/, " ")
      .replace(/\b(official|oficial|video|vídeo|clipe|clip|lyrics|letra|ao vivo|live|audio|áudio|hd|4k)\b/gi, " ")
      .replace(/\s+/g, " ").trim();
    const title = clean(cur.title || "");
    const artist = title.includes(" - ") ? title.split(" - ")[0].trim() : "";
    const query = (artist || title).slice(0, 60);
    let pick: { id: string; title: string } | null = null;
    if (query.length >= 2) {
      try {
        const r = await fetch(`${YT_SEARCH_URL}?q=${encodeURIComponent(query)}`);
        if (r.ok) {
          const items = ((await r.json()) as { items?: { id: string; title: string }[] }).items ?? [];
          pick = items.find((i) => !this.played.includes(i.id) && i.id !== cur.videoId) ?? null;
        }
      } catch { /* sem rede: cai na rádio */ }
    }
    const m = this.music;
    if (!m || m.videoId !== cur.videoId) return; // outra pessoa já escolheu a próxima
    const now = Date.now();
    this.publishMusic(
      pick
        ? { videoId: pick.id, title: pick.title.slice(0, 80), startedAt: now, by: "Automático", updatedAt: now, queue: m.queue }
        : { videoId: null, title: "", startedAt: 0, by: this.me.name, updatedAt: now, queue: [] },
    );
  }
  /** O player de quem está na sala informa a duração; assim a música "continua passando" mesmo sem ninguém lá. */
  setMusicDuration(videoId: string, seconds: number) {
    const m = this.music;
    if (!m || m.videoId !== videoId || m.duration || !Number.isFinite(seconds) || seconds < 5 || seconds > 6 * 3600) return;
    this.publishMusic({ ...m, duration: Math.round(seconds), updatedAt: Date.now() });
  }
  removeFromQueue(itemId: string) {
    if (!this.music) return;
    this.publishMusic({ ...this.music, updatedAt: Date.now(), queue: this.queue.filter((q) => q.id !== itemId) });
  }
  /** Pausa/continua a música pra todo mundo; ao continuar, ela segue de onde parou. */
  toggleMusicPause() {
    const m = this.music;
    if (!m?.videoId) return;
    const now = Date.now();
    if (m.paused) {
      const shift = now - (m.pausedAt ?? now);
      this.publishMusic({ ...m, paused: false, pausedAt: undefined, startedAt: m.startedAt + shift, updatedAt: now });
    } else {
      this.publishMusic({ ...m, paused: true, pausedAt: now, updatedAt: now });
    }
  }
  stopMusic() {
    this.publishMusic({ videoId: null, title: "", startedAt: 0, by: this.me.name, updatedAt: Date.now(), queue: [] });
  }
  /** Busca o nome do vídeo (oEmbed do YouTube); se não der, fica sem nome. */
  private async fetchTitle(videoId: string) {
    try {
      const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
      if (!r.ok) return;
      const title = String(((await r.json()) as { title?: string }).title ?? "").slice(0, 80);
      const m = this.music;
      if (!title || !m) return;
      const queue = m.queue.map((q) => (q.videoId === videoId && !q.title ? { ...q, title } : q));
      const changed = (m.videoId === videoId && !m.title) || queue.some((q, i) => q !== m.queue[i]);
      if (changed) this.publishMusic({ ...m, title: m.videoId === videoId && !m.title ? title : m.title, queue, updatedAt: Date.now() });
    } catch { /* sem internet ou bloqueado: segue sem nome */ }
  }
  private applyMusic(m: MusicState) {
    if ((this.music?.updatedAt ?? 0) >= m.updatedAt) return;
    if (m.videoId && !/^[A-Za-z0-9_-]{11}$/.test(m.videoId)) return;
    this.music = m;
    save(MUSIC_KEY, m);
    this.drawLazer();
    this.emitUi();
  }

  // ================================================================ salas de equipe
  // Todos entram em todas as salas, menos na Sala dos Chefes (fechada para todo mundo, em obra).
  readonly npcs = new Npcs();
  private grid = new PowerGrid();
  private powerId: string | null = null;
  private powerCheckAt = 0;
  /** Liga/desliga o apagão conforme o relógio e os consertos. */
  private tickPower() {
    const now = Date.now();
    if (now - this.powerCheckAt < 1000) return;
    this.powerCheckAt = now;
    const cur = this.grid.current(now);
    const out = !!cur;
    this.powerId = cur?.id ?? null;
    if (out === power.out) return;
    power.out = out;
    this.notify({ id: officeId(), kind: "info", fromId: "", title: out ? "⚡ Queda de energia!" : "💡 Energia restaurada!",
      body: out ? "Sem luz, TVs, sala de música, geladeira e banheiro. Vá à Central Cloud (Infra) e responda as perguntas pra consertar." : "Tudo funcionando de novo." });
    this.emitUi();
  }
  /** Concertou a energia (acertou as perguntas): vale pra todo mundo online. */
  fixPower() {
    if (!this.powerId) return;
    this.grid.fix(this.powerId);
    this.broadcast("power-fix", { id: this.powerId });
    this.powerCheckAt = 0; this.tickPower();
  }
  /** Errou o quiz: não pode tentar de novo nessa queda, outra pessoa precisa consertar. */
  failPower() { if (this.powerId) this.grid.fail(this.powerId); }
  canTryCloud() { return !(this.powerId && this.grid.hasFailed(this.powerId)); }
  nearCloud() { return FURNITURE.some(f => f.kind === "cloudConsole" && Math.hypot((f.x + f.w / 2) * TILE - this.me.x, (f.y + f.h) * TILE - this.me.y) < 4.5 * TILE); }
  /** Chama a equipe de limpeza agora, para todos que estão online. */
  callNpcs(ids: string[] = ["tia", "tio1", "tio2", "tio3"]) {
    const at = Date.now() + 1500;
    for (const id of ids) this.npcs.call(id, at);
    this.broadcast("npc-call", { ids, at });
  }
  private markDirty(zone: "banheiro" | "copa") {
    const at = Date.now();
    this.npcs.dirty(zone, at);
    this.broadcast("sujo", { z: zone, at });
  }
  private bathUntil = 0;
  private wasBath = false;
  canEnter(z: Zone): boolean {
    if (z.id === "banheiro") return performance.now() < this.bathUntil || zoneAt(this.me).id === "banheiro";
    return z.id !== "chefes";
  }
  /** Senha do banheiro (digitada no teclado do popup). Devolve true se abriu. */
  tryBathCode(code: string): boolean {
    if (power.out || code !== "2479#") return false;
    this.bathUntil = performance.now() + 30000;
    this.markDirty("banheiro");
    this.closeKnock();
    const z = zoneById("banheiro");
    if (z?.door) this.path = findPath(this.me, z.door.inside, this.allowedTile);
    return true;
  }
  private allowedTile = (tx: number, ty: number) => this.canEnter(zoneOfTile(tx, ty));

  private promptKnock(z: Zone) {
    if (z.id === "chefes") return; // ninguém pede para entrar lá
    if (this.knock?.zoneId === z.id && this.knock.state === "waiting") return;
    this.knock = { zoneId: z.id, zoneName: z.name, teamName: teamName(z.team ?? ""), state: "ask" };
    this.cb.onKnockPrompt(this.knock);
  }
  closeKnock() {
    this.knock = null;
    this.cb.onKnockPrompt(null);
  }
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
    this.knockRequestId = officeId();
    const payload: KnockPayload = { requestId: this.knockRequestId, from: this.myId, fromName: this.me.name, zoneId: z.id };
    this.broadcast("knock", payload);
    this.knock = { ...this.knock, state: "waiting" };
    this.cb.onKnockPrompt(this.knock);
  }
  answerKnock(t: Toast, ok: boolean) {
    if (!t.requestId || !t.zoneId) return;
    const reply: KnockReplyPayload = { requestId: t.requestId, to: t.fromId, zoneId: t.zoneId, ok, byName: this.me.name };
    this.broadcast("knock-reply", reply);
  }

  // ================================================================ tempo real
  private connect() { void this.connectAsync(); }
  private async connectAsync() {
    const channel = await openTransport(this.myId);
    this.tr = channel;
    const on = (event: string, fn: (payload: unknown) => void) =>
      channel.on(event, (payload) => {
        try { fn(payload); } catch (e) { console.warn(e); }
      });

    channel.onPresence((state) => {
      const ids = new Set(Object.keys(state));
      this.presenceIds = [...ids].sort();
      for (const id of ids) {
        if (id === this.myId) continue;
        const meta = cleanMeta(state[id]);
        if (!meta) continue; // versão antiga ou dado inválido
        const o = this.others.get(id) ?? this.newRemote(id, meta);
        Object.assign(o, { uid: meta.uid, name: meta.name, look: meta.look, team: meta.team, status: meta.status, mood: meta.mood, work: meta.work, muted: meta.muted });
        this.others.set(id, o);
        const pending = this.pendingPos.get(id);
        if (pending) { this.applyPos(o, pending); this.pendingPos.delete(id); }
        this.voice.ensure(id);
      }
      for (const id of [...this.others.keys()]) {
        if (!ids.has(id)) {
          this.others.delete(id);
          this.voice.close(id);
          this.lastZoneOf.delete(id);
        }
      }
      this.online = ids.size;
    });

    on("pos", (payload) => {
      const p = payload as PosPayload;
      if (typeof p?.id !== "string" || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
      if (!["down", "up", "left", "right"].includes(p.d)) p.d = "down";
      const o = this.others.get(p.id);
      if (o) this.applyPos(o, p);
      else this.pendingPos.set(p.id, p);
    });

    on("garden-gesture", payload => {
      const { id, action } = payload as {id:string;action:GardenAction};
      const avatar = this.others.get(id);
      if (avatar && ["plantar","regar","colher"].includes(action)) avatar.gardening = {action,started:performance.now()};
    });
    on("garden-sync", payload => { mergeGarden(payload); });
    on("extra-desks", payload => this.applyExtraDesks(payload));
    on("hello", (payload) => {
      this.broadcast("extra-desks",extraDeskIds());
      this.broadcast("garden-sync",gardenState());
      const from = (payload as { id?: string })?.id ?? "";
      this.sendPos(true);
      // o ranking é mesclado por máximo: todo mundo manda o seu, ninguém perde partida
      this.sharePongRank();
      this.shareBoardRank();
      // só uma pessoa (a de menor id, fora quem chegou) manda o estado compartilhado
      const leader = this.presenceIds.find((id) => id !== from);
      if (leader !== this.myId) return;
      if (this.daily.updatedAt > 0) this.broadcast("daily", this.daily);
      if (this.onb.updatedAt > 0) this.broadcast("onb-meet", this.onb);
      if (this.lights.updatedAt > 0) this.broadcast("luzes", this.lights);
      if (this.music) this.broadcast("music", this.music);
      for (const tv of Object.values(this.tvs)) this.broadcast("tv", tv);
      for (const [boardId, b] of Object.entries(this.boards)) this.broadcast("board-sync", { boardId, ...b });
      if (this.mural.items.length || this.mural.deleted.length) this.broadcast("mural-sync", this.mural);
      if (this.layout.ts) this.broadcast("layout-set", this.layout);
      const decs = Object.values(this.decors);
      if (decs.length) this.broadcast("decor-sync", decs);
    });

    on("decor", (payload) => {
      const dc = cleanDecor(payload);
      if (dc) this.applyDecor(dc);
    });
    on("decor-sync", (payload) => {
      if (!Array.isArray(payload)) return;
      for (const x of payload.slice(0, DESKS.length)) {
        const dc = cleanDecor(x);
        if (dc) this.applyDecor(dc);
      }
    });

    on("piano", (payload) => {
      const n = (payload as { n?: number })?.n;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 36 || n > 96) return;
      if (zoneAt(this.me).id !== "musica") return; // só quem está na Sala de Música ouve
      const now = performance.now();
      if (now - this.lastPianoIn < 40) return;
      this.lastPianoIn = now;
      playPianoNote(n, this.session.audioCtx);
    });

    on("power-fix", (payload) => {
      const d = payload as { id?: unknown };
      if (typeof d.id === "string" && /^\d+-\d$/.test(d.id)) { this.grid.fix(d.id); this.powerCheckAt = 0; this.tickPower(); }
    });
    on("npc-call", (payload) => {
      const d = payload as { ids?: unknown; at?: unknown };
      if (!Array.isArray(d.ids) || typeof d.at !== "number" || Math.abs(d.at - Date.now()) > 60000) return;
      for (const id of d.ids.slice(0, 4)) if (["tia", "tio1", "tio2", "tio3"].includes(id as string)) this.npcs.call(id as string, d.at);
    });
    on("sujo", (payload) => {
      const d = payload as { z?: unknown; at?: unknown };
      if ((d.z === "banheiro" || d.z === "copa") && typeof d.at === "number" && Math.abs(d.at - Date.now()) < 60000) this.npcs.dirty(d.z, d.at);
    });
    on("luzes", (payload) => {
      const l = payload as RoomLights;
      if (!validLights(l) || l.updatedAt <= this.lights.updatedAt) return;
      this.lights = { mode: l.mode, color: l.color.toLowerCase(), updatedAt: l.updatedAt, by: l.by ? String(l.by).slice(0, 40) : undefined };
      save(LIGHTS_KEY, this.lights);
      this.scene.setLights(this.lights);
      this.emitUi();
    });

    on("onb-meet", (payload) => {
      const d = payload as DailyConfig;
      if (typeof d?.title !== "string" || typeof d.updatedAt !== "number") return;
      if (d.url && !isSafeUrl(d.url)) return;
      if (d.updatedAt <= this.onb.updatedAt) return;
      this.onb = {
        title: d.title.slice(0, 60), time: String(d.time ?? "").slice(0, 40), url: (d.url ?? "").slice(0, 300),
        updatedAt: d.updatedAt, updatedBy: d.updatedBy ? String(d.updatedBy).slice(0, 40) : undefined,
      };
      save(ONB_KEY, this.onb);
      this.emitUi();
    });

    on("daily", (payload) => {
      const d = payload as DailyConfig;
      if (typeof d?.title !== "string" || typeof d.updatedAt !== "number") return;
      if (d.url && !isSafeUrl(d.url)) return;
      if (d.updatedAt <= this.daily.updatedAt) return;
      this.daily = {
        title: d.title.slice(0, 60), time: String(d.time ?? "").slice(0, 40), url: (d.url ?? "").slice(0, 300),
        updatedAt: d.updatedAt, updatedBy: d.updatedBy ? String(d.updatedBy).slice(0, 40) : undefined,
      };
      save(DAILY_KEY, this.daily);
      this.drawDaily();
      this.emitUi();
    });

    on("tv", (payload) => {
      const tv = payload as TvState;
      if (!SCREENS.some((s) => s.id === tv?.zoneId && s.kind === "team")) return;
      if (typeof tv.img !== "string" || !tv.img.startsWith("data:image/jpeg;base64,") || tv.img.length > 200_000) return;
      this.applyTv({ zoneId: tv.zoneId, img: tv.img, updatedAt: Number(tv.updatedAt) || 0, by: String(tv.by ?? "").slice(0, 20) });
    });

    on("board-stroke", (payload) => {
      const { boardId, stroke } = payload as { boardId: string; stroke: Stroke };
      if (!BOARDS.some((b) => b.id === boardId) || !validStroke(stroke)) return;
      this.applyStroke(boardId, stroke);
    });
    on("board-clear", (payload) => {
      const { boardId, at } = payload as { boardId: string; at: number };
      if (!BOARDS.some((b) => b.id === boardId) || at <= this.board(boardId).clearedAt) return;
      this.boards[boardId] = { strokes: [], clearedAt: at };
      this.afterBoard(boardId);
    });
    on("board-sync", (payload) => {
      const { boardId, strokes, clearedAt } = payload as { boardId: string } & BoardState;
      if (!BOARDS.some((b) => b.id === boardId) || !Array.isArray(strokes)) return;
      const mine = this.board(boardId);
      if (clearedAt < mine.clearedAt) return;
      const known = new Set(mine.strokes.map((s) => s.id));
      const merged = clearedAt > mine.clearedAt ? [] : [...mine.strokes];
      for (const s of strokes) if (validStroke(s) && !known.has(s.id)) merged.push(s);
      this.boards[boardId] = { strokes: merged.slice(-MAX_STROKES), clearedAt: Math.max(clearedAt, mine.clearedAt) };
      this.afterBoard(boardId);
    });

    on("layout-set", (payload) => {
      const l = payload as LayoutState;
      if (typeof l?.ts !== "number" || l.ts <= this.layout.ts || !l.moves || !Array.isArray(l.removed)) return;
      this.layout = { ts: l.ts, moves: l.moves, removed: l.removed.filter((k) => typeof k === "string") };
      this.applyLayoutNow();
    });
    on("mural-add", (payload) => {
      if (validMural(payload)) this.applyMuralAdd(payload);
    });
    on("mural-del", (payload) => {
      const id = (payload as { id?: string })?.id;
      if (typeof id === "string") this.applyMuralDel(id);
    });
    on("mural-sync", (payload) => {
      const m = payload as MuralState;
      if (!Array.isArray(m?.items)) return;
      for (const id of Array.isArray(m.deleted) ? m.deleted : []) {
        if (typeof id === "string" && !this.mural.deleted.includes(id)) this.applyMuralDel(id);
      }
      for (const it of m.items) if (validMural(it)) this.applyMuralAdd(it);
    });

    on("music", (payload) => {
      const m = payload as MusicState;
      if (typeof m?.updatedAt !== "number") return;
      const queue = (Array.isArray(m.queue) ? m.queue : [])
        .filter((q) => q && typeof q.id === "string" && /^[A-Za-z0-9_-]{11}$/.test(q.videoId))
        .slice(0, 30)
        .map((q) => ({ id: q.id, videoId: q.videoId, title: String(q.title ?? "").slice(0, 80), by: String(q.by ?? "").slice(0, 20) }));
      this.applyMusic({
        videoId: m.videoId ?? null, title: String(m.title ?? "").slice(0, 80), startedAt: Number(m.startedAt) || 0,
        by: String(m.by ?? "").slice(0, 20), updatedAt: m.updatedAt, queue,
        duration: Number(m.duration) > 0 ? Number(m.duration) : undefined,
        paused: m.paused === true ? true : undefined, pausedAt: m.paused === true && Number(m.pausedAt) > 0 ? Number(m.pausedAt) : undefined,
      });
    });

    on("wsaudio", (payload) => {
      const k = payload as { from?: string; to?: unknown; c?: string };
      if (typeof k.from === "string" && typeof k.c === "string" && Array.isArray(k.to) && k.to.includes(this.myId)) this.voice.receiveFallback(k.from, k.c);
    });
    on("signal", (payload) => {
      const { from, to, data } = payload as { from: string; to: string; data: SignalData };
      if (to === this.myId) void this.voice.handleSignal(from, data);
    });

    const remoteOrder = (payload: unknown, legacy = false) => {
      const data = payload as { id?: unknown; item?: unknown } | null;
      const o = typeof data?.id === "string" ? this.others.get(data.id) : undefined;
      const item = cafeItem(legacy ? "espresso" : data?.item);
      const started = performance.now();
      if (!item || !o?.hasPos || zoneAt(o).id !== "copa" || (o.order && started - o.order.started < CAFE_DURATION)) return;
      o.order = { item, started };
      const volume = audibility(this.me, o);
      if (zoneAt(this.me).id === "copa") this.cafeEffect(item, volume * .72);
    };
    on("coffee", payload => remoteOrder(payload, true));
    on("cafe", remoteOrder);

    on("hug-invite", raw => {
      const invite = raw as HugInvite | null;
      if (!invite || invite.to !== this.myId || typeof invite.id !== "string" || invite.id.length > 64) return;
      const from = this.others.get(invite.from);
      if (!from?.hasPos || !this.closeEnoughToHug(this.me, from)) return;
      const now = performance.now();
      for (const [key, offer] of this.hugOffers) {
        if (offer.expires < now) this.hugOffers.delete(key);
        else if (offer.from === invite.from && offer.to === this.myId) return;
      }
      this.hugOffers.set(invite.id, { ...invite, expires: now + HUG_OFFER_TTL });
      this.notify({ id: invite.id, kind: "hug", fromId: invite.from, title: `${from.name} quer te dar um abraço` });
    });
    on("hug-accept", raw => {
      const reply = raw as HugInvite | null;
      if (!reply || reply.from !== this.myId) return;
      const invite = this.hugOffers.get(reply.id);
      const other = this.others.get(reply.to);
      if (!invite || invite.to !== reply.to || invite.from !== this.myId || invite.expires < performance.now()) return;
      this.hugOffers.delete(invite.id);
      if (!other?.hasPos || this.consuming() || this.playing || this.cafeOpen || !this.closeEnoughToHug(this.me, other)) return;
      this.poseHug(this.me, other);
      this.poseHug(other, this.me);
    });

    on("pong-invite", (payload) => {
      const k = payload as { id?: string; from?: string; fromName?: string; to?: string };
      if (k.to !== this.myId || !k.id || !k.from || !this.others.has(k.from)) return;
      this.pongInvites.set(k.id, k.from);
      this.notify({ id: k.id, kind: "pong", fromId: k.from, requestId: k.id,
        title: `${String(k.fromName ?? "Alguém").slice(0, 20)} te chamou pra jogar ping pong 🏓` });
    });
    on("pong-reply", (payload) => {
      const k = payload as { id?: string; from?: string; to?: string; ok?: boolean };
      const g = this.pongGame;
      if (!g || k.to !== this.myId || k.id !== g.id || k.from !== g.opponentId) return;
      this.pongGame = { ...g, status: k.ok ? "playing" : "declined" };
      this.emitUi();
    });
    on("pong-data", (payload) => {
      const k = payload as { id?: string; from?: string; to?: string; data?: unknown };
      const g = this.pongGame;
      if (!g || k.to !== this.myId || k.id !== g.id || k.from !== g.opponentId) return;
      for (const fn of this.pongListeners) fn(k.data);
    });
    on("pong-leave", (payload) => {
      const k = payload as { id?: string; from?: string; to?: string };
      const g = this.pongGame;
      if (!g || k.to !== this.myId || k.id !== g.id) return;
      this.pongGame = { ...g, status: "left" };
      this.emitUi();
    });
    on("pong-result", (payload) => {
      const k = payload as { id?: string; winner?: string; loser?: string };
      if (typeof k.id !== "string" || typeof k.winner !== "string" || typeof k.loser !== "string") return;
      this.applyPongResult(k.id.slice(0, 40), k.winner.slice(0, 20), k.loser.slice(0, 20));
    });
    on("pong-sync", (payload) => {
      const k = payload as { rank?: PongRank; applied?: string[] };
      if (!k.rank || typeof k.rank !== "object") return;
      let changed = false;
      for (const [key, r] of Object.entries(k.rank)) {
        if (!r || typeof r.name !== "string") continue;
        const mine = this.pongRank[key];
        const wins = Math.max(mine?.wins ?? 0, Number(r.wins) || 0), losses = Math.max(mine?.losses ?? 0, Number(r.losses) || 0);
        if (!mine || mine.wins !== wins || mine.losses !== losses) {
          this.pongRank = { ...this.pongRank, [key.slice(0, 30)]: { name: r.name.slice(0, 20), wins, losses } };
          changed = true;
        }
      }
      if (Array.isArray(k.applied)) this.pongApplied = [...new Set([...this.pongApplied, ...k.applied.filter((x) => typeof x === "string").map((x) => x.slice(0, 40))])].slice(-300);
      if (changed) this.savePong();
    });


    on("bg-invite", (payload) => {
      const k = payload as { id?: string; kind?: BoardKind; from?: string; fromName?: string; to?: string };
      if (k.to !== this.myId || !k.id || !k.from || !this.others.has(k.from) || (k.kind !== "chess" && k.kind !== "ttt" && k.kind !== "pool")) return;
      this.boardInvites.set(k.id, { from: k.from, kind: k.kind });
      this.notify({ id: k.id, kind: "board", fromId: k.from, requestId: k.id,
        title: `${String(k.fromName ?? "Alguém").slice(0, 20)} te chamou pra jogar ${k.kind === "chess" ? "xadrez ♟️" : k.kind === "pool" ? "sinuca 🎱" : "jogo da velha ⭕"}` });
    });
    on("bg-reply", (payload) => {
      const k = payload as { id?: string; from?: string; to?: string; ok?: boolean };
      const g = this.boardGame;
      if (!g || k.to !== this.myId || k.id !== g.id || k.from !== g.opponentId) return;
      this.boardGame = { ...g, status: k.ok ? "playing" : "declined" };
      this.emitUi();
    });
    on("bg-data", (payload) => {
      const k = payload as { id?: string; from?: string; to?: string; data?: unknown };
      const g = this.boardGame;
      if (!g || k.to !== this.myId || k.id !== g.id || k.from !== g.opponentId) return;
      for (const fn of this.boardListeners) fn(k.data);
    });
    on("bg-leave", (payload) => {
      const k = payload as { id?: string; from?: string; to?: string };
      const g = this.boardGame;
      if (!g || k.to !== this.myId || k.id !== g.id) return;
      this.boardGame = { ...g, status: "left" };
      this.emitUi();
    });
    on("bg-result", (payload) => {
      const k = payload as { kind?: BoardKind; id?: string; winner?: string; loser?: string };
      if (typeof k.id !== "string" || typeof k.winner !== "string" || typeof k.loser !== "string" || !k.kind) return;
      this.applyBoardResult(k.kind, k.id.slice(0, 40), k.winner.slice(0, 20), k.loser.slice(0, 20));
    });
    on("bg-sync", (payload) => {
      const k = payload as { rank?: Record<string, PongRank>; applied?: string[] };
      if (!k.rank || typeof k.rank !== "object") return;
      let changed = false;
      for (const kind of ["chess", "ttt", "pool"] as BoardKind[]) {
        const theirs = k.rank[kind];
        if (!theirs || typeof theirs !== "object") continue;
        for (const [key, r] of Object.entries(theirs)) {
          if (!r || typeof r.name !== "string") continue;
          const mine = this.boardRank[kind][key];
          const wins = Math.max(mine?.wins ?? 0, Number(r.wins) || 0), losses = Math.max(mine?.losses ?? 0, Number(r.losses) || 0);
          if (!mine || mine.wins !== wins || mine.losses !== losses) {
            this.boardRank = { ...this.boardRank, [kind]: { ...this.boardRank[kind], [key.slice(0, 30)]: { name: r.name.slice(0, 20), wins, losses } } };
            changed = true;
          }
        }
      }
      if (Array.isArray(k.applied)) this.boardApplied = [...new Set([...this.boardApplied, ...k.applied.filter((x) => typeof x === "string").map((x) => x.slice(0, 50))])].slice(-300);
      if (changed) this.saveBoards();
    });

    on("poke", (payload) => {
      const k = payload as PokePayload;
      const from = this.others.get(k.from);
      if (k.to !== this.myId || !from) return;
      this.notify({ id: officeId(), kind: "poke", fromId: k.from, title: `${from.name} quer falar com você 👉`, body: this.me.status === "disponivel" ? undefined : "Você está " + (this.me.status === "focado" ? "focado" : "ausente") + " e não escuta ninguém. Quer ficar disponível?" });
      try { navigator.vibrate?.([200, 100, 200]); } catch { /* sem vibração */ }
    });

    on("dance", payload => {
      const d = payload as { from: string; active: boolean };
      const from = this.others.get(d?.from);
      if (!from) return;
      from.danceUntil = d.active === true ? performance.now() + DANCE_MS : 0;
      from.waveUntil = 0;
    });

    on("wave", (payload) => {
      const w = payload as WavePayload;
      const from = this.others.get(w.from);
      if (from) { from.danceUntil = 0; from.waveUntil = performance.now() + WAVE_MS; }
      if (w.to === this.myId && from) {
        this.notify({ id: officeId(), kind: "wave", fromId: w.from, title: `${from.name} acenou pra você 👋` });
      }
    });

    on("knock", (payload) => {
      const k = payload as KnockPayload;
      const z = zoneById(k?.zoneId);
      if (!z?.team || k.from === this.myId) return;
      const inside = zoneAt(this.me).id === z.id;
      if (!inside && this.me.team !== z.team) return;
      this.notify({
        id: k.requestId, kind: "knock", fromId: k.from, requestId: k.requestId, zoneId: z.id,
        title: `🚪 ${String(k.fromName).slice(0, 20)} quer entrar em ${z.name}`,
      });
    });

    on("knock-reply", (payload) => {
      const r = payload as KnockReplyPayload;
      if (r?.to !== this.myId || r.requestId !== this.knockRequestId) return;
      const z = zoneById(r.zoneId);
      if (!z) return;
      const by = String(r.byName).slice(0, 20);
      if (r.ok) {
        this.knockRequestId = "";
        this.grants.set(z.id, Date.now() + ACCESS_TTL_MS);
        this.closeKnock();
        this.cb.onToast({ id: officeId(), kind: "info", fromId: "", title: `✅ ${by} liberou ${z.name}` });
        if (z.door) this.walkTo(z.door.inside, false);
      } else if (this.knock) {
        this.knock = { ...this.knock, state: "ask" };
        this.cb.onKnockPrompt(this.knock);
        this.cb.onToast({ id: officeId(), kind: "info", fromId: "", title: `${by} pediu pra esperar um pouco` });
      }
    });

    on("chat", (payload) => {
      const m = payload as ChatPayload;
      if (m.scope === "group" ? !m.to.includes(this.myUid) : m.scope !== "all" && !m.to.includes(this.myId)) return;
      if (m.scope === "group" && m.gid && m.members) this.learnGroup({ id: m.gid, name: m.gname ?? "Grupo", members: m.members, by: m.fromName, owner: m.gown ?? "", names: m.gnames ?? {} }, false);
      this.addChat({ ...m, mine: false });
      const from = this.others.get(m.fromId);
      if (from && (m.scope === "all" || m.scope === "nearby") && m.text) from.bubble = { text: m.text, until: performance.now() + BUBBLE_MS };
      if (m.scope === "dm" || m.scope === "group") {
        const title = m.scope === "group" ? `${m.fromName} em “${m.gname}”` : `Mensagem de ${m.fromName}`;
        this.notify({ id: m.id, kind: "dm", fromId: m.fromId, title, body: m.text || "📷 imagem" });
      }
    });
    on("group-update", (payload) => this.learnGroup(payload as ChatGroup, true));
    on("group-delete", (payload) => {
      const d = payload as { id?: string; owner?: string; by?: string; name?: string };
      const g = d?.id ? this.groups.get(d.id) : undefined;
      if (!g || g.owner !== d.owner) return;
      this.dropGroup(g.id);
      this.notify({ id: officeId(), kind: "dm", fromId: "", title: `${d.by ?? "Alguém"} apagou o grupo “${g.name}”` });
    });
    on("group-leave", (payload) => {
      const d = payload as { id?: string; uid?: string; name?: string };
      if (d?.id && d.uid) this.applyLeave(d.id, d.uid, String(d.name ?? "Alguém").slice(0, 20));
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
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !["up","down","left","right"].includes(p.d)) return;
    const seat = p.s===1 ? seatAt(p, 3) : null;
    if (p.s===1 ? !seat : isBlocked(p.x,p.y)) return;
    if (!o.hasPos) {
      o.x = p.x;
      o.y = p.y;
      o.hasPos = true;
    }
    o.tx = p.x;
    o.ty = p.y;
    o.dir = p.d;
    o.sitting = p.s === 1;
    o.ride = !o.sitting && (p.ride==="skate" || p.ride==="patins") ? p.ride : undefined;
    o.running = p.r === 1 && !o.sitting;
    if (typeof p.h === "string" && !o.sitting) {
      o.hugUntil = performance.now() + HUG_DURATION;
      o.hugWith = p.h;
    } else if (o.hugWith) {
      o.hugUntil = undefined;
      o.hugWith = undefined;
    }
    if (o.sitting) { o.x = p.x; o.y = p.y; }
  }

  private newRemote(id: string, meta: PresenceMeta): RemoteAvatar {
    return {
      id, uid: meta.uid, name: meta.name, look: meta.look, team: meta.team, status: meta.status, mood: meta.mood, work: meta.work, muted: meta.muted,
      x: 0, y: 0, tx: 0, ty: 0, hasPos: false, speaking: false, dir: "down", moving: false,
      bubble: null, waveUntil: 0, sitting: false,
    };
  }

  private trackPresence() {
    const meta: PresenceMeta = {
      uid: this.myUid, name: this.me.name, look: this.me.look, team: this.me.team, status: this.me.status, mood: this.me.mood, work: this.me.work, muted: this.me.muted,
    };
    return this.tr?.track(meta);
  }

  // ---------------- editor de layout (mesas, murais, data center)
  private layout: LayoutState = loadLayout();
  private editOn = false;
  private editSel: string | null = null;
  private editMsg = "";
  setEdit(on: boolean) { this.editOn = on; this.editSel = null; this.editMsg = on ? "Toque numa mesa, mural ou no data center pra selecionar; depois toque no chão pra mover." : ""; this.emitUi(); }
  private commitLayout(next: LayoutState, announce = true) {
    this.layout = { ...next, ts: Date.now() };
    this.applyLayoutNow();
    if (announce) this.broadcast("layout-set", this.layout);
  }
  private applyLayoutNow() {
    applyLayout(this.layout);
    saveLayout(this.layout);
    this.scene.syncLayout();
    if (isBlocked(this.me.x, this.me.y)) {
      for (let r = 1; r < 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const p = { x: this.me.x + dx * TILE, y: this.me.y + dy * TILE };
        if (!isBlocked(p.x, p.y)) { this.me.x = p.x; this.me.y = p.y; this.path = []; this.emitUi(); return; }
      }
    }
    this.emitUi();
  }
  private moveItem(key: string, nx: number, ny: number) {
    const it = layoutItem(key); if (!it) return;
    const f = it.parts[0], cur = this.layout.moves[key] ?? { dx: 0, dy: 0 };
    const dx = cur.dx + (nx - Math.round(f.x)), dy = cur.dy + (ny - Math.round(f.y));
    if (dx === cur.dx && dy === cur.dy) return;
    if (!layoutFits(it, dx, dy)) { this.editMsg = "Aí não cabe (parede, móvel ou fora da sala)."; this.emitUi(); return; }
    this.editMsg = "";
    this.commitLayout({ ...this.layout, moves: { ...this.layout.moves, [key]: { dx, dy } } });
  }
  editNudge(ddx: number, ddy: number) {
    if (!this.editSel) return;
    const f = layoutItem(this.editSel)?.parts[0]; if (!f) return;
    this.moveItem(this.editSel, Math.round(f.x) + ddx, Math.round(f.y) + ddy);
  }
  editRemove() {
    const it = this.editSel ? layoutItem(this.editSel) : null;
    if (!it?.removable) return;
    this.editSel = null;
    this.commitLayout({ ...this.layout, removed: [...this.layout.removed, it.key] });
  }
  editRestore(key: string) { this.commitLayout({ ...this.layout, removed: this.layout.removed.filter(k => k !== key) }); }
  editReset() { this.editSel = null; this.commitLayout(emptyLayout()); }
  private editTap(sx: number, sy: number, pick: { kind: string; x?: number; y?: number; id?: string; seat?: Seat }) {
    let p: Point | null = null;
    if (pick.kind === "mural" && pick.id) { this.editSel = "mural:" + pick.id; this.editMsg = ""; this.emitUi(); return; }
    if (pick.kind === "seat" && pick.seat) p = { x: pick.seat.cx, y: pick.seat.cy };
    else if (pick.kind === "floor" && pick.x !== undefined && pick.y !== undefined) p = { x: pick.x, y: pick.y };
    if (!p) return;
    const key = this.scene.pickItems(sx, sy, LAYOUT_ITEMS.filter(i => this.layout.removed.indexOf(i.key) < 0)
      .map(i => ({ key: i.key, parts: i.parts, h: i.kind === "server" ? 100 : 46 })));
    const found = key ? layoutItem(key) : undefined;
    if (found) { this.editSel = found.key; this.editMsg = ""; this.emitUi(); return; }
    if (!this.editSel) { this.editMsg = "Toque numa mesa, mural ou no data center primeiro."; this.emitUi(); return; }
    const f = layoutItem(this.editSel)!.parts[0];
    this.moveItem(this.editSel, Math.round(p.x / TILE - f.w / 2), Math.floor(p.y / TILE));
  }

  private broadcast(event: string, payload: object) {
    if (!this.tr || !this.subscribed) return;
    this.tr.send(event, payload);
  }

  private sendPos(force: boolean) {
    const now = performance.now();
    const hugging = (this.me.hugUntil ?? 0) > now;
    const key = `${Math.round(this.me.x)},${Math.round(this.me.y)},${this.me.dir},${this.me.sitting},${!!this.me.running},${this.me.moving},${this.me.ride??""},${hugging}`;
    if (!force && (key === this.lastPosKey || now - this.lastSent < SEND_EVERY_MS)) return;
    if (!this.subscribed) return;
    if (key !== this.lastPosKey && !this.me.moving) save(POS_KEY, { x: this.me.x, y: this.me.y });
    this.lastSent = now;
    this.lastPosKey = key;
    const payload: PosPayload = { id: this.myId, x: Math.round(this.me.x), y: Math.round(this.me.y), d: this.me.dir };
    if (this.me.sitting) payload.s = 1;
    if (this.me.ride) payload.ride=this.me.ride;
    if (this.me.running) payload.r = 1;
    if (hugging) payload.h = this.me.hugWith;
    this.broadcast("pos", payload);
  }

  private addChat(m: ChatMessage) {
    this.chat = [...this.chat, m].slice(-100);
    // imagens ficam só na memória (não cabem no armazenamento do navegador)
    save(CHAT_KEY, this.chat.map((x) => (x.img ? { ...x, img: undefined, text: x.text || "📷 imagem" } : x)));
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

  /** "Fulano entrou na sala" para quem já está dentro. */
  private checkEntries() {
    const mine = zoneAt(this.me);
    for (const [id, o] of this.others) {
      if (!o.hasPos) continue;
      const z = zoneAt({ x: o.tx, y: o.ty }).id;
      const prev = this.lastZoneOf.get(id);
      this.lastZoneOf.set(id, z);
      if (prev === undefined || prev === z || z !== mine.id || mine.id === "corredor") continue;
      const last = this.lastEnterToast.get(id) ?? 0;
      if (Date.now() - last < 20_000) continue;
      this.lastEnterToast.set(id, Date.now());
      this.cb.onToast({ id: officeId(), kind: "enter", fromId: id, title: `👋 ${o.name} entrou em ${mine.name}` });
    }
  }

  // ================================================================ posição salva
  /** Ao entrar, cada pessoa aparece dentro da sala da própria equipe (se tiver uma aberta). */
  private teamSpawn(): Point | null {
    const z = ZONES.find(k => k.team === this.me.team && this.canEnter(k));
    if (!z || !z.door) return null;
    for (let i = 0; i < 80; i++) {
      const q = { x: (z.x0 + 0.5 + Math.random() * (z.x1 - z.x0)) * TILE, y: (z.y0 + 0.5 + Math.random() * (z.y1 - z.y0)) * TILE };
      if (zoneAt(q).id === z.id && !isBlocked(q.x, q.y) && clearSegment(z.door.inside, q)) return q;
    }
    return { ...z.door.inside };
  }
  private savedPosition(): Point {
    const t = this.teamSpawn();
    if (t) return t;
    const p = load<Point | null>(POS_KEY, null);
    if (p && Number.isFinite(p.x) && !isBlocked(p.x, p.y) && this.canEnter(zoneAt(p))) return p;
    for (let i = 0; i < 30; i++) {
      const q = { x: SPAWN.x + (Math.random() - 0.5) * 16 * TILE, y: SPAWN.y + (Math.random() - 0.5) * 2 * TILE };
      if (!isBlocked(q.x, q.y)) return q;
    }
    return { ...SPAWN };
  }

  // ================================================================ entrada
  private cafeOpen = false;
  private cafeFridge = false;
  private cafeSound = load("movtec-cafe-sound", true);
  private cafeAudio: AudioContext | null = null;
  private stopCafeSound?: () => void;
  private playing = false;
  private wardrobeOpen = false;
  private runMode = false;

  private nearFurniture(kind: Furn["kind"]) {
    return FURNITURE.find(f => {
      if (f.kind !== kind || !this.canEnter(zoneOfTile(Math.floor(f.x), Math.floor(f.y)))) return false;
      const dx = Math.max(0, f.x * TILE - this.me.x, this.me.x - (f.x + f.w) * TILE);
      const dy = Math.max(0, f.y * TILE - this.me.y, this.me.y - (f.y + f.h) * TILE);
      return Math.hypot(dx, dy) <= 24;
    });
  }

  private pointOnFurniture(p: Point, kind: Furn["kind"]) {
    return FURNITURE.some(f => f.kind === kind && p.x >= f.x * TILE && p.x < (f.x + f.w) * TILE
      && p.y >= f.y * TILE - (kind === "counter" ? 28 : 12) && p.y < (f.y + f.h) * TILE);
  }

  private nearGameTable() {
    return FURNITURE.find(f => {
      if ((f.kind !== "gameTable" && f.kind !== "pool") || !this.canEnter(zoneOfTile(Math.floor(f.x), Math.floor(f.y)))) return false;
      const dx = Math.max(0, f.x * TILE - this.me.x, this.me.x - (f.x + f.w) * TILE);
      const dy = Math.max(0, f.y * TILE - this.me.y, this.me.y - (f.y + f.h) * TILE);
      return Math.hypot(dx, dy) <= 26;
    })?.game;
  }

  private interaction(): OfficeInteraction | undefined {
    if (this.me.sitting) return "stand";
    const board = this.nearGameTable();
    if (board) return board;
    if (this.nearFurniture("counter")) return "coffee";
    if (this.nearFurniture("fridge")) return "fridge";
    if (this.nearFurniture("pingpong")) return "pong";
    const seat = seatAt(this.me, 30);
    if (seat && this.canEnter(zoneAt(seat))) return "sit";
  }

  private standUp() {
    if (!this.me.sitting) return;
    this.me.sitting = false;
    const s=seatAt(this.me,10);
    const exit=this.seatExit;
    const safe=exit && !isBlocked(exit.x,exit.y,this.allowedTile) && (!s || clearSegment(exit,s,this.allowedTile,s.furniture)) ? exit : s && seatApproaches(s,this.me,this.allowedTile)[0];
    if (!safe) { this.me.sitting=true; return; }
    Object.assign(this.me,safe);
    this.seatExit = null;
    this.sendPos(true);
  }

  interact() {
    if (this.cafeOpen || this.consuming() || (this.me.hugUntil ?? 0) > performance.now()) return;
    const action = this.interaction();
    if (!action) return;
    this.path = [];
    this.pendingSeat = null;
    if (action === "stand") this.standUp();
    if (action === "sit") {
      const seat = seatAt(this.me, 30);
      if (seat) this.walkTo(seat, false, seat);
    }
    if ((action === "coffee" || action === "fridge") && power.out) {
      this.notify({ id: officeId(), kind: "info", fromId: "", title: action === "fridge" ? "🧊 A geladeira não abre" : "☕ A cafeteira está desligada", body: "Sem energia. Conserte na Central Cloud (Infra)." });
      return;
    }
    if (action === "coffee" || action === "fridge") {
      this.cafeFridge = action === "fridge";
      this.cafeOpen = true;
      this.keys.clear();
    }
    if ((action === "pong" || action === "chess" || action === "ttt" || action === "pool") && this.playing) return;
    if (action === "pong") {
      this.playing = true;
      this.keys.clear();
    }
    if (action === "chess" || action === "ttt" || action === "pool") {
      this.boardOpen = action;
      this.playing = true;
      this.keys.clear();
    }
    this.emitUi();
  }

  private consuming(time = performance.now()) {
    return !!this.me.order && time - this.me.order.started < CAFE_DURATION;
  }

  setCafeSound(enabled: boolean) {
    this.cafeSound = enabled;
    save("movtec-cafe-sound", enabled);
    if (!enabled) this.stopCafeSound?.();
    this.emitUi();
  }

  private cafeEffect(item: CafeItem, volume: number, local = false) {
    if (!this.cafeSound || !volume) return;
    try {
      const ctx = this.session.audioCtx ?? this.cafeAudio ?? (local ? (this.cafeAudio = new AudioContext()) : null);
      if (!ctx) return;
      const play = () => {
        if (!this.cafeSound || ctx.state !== "running") return;
        this.stopCafeSound?.();
        this.stopCafeSound = playCafeSound(ctx, item.sound, volume);
      };
      if (ctx.state === "suspended" && local) void ctx.resume().then(play).catch(() => {});
      else play();
    } catch { /* jogo segue quando o navegador bloqueia áudio */ }
  }

  closeCafe() {
    this.cafeOpen = false;
    this.keys.clear();
    this.emitUi();
  }

  orderCafe(item: CafeItem) {
    if (!this.cafeOpen || !this.nearFurniture(this.cafeFridge ? "fridge" : "counter")) return;
    this.me.dir = "down";
    this.me.order = { item, started: performance.now() };
    this.cafeEffect(item, 1, true);
    this.broadcast("cafe", { id: this.myId, item: item.id });
    this.markDirty("copa");
    this.closeCafe();
  }

  setRide(ride:Avatar["ride"]){
    if(ride && (this.consuming() || (this.me.hugUntil??0)>performance.now()))return;
    this.standUp();
    if(this.me.sitting)return;
    this.me.ride=ride;
    this.runMode=false;
    this.sendPos(true);
    this.emitUi();
  }

  toggleRun() {
    this.me.ride=undefined;
    this.runMode = !this.runMode;
    this.emitUi();
  }

  closePong() {
    this.pongLeave();
    this.playing = false;
    this.keys.clear();
    this.emitUi();
  }

  setWardrobeOpen(open: boolean) {
    this.wardrobeOpen = open;
    if (open) {
      this.clearKeys();
      this.path = [];
      this.pendingSeat = null;
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.wardrobeOpen) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
    if (this.cafeOpen || this.consuming()) return;
    if (this.playing) {
      if (e.key === "Escape") { if (this.boardOpen) this.closeBoard(); else this.closePong(); return; }
      if (e.key.startsWith("Arrow")) { e.preventDefault(); return; }
    }
    const key = e.key.toLowerCase();
    if (!e.repeat && key === "e") this.interact();
    if (!e.repeat && key === "f") this.wave();
    this.keys.add(key);
    if (e.key.startsWith("Arrow")) e.preventDefault();
  };
  private clearKeys = () => this.keys.clear();
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());

  private onPointerDown = (e: PointerEvent) => {
    if (this.cafeOpen || this.consuming() || (this.me.hugUntil ?? 0) > performance.now()) return;
    if (e.isPrimary) this.pointers.clear();
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.drag = null;
      return;
    }
    if (this.pointers.size > 2) return;
    // ainda não sabe se é toque (andar) ou arrastar (mover a vista): decide no movimento/soltar
    const from = this.camFree ?? this.scene.lookingAt();
    this.drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: from.x, cy: from.y, moved: false };
  };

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
      return;
    }
    const g = this.drag;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (!g.moved && Math.hypot(dx, dy) < 10) return;
    if (!g.moved) {
      g.moved = true;
      if (this.overview) {
        // arrastou na visão geral: sai dela e começa de onde a câmera está
        this.overview = false;
        const at = this.scene.lookingAt();
        g.cx = at.x; g.cy = at.y;
      }
      this.cb.onAvatarClick(null);
    }
    const delta = this.scene.floorDelta(dx, dy);
    this.camFree = {
      x: Math.max(0, Math.min(COLS * TILE, g.cx - delta.x)),
      y: Math.max(0, Math.min(ROWS * TILE, g.cy - delta.y)),
    };
    this.emitUi();
  };

  private onPointerUp = (e: PointerEvent) => {
    const g = this.drag;
    const wasSingle = this.pointers.size === 1;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinchDist = 0;
    if (!g || g.id !== e.pointerId) return;
    this.drag = null;
    if (g.moved || !wasSingle || e.type === "pointercancel") return;
    const rect = this.canvas.getBoundingClientRect();
    this.handleTap(e.clientX - rect.left, e.clientY - rect.top);
  };

  /** Toque rápido: pessoa, TV, quadro, mural ou andar até o ponto (e a câmera volta a seguir). */
  private handleTap(sx: number, sy: number) {
    const pick = this.scene.pick(sx, sy);
    if (!pick) return;
    if (pick.kind === "avatar" && pick.id.startsWith("npc:")) { this.npcs.say(pick.id, performance.now()); return; }
    if (pick.kind === "avatar") {
      this.cb.onAvatarClick({ id: pick.id, sx, sy });
      return;
    }
    this.cb.onAvatarClick(null);
    if (this.editOn) { this.editTap(sx, sy, pick as never); return; }
    if (pick.kind === "screen") {
      if (pick.id === "daily") this.cb.onDailyClick();
      else this.cb.onScreen(pick.id);
      return;
    }
    if (pick.kind === "board") {
      this.cb.onBoard(pick.id);
      return;
    }
    if (pick.kind !== "seat" && pick.kind !== "mural") {
      if (this.scene.pickItems(sx, sy, FURNITURE.filter(f => f.kind === "cloudConsole").map(f => ({ key: "cloud", parts: [f], h: 60 })))) {
        if (!power.out) this.notify({ id: officeId(), kind: "info", fromId: "", title: "☁️ Central Cloud", body: "Tudo certo na nuvem, sem incidentes." });
        else if (!this.nearCloud()) this.notify({ id: officeId(), kind: "info", fromId: "", title: "☁️ Chegue perto da Central Cloud", body: "Ela fica na Sala da Infra." });
        else if (!this.canTryCloud()) this.notify({ id: officeId(), kind: "info", fromId: "", title: "☁️ Você já tentou nessa queda", body: "Outra pessoa precisa responder e consertar a energia." });
        else this.cb.onCloud?.();
        return;
      }
      const deskKey = this.scene.pickItems(sx, sy, FURNITURE.filter(f => f.kind === "desk" && f.id).map(f => ({ key: f.id!, parts: [f], h: 46 })));
      if (deskKey) { this.cb.onDesk(deskKey); return; }
    }
    if (pick.kind === "mural") {
      this.cb.onMural(pick.id);
      return;
    }
    if (pick.kind === "floor") {
      const t = FURNITURE.find(f => (f.kind === "gameTable" || f.kind === "pool" || f.kind === "pingpong") && pick.x >= f.x * TILE - 4 && pick.x < (f.x + f.w) * TILE + 4
        && pick.y >= f.y * TILE - 14 && pick.y < (f.y + f.h) * TILE + 4);
      if (t && this.canEnter(zoneOfTile(Math.floor(t.x), Math.floor(t.y)))) { this.goPlay(t); return; }
    }
    if (pick.kind === "floor" && this.nearFurniture("counter") && this.pointOnFurniture(pick, "counter")) { this.interact(); return; }
    if (pick.kind === "floor" && this.nearFurniture("fridge") && this.pointOnFurniture(pick, "fridge")) { this.interact(); return; }
    if (pick.kind === "floor" && this.nearGameTable() && this.pointOnFurniture(pick, "gameTable")) { this.interact(); return; }
    if (pick.kind === "floor" && this.nearFurniture("pingpong") && this.pointOnFurniture(pick, "pingpong")) { this.interact(); return; }
    this.camFree = null;
    this.selectedBed=pick.kind==="floor" ? gardenBedAt(pick) : undefined;
    if(pick.kind==="floor" && this.gardenTool && landscapeTool(this.gardenTool.action)){
      this.selectedBed={x:(Math.floor(pick.x/TILE)+.5)*TILE,y:(Math.floor(pick.y/TILE)+.5)*TILE};
    }
    if (this.selectedBed && this.gardenTool) {
      const {action,seed,report} = this.gardenTool;
      this.garden(action,seed,report);
      return;
    }
    this.walkTo(pick.kind === "seat" ? pick.seat : pick, false, pick.kind === "seat" ? pick.seat : null);
    this.emitUi();
  }

  /** Volta a câmera pra mim. */
  recenter() {
    this.camFree = null;
    this.overview = false;
    this.emitUi();
  }

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12);
  };

  /** Anda até um ponto. Se for numa sala sem permissão, vai até a porta e oferece "pedir pra entrar". */
  private pendingPlay: { until: number } | null = null;
  /** Clicou numa mesa de jogo: anda até ela e abre o jogo sozinho. */
  private goPlay(f: Furn) {
    this.cancelGardenWalk();
    this.pendingSeat = null;
    this.camFree = null;
    if (this.me.sitting) this.standUp();
    if (this.me.sitting) return;
    const x0 = f.x * TILE, x1 = (f.x + f.w) * TILE, y0 = f.y * TILE, y1 = (f.y + f.h) * TILE;
    const dx = Math.max(0, x0 - this.me.x, this.me.x - x1), dy = Math.max(0, y0 - this.me.y, this.me.y - y1);
    if (Math.hypot(dx, dy) <= 22) { this.interact(); return; }
    const o = 20, cands: Point[] = [];
    for (let t = .15; t <= .86; t += .175) cands.push({ x: x0 + (x1 - x0) * t, y: y1 + o }, { x: x0 + (x1 - x0) * t, y: y0 - o }, { x: x0 - o, y: y0 + (y1 - y0) * t }, { x: x1 + o, y: y0 + (y1 - y0) * t });
    const ok = cands.filter(p => !isBlocked(p.x, p.y, this.allowedTile)).sort((a, b) => Math.hypot(a.x - this.me.x, a.y - this.me.y) - Math.hypot(b.x - this.me.x, b.y - this.me.y));
    for (const p of ok) {
      const route = clearSegment(this.me, p, this.allowedTile) ? [p] : findPath(this.me, p, this.allowedTile);
      const end = route[route.length - 1];
      if (!end || Math.hypot(end.x - p.x, end.y - p.y) > 1) continue;
      this.path = route;
      this.pendingPlay = { until: performance.now() + 25000 };
      this.emitUi();
      return;
    }
  }
  private walkTo(target: Point, stopBeside: boolean, seat: Seat | null = null) {
    this.pendingPlay = null;
    this.cancelGardenWalk();
    if (this.consuming() || (this.me.hugUntil ?? 0) > performance.now()) return;
    this.me.order = undefined;
    this.standUp();
    if (this.me.sitting) return;
    this.pendingSeat = null;
    const z = zoneAt(target);
    if (!this.canEnter(z) && z.door && zoneAt(this.me).id !== z.id) {
      this.path = findPath(this.me, z.door.outside, this.allowedTile);
      this.me.sitting = false;
      this.promptKnock(z);
      return;
    }
    let approach = target;
    let path: Point[];
    if (seat) {
      const candidates = seatApproaches(seat,this.me,this.allowedTile);
      path = [];
      for (const p of candidates) {
        const route = clearSegment(this.me,p,this.allowedTile) ? [p] : findPath(this.me,p,this.allowedTile);
        const end = route[route.length-1];
        if (!end || Math.hypot(end.x-p.x,end.y-p.y)>1) continue;
        approach = p;
        path = route;
        break;
      }
      if (!path.length) { this.path = []; return; }
    } else path = findPath(this.me,target,this.allowedTile);
    if (stopBeside && path.length) {
      const end = path[path.length - 1];
      const beforeEnd = path[path.length - 2] ?? this.me;
      const dx = end.x - beforeEnd.x, dy = end.y - beforeEnd.y;
      const d = Math.hypot(dx, dy);
      if (d > 24) path[path.length - 1] = { x: end.x - dx / d * 24, y: end.y - dy / d * 24 };
      else path.pop();
    }
    this.path = path;
    if (seat && !isBlocked(approach.x, approach.y, this.allowedTile)) {
      this.pendingSeat = { seat, approach };
      if (!path.length) this.arriveAtSeat();
    }
  }

  private cancelGardenWalk(){
    this.pendingGarden?.report("Deslocamento ao canteiro cancelado.");
    this.pendingGarden=undefined;
  }

  private arriveAtSeat() {
    const pending = this.pendingSeat;
    this.pendingSeat = null;
    if (!pending) return;
    const { seat: s, approach } = pending;
    if (Math.hypot(approach.x - this.me.x, approach.y - this.me.y) > 2 ||
      !clearSegment(approach,s,this.allowedTile,s.furniture) || !this.canEnter(zoneAt(s)) || [...this.others.values()].some(o => o.sitting && Math.hypot(o.tx - s.x, o.ty - s.y) < 8)) return;
    this.seatExit = { x: this.me.x, y: this.me.y };
    this.me.x = s.x;
    this.me.y = s.y;
    this.me.dir = s.facing;
    this.me.ride=undefined;
    this.me.sitting = true;
    this.me.running = false;
    this.me.moving = false;
    if (s.furniture.kind === "chair" && zoneAt(s).id === "copa") this.markDirty("copa");
    this.sendPos(true);
  }

  private tendGarden(action:FarmTool,seed:Seed,target:Point){
    const result=landscapeTool(action)?landscapeAction(this.me,action,target):gardenAction(this.me,action,seed,target);
    if(result.changed){
      this.me.ride=undefined;
      const gesture=landscapeTool(action)?"plantar":action;
      this.me.gardening={action:gesture,started:performance.now()};
      this.broadcast("garden-gesture",{id:this.myId,action:gesture});
      this.broadcast("garden-sync",gardenState());
    }
    return result.message;
  }

  garden(action:FarmTool,seed:Seed,report:(message:string)=>void){
    this.pendingGarden=undefined;
    const target=this.selectedBed??(landscapeTool(action)?undefined:nextGardenBed(this.me,action));
    if(!target){
      if(landscapeTool(action)){report("Escolha um espaço no gramado.");return;}
      const local=gardenAction(this.me,action,seed);
      report(local.message.startsWith("Crescendo") ? local.message :
        action==="regar"?"Nenhuma muda precisa de água.":action==="colher"?"Ainda não há plantas maduras.":"Os canteiros estão ocupados.");
      return;
    }
    if(this.consuming() || (this.me.hugUntil??0)>performance.now()){report("Conclua a ação atual para cuidar do jardim.");return;}
    this.path=[];
    this.standUp();
    if(Math.hypot(this.me.x-target.x,this.me.y-target.y)<=TILE*1.3){
      report(this.tendGarden(action,seed,target));return;
    }
    this.walkTo(target,false);
    const end=this.path.at(-1);
    if(!end || Math.hypot(end.x-target.x,end.y-target.y)>TILE*1.3){
      this.path=[];report("Não foi possível alcançar o canteiro.");return;
    }
    this.pendingGarden={action,seed,target,report};
    report("Indo ao canteiro…");
  }

  /** Usado nos testes automáticos. */
  debugWalk(x: number, y: number) {
    this.walkTo({ x, y }, false);
  }
  voicePeers() { return this.voice.debugPeers(); }
  debugState() {
    return { me: { ...this.me }, zone: zoneAt(this.me).id, others: [...this.others.entries()].map(([id, o]) => ({ name: o.name, x: o.tx, y: o.ty, sitting: o.sitting, link: o.link ?? 0, voice: this.voice.state(id) })), music: this.music, tvs: Object.keys(this.tvs), boards: Object.fromEntries(Object.entries(this.boards).map(([k, v]) => [k, v.strokes.length])) };
  }

  // ================================================================ loop
  private loop = (t: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (t - this.lastFrame) / 1000);
    this.lastFrame = t;
    try {
      this.tickPower();
      this.step(dt);
      if (this.pendingPlay) {
        if (performance.now() > this.pendingPlay.until) this.pendingPlay = null;
        else if (!this.path.length) { this.pendingPlay = null; this.interact(); }
      }
      this.sendPos(false);
      this.scene.setCamera(this.camFree ?? this.me, this.userZoom, this.overview, !!this.drag?.moved);
      this.scene.render(this.avatarStates(), t, this.selectedBed??this.pendingGarden?.target);
    } catch (e) {
      console.error(e);
    }
  };

  private avatarStates(): AvatarState[] {
    const list: AvatarState[] = [];
    const push = (a: Avatar, isMe: boolean) =>
      list.push({
        id: a.id, x: a.x, y: a.y, dir: a.dir, sitting: a.sitting, moving: a.moving, running: a.running, ride:a.ride, travel: a.travel, hugUntil: a.hugUntil, hugWith: a.hugWith, look: a.look, name: a.name,
        status: a.status, mood: a.mood, muted: a.muted, speaking: a.speaking, link: a.link ?? 0, bubble: a.bubble, waveUntil: a.waveUntil, danceUntil: a.danceUntil, gardening:a.gardening, order: a.order, isMe,
      });
    push(this.me, true);
    const seen = new Set<string>([this.myUid]);
    for (const o of this.others.values()) if (o.hasPos) {
      const u = o.uid ?? o.id;
      if (seen.has(u)) continue; // mesma conta em outro aparelho: mostra um boneco só
      seen.add(u);
      push(o, false);
    }
    for (const n of this.npcs.states(Date.now(), performance.now()))
      list.push({ id: n.id, x: n.x, y: n.y, dir: n.dir, sitting: false, moving: n.moving, look: n.look, name: n.name, status: "disponivel", muted: false,
        speaking: false, link: 0, bubble: n.bubble, waveUntil: 0, isMe: false, prop: n.prop, working: n.working });
    return list;
  }

  private step(dt: number) {
    const k = this.keys, me = this.me;
    // saiu do banheiro: a porta tranca de novo (precisa da senha em toda entrada)
    const inBath = zoneAt(me).id === "banheiro";
    if (this.wasBath && !inBath) this.bathUntil = 0;
    this.wasBath = inBath;
    let vx = (k.has("arrowright") || k.has("d") ? 1 : 0) - (k.has("arrowleft") || k.has("a") ? 1 : 0);
    let vy = (k.has("arrowdown") || k.has("s") ? 1 : 0) - (k.has("arrowup") || k.has("w") ? 1 : 0);
    let before = { x: me.x, y: me.y };
    const hugging = (me.hugUntil ?? 0) > performance.now();
    if (hugging) vx = vy = 0;
    const sprint = !me.ride && (this.runMode || k.has("shift"));
    const speed = SPEED * (me.ride ? rideSpeed[me.ride] : sprint ? RUN_MULTIPLIER : 1);

    if (vx || vy) {
      this.cancelGardenWalk();
      this.selectedBed=undefined;
      this.pendingPlay = null;
      this.path = [];
      if (this.camFree) { this.camFree = null; this.emitUi(); }
      this.pendingSeat = null;
      this.standUp();
      if (me.sitting) return;
      before = { x: me.x, y: me.y };
      const ground = this.scene.floorDelta(vx,vy);
      vx = ground.x; vy = ground.y;
      const n = Math.hypot(vx, vy);
      vx = (vx / n) * speed * dt;
      vy = (vy / n) * speed * dt;
      const b2 = { x: me.x, y: me.y };
      if (vx && clearSegment(me, {x: me.x + vx, y: me.y}, this.allowedTile)) me.x += vx;
      if (vy && clearSegment(me, {x: me.x, y: me.y + vy}, this.allowedTile)) me.y += vy;
      if (me.x === b2.x && me.y === b2.y) {
        const ahead = zoneAt({ x: me.x + Math.sign(vx) * 20, y: me.y + Math.sign(vy) * 20 });
        if (!this.canEnter(ahead) && performance.now() - this.lastKnockPromptAt > 1500) {
          this.lastKnockPromptAt = performance.now();
          this.promptKnock(ahead);
        }
      }
    } else if (this.path.length && !hugging) {
      let remaining = speed * dt;
      while (this.path.length && remaining > 0) {
        const target = this.path[0];
        const dx = target.x - me.x, dy = target.y - me.y;
        const distance = Math.hypot(dx, dy);
        const amount = Math.min(distance, remaining);
        const next = distance ? { x: me.x + dx / distance * amount, y: me.y + dy / distance * amount } : target;
        if (!clearSegment(me, next, this.allowedTile)) {
          this.path = [];
          this.pendingSeat = null;
          break;
        }
        Object.assign(me, next);
        remaining -= amount;
        if (amount === distance) this.path.shift();
      }
      if (!this.path.length) {
        this.arriveAtSeat();
        const task=this.pendingGarden;
        this.pendingGarden=undefined;
        if(task)task.report(this.tendGarden(task.action,task.seed,task.target));
      }
    }
    const mdx = me.x - before.x, mdy = me.y - before.y;
    const distance = Math.hypot(mdx, mdy);
    if (me.sitting || me.ride || distance > .01) me.danceUntil = 0;
    me.moving = !me.sitting && distance > .01;
    me.running = me.moving && sprint;
    me.travel = me.moving ? (me.travel ?? 0) + distance : 0;
    if (me.moving) me.dir = dirOf(mdx, mdy, me.dir);

    const ease = Math.min(1, dt * 9);
    for (const o of this.others.values()) {
      if (!o.hasPos) continue;
      const dx = o.tx - o.x, dy = o.ty - o.y;
      o.moving = !o.sitting && Math.abs(dx) + Math.abs(dy) > 1;
      if (o.moving || o.sitting || o.ride) o.danceUntil = 0;
      o.travel = o.moving ? (o.travel ?? 0) + Math.hypot(dx, dy) * ease : 0;
      const next={x:o.x+dx*ease,y:o.y+dy*ease};
      if (o.sitting || !clearSegment(o,next)) { o.x=o.tx; o.y=o.ty; }
      else Object.assign(o,next);
    }
  }

  private updateVoice() {
    let anyLinked = false, anyNear = false;
    for (const [id, o] of this.others) {
      const volume = o.hasPos ? audibility(this.me, { x: o.tx, y: o.ty, status: o.status }) : 0;
      this.voice.setProximity(id, volume, this.me.muted);
      o.speaking = volume > 0 && this.voice.level(id) > 0.02;
      // círculo dos pés: verde = pode conversar, amarelo = perto mas a voz ainda não conectou
      if (volume > 0) {
        const ok = this.voice.state(id) === "connected";
        o.link = ok ? 1 : 2;
        anyNear = true;
        if (ok) anyLinked = true;
      } else o.link = 0;
    }
    this.me.link = anyLinked ? 1 : anyNear ? 2 : 0;
    this.voice.watchdog();
    this.me.speaking = !this.me.muted && this.me.status === "disponivel" && audioLevel(this.localAnalyser) > SPEAKING_LEVEL;
  }

  // ================================================================ telas (TVs e quadros)
  private redrawAllScreens() {
    this.drawDaily();
    this.drawLazer();
    for (const s of SCREENS) if (s.kind === "team") this.drawTv(s.id);
    for (const b of BOARDS) this.drawBoard(b.id);
    this.drawMural();
    this.drawPongBoard();
  }

  /** Mural de cortiça: título em faixa de madeira e cartões com pino, nome e endereço. */
  private drawMural() {
    const MAX = 6;
    for (const m of MURALS) {
      const all = this.mural.items.filter((i) => (i.board ?? "mural") === m.id);
      const items = all.slice(-MAX).reverse(); // mais novos primeiro
      this.scene.drawScreen("mural:" + m.id, (ctx, w, h) => {
        // cortiça
        ctx.fillStyle = "#c99a62";
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) {
          ctx.fillStyle = ["#b8864f", "#d8ad78", "#bf8f58"][i % 3];
          ctx.fillRect((i * 131) % w, (i * 71 + (i >> 3)) % h, 3, 3);
        }
        // faixa do título
        const head = h * 0.17;
        ctx.fillStyle = "#5b3420";
        ctx.fillRect(0, 0, w, head);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `800 ${Math.round(head * 0.5)}px system-ui, sans-serif`;
        ctx.fillText(`📌 ${m.name}`, w / 2, head / 2 + 2);

        if (!items.length) {
          ctx.fillStyle = "#fef3c7";
          const bw = w * 0.7, bh = h * 0.4;
          ctx.fillRect((w - bw) / 2, head + (h - head - bh) / 2, bw, bh);
          ctx.fillStyle = "#3b2414";
          ctx.font = `700 ${Math.round(h * 0.07)}px system-ui, sans-serif`;
          ctx.fillText("Toque aqui pra pregar", w / 2, head + (h - head) / 2 - h * 0.04);
          ctx.fillText("o primeiro link 🔗", w / 2, head + (h - head) / 2 + h * 0.05);
          return;
        }
        const cols = 2, rows = 3, pad = w * 0.035;
        const cw = (w - pad * (cols + 1)) / cols;
        const ch = (h - head - pad * (rows + 1)) / rows;
        items.forEach((it, i) => {
          const c = i % cols, r = Math.floor(i / cols);
          const x = pad + c * (cw + pad), y = head + pad + r * (ch + pad);
          ctx.save();
          ctx.translate(x + cw / 2, y + ch / 2);
          ctx.rotate((((i * 37) % 7) - 3) * 0.01);
          ctx.fillStyle = "#00000040";
          ctx.fillRect(-cw / 2 + 5, -ch / 2 + 6, cw, ch);
          ctx.fillStyle = it.color;
          ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
          // pino
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(0, -ch / 2 + ch * 0.1, ch * 0.07, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff88";
          ctx.beginPath();
          ctx.arc(-ch * 0.02, -ch / 2 + ch * 0.08, ch * 0.025, 0, Math.PI * 2);
          ctx.fill();
          // texto
          ctx.textAlign = "center";
          ctx.fillStyle = "#1f2130";
          ctx.font = `800 ${Math.round(ch * 0.24)}px system-ui, sans-serif`;
          const label = (it.url ? "🔗 " : "📝 ") + it.title;
          ctx.fillText(label.length > 20 ? label.slice(0, 19) + "…" : label, 0, ch * 0.02, cw * 0.92);
          ctx.font = `600 ${Math.round(ch * 0.15)}px system-ui, sans-serif`;
          ctx.fillStyle = "#475569";
          const sub = it.url ? it.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : `por ${it.by}`;
          ctx.fillText(sub.length > 26 ? sub.slice(0, 25) + "…" : sub, 0, ch * 0.3, cw * 0.92);
          ctx.restore();
        });
        if (all.length > MAX) {
          ctx.fillStyle = "#5b3420";
          ctx.font = `700 ${Math.round(h * 0.05)}px system-ui, sans-serif`;
          ctx.textAlign = "right";
          ctx.fillText(`+${all.length - MAX} no mural 📌`, w - pad, h - pad * 0.4);
        }
      });
    }
  }

  private image(src: string, cors: boolean, onload: () => void): HTMLImageElement | null {
    const cached = this.images.get(src);
    if (cached) return cached.complete && cached.naturalWidth ? cached : null;
    const img = new Image();
    if (cors) img.crossOrigin = "anonymous";
    img.onload = onload;
    img.src = src;
    this.images.set(src, img);
    return null;
  }

  private drawDaily() {
    const d = this.daily;
    this.scene.drawScreen("daily", (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#1e1b4b");
      g.addColorStop(1, "#4c1d95");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 ${Math.round(h * 0.2)}px system-ui, sans-serif`;
      ctx.fillText(`🎥 ${d.title}`, w / 2, h * 0.42);
      ctx.font = `600 ${Math.round(h * 0.11)}px system-ui, sans-serif`;
      ctx.fillStyle = "#c4b5fd";
      if (d.time) ctx.fillText(d.time, w / 2, h * 0.6);
      ctx.fillStyle = d.url ? "#86efac" : "#ddd6fe";
      ctx.font = `600 ${Math.round(h * 0.1)}px system-ui, sans-serif`;
      ctx.fillText(d.url ? "▶ toque aqui para entrar no Meet" : "toque aqui para adicionar o link do Meet", w / 2, h * 0.82);
    });
  }

  private drawTv(zoneId: string) {
    const tv = this.tvs[zoneId];
    const name = zoneById(zoneId)?.name ?? "";
    const img = tv ? this.image(tv.img, false, () => this.drawTv(zoneId)) : null;
    this.scene.drawScreen(zoneId, (ctx, w, h) => {
      ctx.fillStyle = "#111827";
      ctx.fillRect(0, 0, w, h);
      if (img) {
        const s = Math.max(w / img.width, h / img.height);
        ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
        return;
      }
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#0f172a");
      g.addColorStop(1, "#1e3a8a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 ${Math.round(h * 0.16)}px system-ui, sans-serif`;
      ctx.fillText(name, w / 2, h * 0.45);
      ctx.fillStyle = "#93c5fd";
      ctx.font = `600 ${Math.round(h * 0.09)}px system-ui, sans-serif`;
      ctx.fillText("📷 toque para colocar a foto da equipe", w / 2, h * 0.68);
    });
  }

  /** posição da TV da Sala de Música na tela (pra sobrepor o vídeo) */
  tvPlacement() { return this.scene.tvPlacement("lazer"); }

  private drawLazer() {
    const m = this.music;
    const thumb = m?.videoId ? this.image(`https://i.ytimg.com/vi/${m.videoId}/hqdefault.jpg`, true, () => this.drawLazer()) : null;
    this.scene.drawScreen("lazer", (ctx, w, h) => {
      ctx.fillStyle = "#0b0b12";
      ctx.fillRect(0, 0, w, h);
      if (thumb) {
        // a capa preenche a TV inteira (o miniatura do YouTube é 4:3 com tarja preta em cima e embaixo: usa só a faixa 16:9 do meio)
        const sh = thumb.width * 9 / 16;
        const sy = (thumb.height - sh) / 2;
        const k = Math.max(w / thumb.width, h / sh);
        const cw = w / k, ch = h / k;
        ctx.drawImage(thumb, (thumb.width - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, w, h);
      } else {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#7c3aed");
        g.addColorStop(1, "#db2777");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = "#00000088";
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.round(h * 0.1)}px system-ui, sans-serif`;
      const now = m?.videoId ? `🎵 ${m.title || "Tocando"} · ${m.by}` : "🎵 Toque aqui pra colocar uma música do YouTube";
      ctx.fillText(now.length > 48 ? now.slice(0, 47) + "…" : now, w / 2, h * 0.85);
      if (m?.videoId && m.queue.length) {
        ctx.font = `600 ${Math.round(h * 0.065)}px system-ui, sans-serif`;
        ctx.fillStyle = "#e9d5ff";
        const nx = `Próxima: ${m.queue[0].title || "música de " + m.queue[0].by}${m.queue.length > 1 ? ` (+${m.queue.length - 1})` : ""}`;
        ctx.fillText(nx.length > 60 ? nx.slice(0, 59) + "…" : nx, w / 2, h * 0.95);
      }
    });
  }

  private drawBoard(id: string) {
    const b = this.board(id);
    this.scene.drawScreen("board:" + id, (ctx, w, h) => drawBoardOn(ctx, w, h, b.strokes));
  }

  // ================================================================ interface
  private emitUi() {
    const meZone = zoneAt(this.me);
    const people: PersonInfo[] = [
      {
        id: this.myId, uid: this.myUid, name: this.me.name, look: this.me.look, team: this.me.team, status: this.me.status, mood: this.me.mood, work: this.me.work,
        muted: this.me.muted, zone: meZone.name, inPrivate: !!meZone.private, nearby: false, voice: null, isMe: true,
      },
    ];
    for (const [id, o] of this.others) {
      const pos = { x: o.tx, y: o.ty };
      const z = o.hasPos ? zoneAt(pos) : null;
      people.push({
        id, uid: o.uid ?? id, name: o.name, look: o.look, team: o.team, status: o.status, mood: o.mood, work: o.work, muted: o.muted,
        zone: z?.name ?? "…", inPrivate: !!z?.private,
        nearby: o.hasPos && audibility(this.me, { ...pos, status: o.status }) > 0,
        voice: this.voice.state(id), voiceInfo: this.voice.diag(id), isMe: false,
      });
    }
    const tvInfo: OfficeUiState["tvInfo"] = {};
    for (const [k, v] of Object.entries(this.tvs)) tvInfo[k] = { by: v.by, updatedAt: v.updatedAt };
    const ui: OfficeUiState = {
      online: this.online, reconnecting: this.reconnecting, people, groups: [...this.groups.values()],
      interaction: this.consuming() ? undefined : this.interaction(), playing: this.playing,
      pongGame: this.pongGame, pongRank: this.pongRank,
      boardOpen: this.boardOpen, boardGame: this.boardGame, boardRank: this.boardRank,
      cafeOpen: this.cafeOpen, cafeFridge: this.cafeFridge, cafeSound: this.cafeSound, runMode: this.runMode, ride:this.me.ride,
      zone: meZone.name, inPrivate: !!meZone.private, status: this.me.status, mood: this.me.mood, work: this.me.work,
      muted: this.me.muted, hasMic: !!this.session.stream, needTap: this.needTap,
      zoneId: meZone.id, powerOut: power.out, overview: this.overview, daily: this.daily, onb: this.onb, lights: this.lights, atPiano: this.me.sitting && SEATS.some((s) => s.furniture.id === "piano-stool" && Math.hypot(this.me.x - s.x, this.me.y - s.y) < 14), myTeam: this.me.team, myUid: this.myUid,
      music: this.music, tvInfo, mural: this.mural.items,
      freeCam: !!this.camFree,
      myDesk: (() => { const id = this.myDeskId(); return id ? this.decorOf(id) : null; })(),
      deskOwners: Object.fromEntries(Object.values(this.decors).filter((d) => d.owner).map((d) => [d.deskId, d.ownerName])),
      extraDeskIds:extraDeskIds(),
      edit: { on: this.editOn, sel: this.editSel ?? undefined, selLabel: this.editSel ? layoutItem(this.editSel)?.label : undefined,
        canRemove: this.editSel ? !!layoutItem(this.editSel)?.removable : false, msg: this.editMsg,
        removed: this.layout.removed.map(k => ({ key: k, label: layoutItem(k)?.label ?? k })) },
    };
    const key = JSON.stringify(ui);
    if (key !== this.lastUi) {
      this.lastUi = key;
      this.cb.onUi(ui);
    }
  }
}

/** Desenha os traços (0–1000) num canvas de qualquer tamanho. */
export function drawBoardOn(ctx: CanvasRenderingContext2D, w: number, h: number, strokes: Stroke[]) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of strokes) {
    ctx.strokeStyle = s.c;
    ctx.lineWidth = Math.max(1, (s.w * w) / 1000);
    ctx.beginPath();
    for (let i = 0; i + 1 < s.p.length; i += 2) {
      const x = (s.p[i] / 1000) * w, y = (s.p[i + 1] / 1000) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (s.p.length === 2) ctx.lineTo((s.p[0] / 1000) * w + 0.1, (s.p[1] / 1000) * h);
    ctx.stroke();
  }
}

function validMural(x: unknown): x is MuralItem {
  const m = x as MuralItem;
  return !!m && typeof m.id === "string" && (m.board === undefined || (typeof m.board === "string" && m.board.length <= 20)) && typeof m.title === "string" && m.title.length <= 60 &&
    typeof m.url === "string" && (m.url === "" || (isSafeUrl(m.url) && m.url.length <= 400)) &&
    typeof m.color === "string" && /^#[0-9a-f]{6}$/i.test(m.color) && typeof m.by === "string" && Number.isFinite(m.ts);
}

function validStroke(s: unknown): s is Stroke {
  const x = s as Stroke;
  return !!x && typeof x.id === "string" && /^#[0-9a-f]{6}$/i.test(x.c) && Number.isFinite(x.w) && x.w > 0 && x.w < 60 &&
    Array.isArray(x.p) && x.p.length <= 400 && x.p.every((n) => Number.isFinite(n));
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
    uid: typeof meta.uid === "string" ? meta.uid.slice(0, 64) : undefined,
    name: meta.name.slice(0, 20),
    look: normalizeLook(meta.look),
    team: (TEAM_IDS.includes(meta.team as string) ? meta.team : "helpdesk") as TeamId,
    status: STATUSES.includes(meta.status as Status) ? (meta.status as Status) : "disponivel",
    mood: validMood(meta.mood),
    work: validWork(meta.work),
    muted: !!meta.muted,
  };
}

function dirOf(dx: number, dy: number, prev: Dir): Dir {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return prev;
  const xDir = dx > 0 ? "right" : "left";
  const yDir = dy > 0 ? "down" : "up";
  const balance = Math.abs(dx) - Math.abs(dy);
  if (Math.abs(balance) < .08 * Math.max(Math.abs(dx), Math.abs(dy)) && (prev === xDir || prev === yDir)) return prev;
  return balance > 0 ? xDir : yDir;
}
