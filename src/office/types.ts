import type { WorkInfo } from "./work";
import type { CafeOrder } from "./cafe";
import type { DeskDecor } from "./decor";
import type { TeamId } from "../config";

export type Ride = "skate" | "patins";
export type Dir = "down" | "up" | "left" | "right";
export type Status = "disponivel" | "focado" | "ausente";

export interface Look {
  body?: "feminine" | "masculine";
  model?: number;
  neck?: number;
  detail?: number;
  skin: number;
  hair: number;
  /** cabelo montado em camadas (corpos novos): 0 usa o penteado pronto · 1 curto · 2 médio · 3 longo */
  hairLength?: number;
  /** 0 liso · 1 ondulado · 2 cacheado */
  hairTexture?: number;
  /** 0 sem franja · 1 reta · 2 lateral · 3 cortina */
  bangs?: number;
  hairColor: number;
  shirt: number;
  pants: number;
  /** roupa: camiseta, moletom, social, jaqueta */
  top: number;
  /** óculos: nenhum, grau, escuro, redondo */
  glasses: number;
  /** cabeça: nada, headset, boné, gorro, laço */
  hat: number;
  /** cor do adereço */
  accColor: number;
  /** rosto: nada, barba, bigode */
  beard: number;
}

export interface Profile {
  name: string;
  look: Look;
  team: TeamId;
}

export interface Point {
  x: number;
  y: number;
}

export interface Avatar extends Point {
  id: string;
  name: string;
  look: Look;
  team: TeamId;
  mood?: string;
  work?: WorkInfo;
  status: Status;
  muted: boolean;
  speaking: boolean;
  /** conversa: 0 = fora do alcance, 1 = dá pra falar e ouvir (verde), 2 = perto mas a voz ainda está conectando (amarelo) */
  link?: 0 | 1 | 2;
  dir: Dir;
  moving: boolean;
  running?: boolean;
  ride?: Ride;
  travel?: number;
  hugUntil?: number;
  hugWith?: string;
  bubble: { text: string; until: number } | null;
  gardening?: {action: import("./garden").GardenAction; started:number};
  waveUntil: number;
  danceUntil?: number;
  order?: CafeOrder;
  sitting: boolean;
}

/** Outra pessoa: (x, y) é a posição desenhada, (tx, ty) a última recebida. */
export interface RemoteAvatar extends Avatar {
  uid?: string;
  hasPos: boolean;
  tx: number;
  ty: number;
}

export type VoiceState = RTCPeerConnectionState | "conectando";

export interface PersonInfo {
  id: string;
  uid?: string;
  name: string;
  look: Look;
  team: TeamId;
  mood?: string;
  work?: WorkInfo;
  status: Status;
  muted: boolean;
  zone: string;
  inPrivate: boolean;
  nearby: boolean;
  voice: VoiceState | null;
  /** detalhe técnico da conexão de voz (pra diagnóstico) */
  voiceInfo?: string;
  isMe: boolean;
}

/** Estado que a interface React mostra (emitido só quando muda). */
export type OfficeInteraction = "sit" | "stand" | "coffee" | "fridge" | "pong" | "chess" | "ttt" | "pool";
export type BoardKind = "chess" | "ttt" | "pool";

export interface OfficeUiState {
  interaction?: OfficeInteraction;
  playing?: boolean;
  pongGame?: PongGameUi | null;
  pongRank?: PongRank;
  /** queda de energia em andamento */
  powerOut?: boolean;
  /** jogo de tabuleiro aberto (xadrez / jogo da velha) */
  boardOpen?: BoardKind | null;
  boardGame?: BoardGameUi | null;
  boardRank?: Record<BoardKind, PongRank>;
  runMode?: boolean;
  ride?: Ride;
  cafeOpen?: boolean;
  cafeFridge?: boolean;
  cafeSound?: boolean;
  online: number;
  reconnecting: boolean;
  people: PersonInfo[];
  groups: ChatGroup[];
  zone: string;
  inPrivate: boolean;
  mood?: string;
  work?: WorkInfo;
  status: Status;
  muted: boolean;
  hasMic: boolean;
  needTap: boolean;
  zoneId: string;
  overview: boolean;
  daily: DailyConfig;
  /** Meet da Sala de Onboarding */
  onb: DailyConfig;
  lights: RoomLights;
  /** sentado no banquinho do piano */
  atPiano: boolean;
  myTeam: TeamId;
  myUid: string;
  music: MusicState | null;
  /** quem trocou a foto de cada TV (sem a imagem, pra comparar rápido) */
  tvInfo: Record<string, { by: string; updatedAt: number }>;
  mural: MuralItem[];
  /** arrastou a vista (não está seguindo a bonequinha) */
  freeCam: boolean;
  /** minha mesa decorada (Lojinha) */
  myDesk: DeskDecor | null;
  /** quem pegou cada mesa */
  deskOwners: Record<string, string>;
  extraDeskIds?:string[];
  edit?: { on: boolean; sel?: string; selLabel?: string; canRemove?: boolean; msg?: string; removed: { key: string; label: string }[] };
}

/** Foto da TV de uma sala (imagem pequena em JPEG). */
export interface TvState {
  zoneId: string;
  img: string;
  updatedAt: number;
  by: string;
}

/** Traço no quadro branco (pontos de 0 a 1000). */
export interface Stroke {
  id: string;
  c: string;
  w: number;
  p: number[];
}
export interface BoardState {
  strokes: Stroke[];
  clearedAt: number;
}

/** Cartão do mural: link (com url) ou recado (sem url). */
export interface MuralItem {
  id: string;
  /** qual mural (padrão: o do HelpDesk) */
  board?: string;
  title: string;
  url: string;
  color: string;
  by: string;
  ts: number;
}
export interface MuralState {
  items: MuralItem[];
  /** ids apagados (para não voltarem quando alguém sincronizar) */
  deleted: string[];
}

/** Música na fila da Sala de Lazer. */
export interface QueueItem {
  id: string;
  videoId: string;
  title: string;
  by: string;
}

/** Música da Sala de Lazer (YouTube), igual pra todo mundo, com fila das próximas. */
export interface MusicState {
  videoId: string | null;
  title: string;
  startedAt: number;
  by: string;
  updatedAt: number;
  queue: QueueItem[];
  /** duração em segundos (quem toca primeiro informa); serve pra saber quando acabou mesmo sem ninguém na sala */
  duration?: number;
  /** pausada pra todos (ex.: pra ouvir o piano); pausedAt = quando pausou */
  paused?: boolean;
  pausedAt?: number;
}

/** Luzes da Sala de Música (valem pra todo mundo). */
export interface RoomLights {
  mode: "on" | "off" | "color" | "party";
  color: string;
  updatedAt: number;
  by?: string;
}

export interface DailyConfig {
  title: string;
  time: string;
  url: string;
  updatedAt: number;
  updatedBy?: string;
}

export type ChatScope = "all" | "nearby" | "dm" | "group";

/** Grupo de conversa: só os membros recebem as mensagens (vale enquanto estão online). */
export interface ChatGroup {
  id: string;
  name: string;
  /** identidades (uid) dos membros */
  members: string[];
  /** nome de quem criou (pra mensagens) */
  by: string;
  /** uid de quem administra: só essa pessoa apaga, renomeia, adiciona e remove */
  owner: string;
  /** uid -> nome, pra mostrar membros que estão offline */
  names: Record<string, string>;
}

export interface ChatMessage {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  scope: ChatScope;
  toName?: string;
  ts: number;
  mine: boolean;
  gid?: string;
  gname?: string;
  /** imagem (data URL JPEG) */
  img?: string;
}

export interface Toast {
  id: string;
  kind: "wave" | "poke" | "pong" | "board" | "hug" | "dm" | "knock" | "info" | "enter";
  fromId: string;
  title: string;
  body?: string;
  /** pedido de entrada (kind "knock") */
  requestId?: string;
  zoneId?: string;
}

/** Aviso "essa sala é de outra equipe — pedir pra entrar?" */
export interface KnockPrompt {
  zoneId: string;
  zoneName: string;
  teamName: string;
  state: "ask" | "waiting" | "nobody";
}

export interface KnockPayload {
  requestId: string;
  from: string;
  fromName: string;
  zoneId: string;
}
export interface KnockReplyPayload {
  requestId: string;
  to: string;
  zoneId: string;
  ok: boolean;
  byName: string;
}

export interface AvatarClick {
  id: string;
  sx: number;
  sy: number;
}

export interface MediaSession {
  uid?: string;
  profile: Profile;
  stream: MediaStream | null;
  audioCtx: AudioContext | null;
}

export interface PosPayload {
  id: string;
  x: number;
  y: number;
  d: Dir;
  s?: 1;
  r?: 1;
  ride?: Ride;
  h?: string;
}

export interface PresenceMeta {
  /** identidade estável da pessoa (conta Google); vale entre atualizações da página */
  uid?: string;
  name: string;
  look: Look;
  team: TeamId;
  mood?: string;
  work?: WorkInfo;
  status: Status;
  muted: boolean;
}

export interface ChatPayload {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  scope: ChatScope;
  to: string[];
  toName?: string;
  ts: number;
  gid?: string;
  gname?: string;
  members?: string[];
  gown?: string;
  gnames?: Record<string, string>;
  img?: string;
}

export interface PokePayload {
  from: string;
  to: string;
}

/** Ranking do ping pong (só partidas entre pessoas). */
export interface PongRankEntry { name: string; wins: number; losses: number }
export type PongRank = Record<string, PongRankEntry>;
/** Partida online em andamento (do ponto de vista de quem está vendo). */
export interface BoardGameUi {
  kind: BoardKind;
  id: string;
  role: "host" | "guest";
  opponentId: string;
  opponentName: string;
  status: "waiting" | "playing" | "declined" | "left";
}
export interface PongGameUi {
  id: string;
  role: "host" | "guest";
  opponentId: string;
  opponentName: string;
  status: "waiting" | "playing" | "declined" | "left";
}

export interface WavePayload {
  from: string;
  to: string;
}

export interface SignalData {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
