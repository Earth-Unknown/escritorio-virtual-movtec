export type Dir = "down" | "up" | "left" | "right";
export type Status = "disponivel" | "focado" | "ausente";

export interface Look {
  skin: number;
  hair: number;
  hairColor: number;
  shirt: number;
  pants: number;
}

export interface Profile {
  name: string;
  look: Look;
}

export interface Point {
  x: number;
  y: number;
}

export interface Avatar extends Point {
  id: string;
  name: string;
  look: Look;
  status: Status;
  muted: boolean;
  speaking: boolean;
  dir: Dir;
  moving: boolean;
  bubble: { text: string; until: number } | null;
  waveUntil: number;
  sitting: boolean;
}

/** Outra pessoa: (x, y) é a posição desenhada, (tx, ty) a última recebida. */
export interface RemoteAvatar extends Avatar {
  hasPos: boolean;
  tx: number;
  ty: number;
}

export type VoiceState = RTCPeerConnectionState | "conectando";

export interface PersonInfo {
  id: string;
  name: string;
  look: Look;
  status: Status;
  muted: boolean;
  zone: string;
  inPrivate: boolean;
  nearby: boolean;
  voice: VoiceState | null;
  isMe: boolean;
}

/** Estado que a interface React mostra (emitido só quando muda). */
export interface OfficeUiState {
  online: number;
  reconnecting: boolean;
  people: PersonInfo[];
  zone: string;
  inPrivate: boolean;
  status: Status;
  muted: boolean;
  hasMic: boolean;
  needTap: boolean;
  zoneId: string;
  overview: boolean;
  daily: DailyConfig;
}

export interface DailyConfig {
  title: string;
  time: string;
  url: string;
  updatedAt: number;
  updatedBy?: string;
}

export type ChatScope = "all" | "nearby" | "dm";

export interface ChatMessage {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  scope: ChatScope;
  toName?: string;
  ts: number;
  mine: boolean;
}

export interface Toast {
  id: string;
  kind: "wave" | "dm";
  fromId: string;
  title: string;
  body?: string;
}

export interface AvatarClick {
  id: string;
  sx: number;
  sy: number;
}

export interface MediaSession {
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
}

export interface PresenceMeta {
  name: string;
  look: Look;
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
}

export interface WavePayload {
  from: string;
  to: string;
}

export interface SignalData {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
