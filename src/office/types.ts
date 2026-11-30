export interface Person {
  name: string;
  color: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface Avatar extends Person, Point {
  muted: boolean;
  speaking: boolean;
}

/** Outra pessoa no escritório: (x, y) é a posição desenhada, (tx, ty) a última recebida. */
export interface RemoteAvatar extends Avatar {
  hasPos: boolean;
  tx: number;
  ty: number;
}

export type VoiceState = RTCPeerConnectionState | "conectando";

export interface NearbyPerson {
  name: string;
  voice: VoiceState;
}

/** Estado que a interface React mostra (atualizado só quando muda). */
export interface OfficeUiState {
  online: number;
  reconnecting: boolean;
  nearby: NearbyPerson[];
  inMeeting: boolean;
  muted: boolean;
  hasMic: boolean;
  needTap: boolean;
}

export interface MediaSession {
  person: Person;
  stream: MediaStream | null;
  audioCtx: AudioContext | null;
}

export interface PosPayload {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

export interface PresenceMeta {
  name: string;
  color: string;
  muted: boolean;
}

export interface SignalData {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
