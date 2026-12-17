const NOMES: Record<number, string> = { 0: "Dó", 2: "Ré", 4: "Mi", 5: "Fá", 7: "Sol", 9: "Lá", 11: "Si" };
const WHITE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83];
// pretas: posição (em teclas brancas) e nota
const BLACK: [number, number][] = [[1, 61], [2, 63], [4, 66], [5, 68], [6, 70], [8, 73], [9, 75], [11, 78], [12, 80], [13, 82]];

/** Teclas do piano: clique (ou toque) pra tocar; quem está na Sala de Música ouve. */
export function PianoPanel({ onNote, onClose }: { onNote: (n: number) => void; onClose: () => void }) {
  const w = 100 / WHITE.length;
  return (
    <div className="piano-panel" role="group" aria-label="Piano">
      <div className="piano-head"><b>🎹 Piano</b><span className="muted-text">toque nas teclas</span>
        <button className="ghost" onClick={onClose} aria-label="Fechar piano">×</button></div>
      <div className="piano-keys">
        {WHITE.map((n, i) => (
          <button key={n} className="pk-white" style={{ left: `${i * w}%`, width: `${w}%` }}
            onPointerDown={(e) => { e.preventDefault(); onNote(n); }} aria-label={"Nota " + NOMES[n % 12]}>
            <span className="pk-name">{NOMES[n % 12]}</span>
          </button>
        ))}
        {BLACK.map(([pos, n]) => (
          <button key={n} className="pk-black" style={{ left: `${pos * w - w * 0.3}%`, width: `${w * 0.6}%` }}
            onPointerDown={(e) => { e.preventDefault(); onNote(n); }} aria-label="Tecla preta" />
        ))}
      </div>
    </div>
  );
}
