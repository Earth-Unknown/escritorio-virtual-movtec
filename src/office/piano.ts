let ctx: AudioContext | null = null;

/** Som de piano simples (sintetizado): nota MIDI, ex.: 60 = Dó central. */
export function playPianoNote(midi: number) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime, f = 440 * 2 ** ((midi - 69) / 12);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.38, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    out.connect(ctx.destination);
    for (const [mult, type, vol] of [[1, "triangle", 1], [2, "sine", 0.35], [3, "sine", 0.12]] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f * mult; g.gain.value = vol;
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 1.9);
    }
  } catch { /* sem áudio */ }
}
