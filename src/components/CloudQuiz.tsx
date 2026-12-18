import { useMemo, useState } from "react";
import { CLOUD_QUESTIONS } from "../office/power";

const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const NEEDED = 3;

/** Central Cloud: acerte 3 perguntas de Google Cloud pra religar a energia. */
export function CloudQuiz({ onClose, onFixed }: { onClose: () => void; onFixed: () => void }) {
  const [round, setRound] = useState(0);
  const set = useMemo(() => shuffle(CLOUD_QUESTIONS).slice(0, NEEDED).map(q => ({ q: q.q, a: q.a, opts: shuffle([q.a, ...q.wrong]) })), [round]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const cur = set[i];
  const right = picked === cur?.a;

  const choose = (o: string) => { if (picked === null) setPicked(o); };
  const next = () => {
    if (!right) { setRound(r => r + 1); setI(0); setPicked(null); return; }
    if (i + 1 >= NEEDED) { onFixed(); onClose(); return; }
    setI(i + 1); setPicked(null);
  };

  return (
    <div className="cloud-quiz">
      <div className="cq-head"><b>☁️ Central Cloud · Energia</b><button className="ghost" onClick={onClose} title="Fechar">×</button></div>
      <div className="cq-progress">Pergunta {i + 1} de {NEEDED}</div>
      <div className="cq-q">{cur.q}</div>
      <div className="cq-opts">
        {cur.opts.map(o => (
          <button key={o} onClick={() => choose(o)} disabled={picked !== null}
            className={picked === null ? "" : o === cur.a ? "ok" : o === picked ? "bad" : ""}>{o}</button>
        ))}
      </div>
      {picked !== null && (
        <div className="cq-foot">
          <span>{right ? "✅ Certo!" : `❌ Era: ${cur.a}. Vamos tentar outras perguntas.`}</span>
          <button className="primary" onClick={next}>{!right ? "Tentar de novo" : i + 1 >= NEEDED ? "⚡ Religar a energia" : "Próxima"}</button>
        </div>
      )}
    </div>
  );
}
