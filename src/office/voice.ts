import type { SignalData, VoiceState } from "./types";
import { WsMic, playChunk } from "./wsAudio";

interface Peer {
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  track: MediaStreamTrack | null;
  el: HTMLAudioElement | null;
  analyser: AnalyserNode | null;
  state: VoiceState;
  /** candidatos que chegaram antes da descrição remota */
  pendingCandidates: RTCIceCandidateInit[];
  /** desde quando não está "connected" (ms) */
  stuckSince: number;
  lastKick: number;
  /** candidatos juntados por tipo (se "relay" fica 0, o servidor TURN não respondeu) */
  cands: { host: number; srflx: number; relay: number };
  errors: string[];
  /** voz de reserva (WebSocket) */
  vol: number;
  muted: boolean;
  wsNext: number;
  wsLastRx: number;
}

interface VoiceOptions {
  myId: string;
  localTrack: MediaStreamTrack | null;
  audioCtx: AudioContext | null;
  iceServers: RTCIceServer[];
  sendSignal: (to: string, data: SignalData) => void;
  onNeedTap: () => void;
  /** manda um pedaço de áudio de reserva pra estas pessoas */
  sendAudio: (to: string[], chunk: string) => void;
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
  private wsMic: WsMic | null = null;
  constructor(private opts: VoiceOptions) {
    if (opts.audioCtx) this.wsMic = new WsMic(opts.audioCtx, (to, c) => opts.sendAudio(to, c));
  }

  /** liga a captura da voz de reserva (precisa do microfone liberado) */
  startFallback(stream: MediaStream) { this.wsMic?.start(stream); }

  receiveFallback(from: string, chunk: string) {
    const p = this.peers.get(from), ctx = this.opts.audioCtx;
    if (!p || !ctx || p.vol <= 0 || p.state === "connected") return;
    p.wsLastRx = performance.now();
    if (import.meta.env.MODE === "test") (window as unknown as { __wsrx?: number }).__wsrx = ((window as unknown as { __wsrx?: number }).__wsrx ?? 0) + 1;
    p.wsNext = playChunk(ctx, chunk, p.vol, p.wsNext);
  }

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
      pendingCandidates: [], stuckSince: performance.now(), lastKick: 0,
      cands: { host: 0, srflx: 0, relay: 0 }, errors: [], vol: 0, muted: false, wsNext: 0, wsLastRx: 0,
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
      if (!candidate) return;
      const m = / typ (host|srflx|relay)/.exec(candidate.candidate);
      if (m) p.cands[m[1] as "host" | "srflx" | "relay"]++;
      sendSignal(id, { candidate: candidate.toJSON() });
    };
    pc.onicecandidateerror = (e) => {
      const ev = e as RTCPeerConnectionIceErrorEvent;
      if (ev.errorCode < 300) return;
      // mostra qual servidor/porta falhou: "701 turn:relay:80/tcp" (host encurtado)
      const u = (ev.url ?? "").replace(/(global|stun)\.relay\.metered\.ca/, "relay").replace("openrelay.metered.ca", "openrelay").replace("?transport=", "/");
      const msg = `${ev.errorCode} ${u}`.trim();
      if (p.errors.length < 8 && !p.errors.includes(msg)) p.errors.push(msg);
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") { p.state = "connected"; p.stuckSince = 0; }
      if (pc.iceConnectionState === "failed") this.kick(id, p);
    };
    pc.onconnectionstatechange = () => {
      p.state = pc.connectionState;
      if (pc.connectionState === "connected") p.stuckSince = 0;
      else if (!p.stuckSince) p.stuckSince = performance.now();
      if (pc.connectionState === "failed") this.kick(id, p);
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
        for (const c of p.pendingCandidates.splice(0)) await pc.addIceCandidate(c).catch(() => {});
        if (description.type === "offer") {
          await pc.setLocalDescription();
          if (pc.localDescription) this.opts.sendSignal(from, { description: pc.localDescription.toJSON() });
        }
      } else if (candidate) {
        // candidato antes da descrição: guarda pra depois (senão se perde e a voz não conecta)
        if (!pc.remoteDescription) {
          p.pendingCandidates.push(candidate);
          return;
        }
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

  /** Tenta de novo: reenvia a oferta (se se perdeu) ou reinicia o ICE. */
  private kick(id: string, p: Peer) {
    p.lastKick = performance.now();
    try {
      p.pc.setConfiguration({ iceServers: this.opts.iceServers }); // pega servidores que chegaram depois

      if (p.pc.signalingState === "have-local-offer" && p.pc.localDescription) {
        this.opts.sendSignal(id, { description: p.pc.localDescription.toJSON() });
      } else {
        p.pc.restartIce();
      }
    } catch (e) {
      console.warn(e);
    }
  }

  /** Vigia as conexões: se alguma não conectar em 6s (ou cair), tenta de novo a cada 8s. */
  watchdog() {
    const now = performance.now();
    for (const [id, p] of this.peers) {
      if (p.state === "connected") continue;
      if (!p.stuckSince) p.stuckSince = now;
      if (now - p.stuckSince > 6000 && now - p.lastKick > 8000) this.kick(id, p);
    }
    // quem não conectou em ~5s e está ao alcance: fala por reserva (WebSocket)
    if (this.wsMic) this.wsMic.targets = [...this.peers].filter(([, p]) => p.state !== "connected" && p.vol > 0 && !p.muted && now - p.stuckSince > 5000).map(([id]) => id);
  }

  /** Aplica volume (0–1) para quem eu ouço e liga/desliga minha voz para essa pessoa. */
  setProximity(id: string, volume: number, muted: boolean) {
    const p = this.peers.get(id);
    if (!p) return;
    p.vol = volume; p.muted = muted;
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
    if (p.state !== "connected" && performance.now() - p.wsLastRx < 400) return 0.05; // falando pela voz de reserva
    try {
      const rec = p.pc.getReceivers().find((r) => r.track?.kind === "audio");
      const src = rec?.getSynchronizationSources?.()[0];
      return src?.audioLevel ?? 0;
    } catch {
      return 0;
    }
  }

  debugPeers() {
    return [...this.peers].map(([id, p]) => ({ id, polite: p.polite, conn: p.pc.connectionState, ice: p.pc.iceConnectionState, sig: p.pc.signalingState, hasRemote: !!p.pc.remoteDescription, pend: p.pendingCandidates.length, cands: p.cands, mk: p.makingOffer, ign: p.ignoreOffer }));
  }

  /** Texto curto pra diagnosticar por que não conecta. */
  diag(id: string): string {
    const p = this.peers.get(id);
    if (!p) return "";
    const c = p.cands;
    return `ice ${p.pc.iceConnectionState} · host ${c.host} · srflx ${c.srflx} · relay ${c.relay}` + (p.errors.length ? ` · erro ${p.errors.join(", ")}` : "");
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
