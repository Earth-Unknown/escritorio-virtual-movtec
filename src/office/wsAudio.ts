/**
 * Voz de reserva pelo Supabase Realtime (WebSocket), usada só quando a conexão direta (WebRTC) não fecha —
 * por exemplo, redes que bloqueiam os servidores de retransmissão. Áudio mono 8 kHz, µ-law (1 byte/amostra),
 * em pedaços de ~120 ms, enviado só quando a pessoa está falando.
 */
export const WS_RATE = 8000;
const CHUNK = 960; // 120 ms a 8 kHz

export function muEncode(x: number): number {
  const BIAS = 0x84, CLIP = 32635;
  let s = Math.max(-1, Math.min(1, x)) * 32767 | 0;
  const sign = s < 0 ? 0x80 : 0;
  if (s < 0) s = -s;
  if (s > CLIP) s = CLIP;
  s += BIAS;
  let exp = 7;
  for (let mask = 0x4000; (s & mask) === 0 && exp > 0; exp--, mask >>= 1);
  const mant = (s >> (exp + 3)) & 0x0f;
  return ~(sign | (exp << 4) | mant) & 0xff;
}
export function muDecode(b: number): number {
  b = ~b & 0xff;
  const sign = b & 0x80, exp = (b >> 4) & 7, mant = b & 0x0f;
  const v = (((mant << 3) + 0x84) << exp) - 0x84;
  return (sign ? -v : v) / 32768;
}

const toB64 = (u8: Uint8Array) => { let s = ""; for (let i = 0; i < u8.length; i += 0x2000) s += String.fromCharCode(...u8.subarray(i, i + 0x2000)); return btoa(s); };
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export class WsMic {
  private proc: ScriptProcessorNode | null = null;
  private src: MediaStreamAudioSourceNode | null = null;
  private buf: number[] = [];
  private pos = 0;
  private hang = 0;
  targets: string[] = [];
  constructor(private ctx: AudioContext, private send: (to: string[], chunk: string) => void) {}

  start(stream: MediaStream) {
    this.stop();
    try {
      this.src = this.ctx.createMediaStreamSource(stream);
      this.proc = this.ctx.createScriptProcessor(2048, 1, 1);
      const mute = this.ctx.createGain();
      mute.gain.value = 0;
      this.src.connect(this.proc);
      this.proc.connect(mute);
      mute.connect(this.ctx.destination);
      const step = this.ctx.sampleRate / WS_RATE;
      this.proc.onaudioprocess = (e) => {
        if (!this.targets.length) { this.buf = []; return; }
        const input = e.inputBuffer.getChannelData(0);
        for (; this.pos < input.length; this.pos += step) {
          const i = Math.floor(this.pos);
          this.buf.push(input[i]);
        }
        this.pos -= input.length;
        while (this.buf.length >= CHUNK) {
          const chunk = this.buf.splice(0, CHUNK);
          let sum = 0;
          for (const v of chunk) sum += v * v;
          const rms = Math.sqrt(sum / CHUNK);
          if (rms > 0.012) this.hang = 4; else if (this.hang > 0) this.hang--;
          if (this.hang <= 0) continue; // silêncio: não manda nada
          const out = new Uint8Array(CHUNK);
          for (let i = 0; i < CHUNK; i++) out[i] = muEncode(chunk[i] * 1.6);
          this.send(this.targets, toB64(out));
        }
      };
    } catch (e) { console.warn(e); }
  }
  stop() {
    try { this.proc?.disconnect(); this.src?.disconnect(); } catch { /* já desligado */ }
    this.proc = null; this.src = null;
  }
}

/** Toca um pedaço recebido, com um pequeno buffer pra suavizar a rede. Retorna o novo "próximo instante". */
export function playChunk(ctx: AudioContext, b64: string, volume: number, next: number): number {
  const bytes = fromB64(b64);
  if (!bytes.length || bytes.length > 4000) return next;
  const buffer = ctx.createBuffer(1, bytes.length, WS_RATE);
  const ch = buffer.getChannelData(0);
  for (let i = 0; i < bytes.length; i++) ch[i] = muDecode(bytes[i]);
  const g = ctx.createGain();
  g.gain.value = Math.max(0, Math.min(1, volume));
  const s = ctx.createBufferSource();
  s.buffer = buffer;
  s.connect(g).connect(ctx.destination);
  let at = Math.max(next, ctx.currentTime + 0.2);
  if (at - ctx.currentTime > 1) at = ctx.currentTime + 0.2; // atrasou demais: recomeça
  s.start(at);
  return at + buffer.duration;
}
