let ctx: AudioContext | null = null;

/** Som de piano simples (sintetizado): nota MIDI, ex.: 60 = Dó central. */
export function playPianoNote(midi: number, shared?: AudioContext | null) {
  try {
    // usa o mesmo áudio do escritório (o do microfone); assim o navegador não cria um segundo, que some quando o mic está ligado
    const ac = shared ?? (ctx ??= new AudioContext());
    if (ac.state !== "running") void ac.resume();
    const t = ac.currentTime + 0.02, f = 440 * 2 ** ((midi - 69) / 12);
    const out = ac.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.6, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    out.connect(ac.destination);
    for (const [mult, type, vol] of [[1, "triangle", 1], [2, "sine", 0.35], [3, "sine", 0.12]] as const) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f * mult; g.gain.value = vol;
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 1.9);
    }
  } catch { /* sem áudio */ }
}
