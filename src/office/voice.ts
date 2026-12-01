import type { SignalData, VoiceState } from "./types";

interface Peer {
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  track: MediaStreamTrack | null;
  el: HTMLAudioElement | null;
  analyser: AnalyserNode | null;
  state: VoiceState;
}

interface VoiceOptions {
  myId: string;
  localTrack: MediaStreamTrack | null;
  audioCtx: AudioContext | null;
  iceServers: RTCIceServer[];
  sendSignal: (to: string, data: SignalData) => void;
  onNeedTap: () => void;
}

/** Nível de áudio (RMS) de um analisador, para o anel de "falando". */
export function audioLevel(an: AnalyserNode | null): number {
  if (!an) return 0;
  const buf = new Uint8Array(an.fftSize);
  an.getByteTimeDomainData(buf);
  let s = 0;
  for (const v of buf) {
    const x = (v - 128) / 128;
    s += x * x;
  }
  return Math.sqrt(s / buf.length);
}

/**
 * Malha de chamadas WebRTC ponto a ponto (uma conexão por pessoa).
 * Usa o padrão "perfect negotiation". A sinalização vai pelo Supabase Realtime.
 */
export class VoiceMesh {
  private peers = new Map<string, Peer>();
  constructor(private opts: VoiceOptions) {}

  setLocalTrack(track: MediaStreamTrack) {
    this.opts.localTrack = track;
    for (const p of this.peers.values()) {
      p.track = track.clone();
      p.track.enabled = false;
      p.pc.addTrack(p.track, new MediaStream([p.track]));
    }
  }

  has(id: string) {
    return this.peers.has(id);
  }

  ensure(id: string): Peer {
    const existing = this.peers.get(id);
    if (existing) return existing;

    const { localTrack, iceServers, sendSignal, myId } = this.opts;
    const pc = new RTCPeerConnection({ iceServers });
    const p: Peer = {
      pc, polite: myId > id, makingOffer: false, ignoreOffer: false,
      track: null, el: null, analyser: null, state: "conectando",
    };
    this.peers.set(id, p);

    if (localTrack) {
      // Cada pessoa recebe uma cópia da trilha, que só é ligada quando estiver perto.
      p.track = localTrack.clone();
      p.track.enabled = false;
      pc.addTrack(p.track, new MediaStream([p.track]));
    } else {
      pc.addTransceiver("audio", { direction: "recvonly" });
    }

    pc.onnegotiationneeded = async () => {
      try {
        p.makingOffer = true;
        await pc.setLocalDescription();
        if (pc.localDescription) sendSignal(id, { description: pc.localDescription.toJSON() });
      } catch (e) {
        console.warn(e);
      } finally {
        p.makingOffer = false;
      }
    };
    pc.onicecandidate = ({ candidate }) => {
      if (candidate) sendSignal(id, { candidate: candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      p.state = pc.connectionState;
      if (pc.connectionState === "failed") pc.restartIce();
    };
    pc.ontrack = (e) => this.attachRemote(p, e.streams[0] ?? new MediaStream([e.track]));
    return p;
  }

  private attachRemote(p: Peer, stream: MediaStream) {
    if (!p.el) {
      const el = document.createElement("audio");
      el.autoplay = true;
      el.setAttribute("playsinline", "");
      el.volume = 0;
      document.body.appendChild(el); // o som sai direto pelo elemento de áudio
      p.el = el;
    }
    p.el.srcObject = stream;
    p.el.play().catch(() => this.opts.onNeedTap());
    // Obs.: não ligamos o áudio remoto no WebAudio — no iPhone/Safari isso pode deixar o som mudo.
  }

  async handleSignal(from: string, { description, candidate }: SignalData) {
    const p = this.ensure(from);
    const { pc } = p;
    try {
      if (description) {
        const collision = description.type === "offer" && (p.makingOffer || pc.signalingState !== "stable");
        p.ignoreOffer = !p.polite && collision;
        if (p.ignoreOffer) return;
        await pc.setRemoteDescription(description);
        if (description.type === "offer") {
          await pc.setLocalDescription();
          if (pc.localDescription) this.opts.sendSignal(from, { description: pc.localDescription.toJSON() });
        }
      } else if (candidate) {
        try {
          await pc.addIceCandidate(candidate);
        } catch (e) {
          if (!p.ignoreOffer) console.warn(e);
        }
      }
    } catch (e) {
      console.warn(e);
    }
  }

  /** Aplica volume (0–1) para quem eu ouço e liga/desliga minha voz para essa pessoa. */
  setProximity(id: string, volume: number, muted: boolean) {
    const p = this.peers.get(id);
    if (!p) return;
    if (p.track) p.track.enabled = volume > 0 && !muted;
    if (p.el) {
      p.el.volume = volume;
      if (volume > 0 && p.el.paused) p.el.play().catch(() => this.opts.onNeedTap());
    }
  }

  /** Nível de fala de quem está do outro lado, lido direto da conexão (sem mexer no áudio). */
  level(id: string) {
    const p = this.peers.get(id);
    if (!p) return 0;
    try {
      const rec = p.pc.getReceivers().find((r) => r.track?.kind === "audio");
      const src = rec?.getSynchronizationSources?.()[0];
      return src?.audioLevel ?? 0;
    } catch {
      return 0;
    }
  }

  state(id: string): VoiceState {
    return this.peers.get(id)?.state ?? "conectando";
  }

  unlock() {
    this.opts.audioCtx?.resume().catch(() => {});
    for (const p of this.peers.values()) p.el?.play().catch(() => {});
  }

  close(id: string) {
    const p = this.peers.get(id);
    if (!p) return;
    p.track?.stop();
    p.pc.close();
    p.el?.remove();
    this.peers.delete(id);
  }

  closeAll() {
    for (const id of [...this.peers.keys()]) this.close(id);
  }
}
