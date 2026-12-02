import { teamName } from "../config";
import { STATUS_COLORS, STATUS_LABELS } from "../office/look";
import type { PersonInfo } from "../office/types";
import { AvatarCanvas } from "./AvatarCanvas";

interface Props {
  people: PersonInfo[];
  onWave: (id: string) => void;
  onPoke: (id: string) => void;
  onGoTo: (id: string) => void;
  onMessage: (id: string) => void;
}

export function PeoplePanel({ people, onWave, onPoke, onGoTo, onMessage }: Props) {
  const sorted = [...people].sort((a, b) =>
    a.isMe ? -1 : b.isMe ? 1 : Number(b.nearby) - Number(a.nearby) || a.name.localeCompare(b.name));
  return (
    <div className="people">
      {sorted.map((p) => (
        <div key={p.id} className={`person ${p.nearby ? "near" : ""}`}>
          <div className="person-avatar">
            <AvatarCanvas name={p.name} look={p.look} pixel={2} bust />
            <span className="dot-status" style={{ background: STATUS_COLORS[p.status] }} />
          </div>
          <div className="person-info">
            <div className="person-name">
              {p.name} {p.mood}{p.isMe && " (você)"}{p.muted && " 🔇"}
            </div>
            <div className="person-sub">
              {teamName(p.team)} · {STATUS_LABELS[p.status]} · {p.zone}
              {p.nearby && <b> · 🔊 perto</b>}
              {!p.isMe && p.voice && p.voice !== "connected" && (
                <span className="voice-warn"> · voz: {p.voice === "failed" ? "falhou" : p.voice === "conectando" || p.voice === "new" || p.voice === "connecting" ? "conectando…" : p.voice}
                  {p.voiceInfo && <small style={{ display: "block", opacity: 0.75 }}>{p.voiceInfo}</small>}</span>
              )}
            </div>
          </div>
          {!p.isMe && (
            <div className="person-actions">
              <button title="Acenar" onClick={() => onWave(p.id)}>👋</button>
              <button title="Cutucar (avisa mesmo quem está focado)" onClick={() => onPoke(p.id)}>👉</button>
              <button title="Ir até lá" onClick={() => onGoTo(p.id)}>🚶</button>
              <button title="Mensagem" onClick={() => onMessage(p.id)}>💬</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
