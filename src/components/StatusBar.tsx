import type { NearbyPerson, OfficeUiState } from "../office/types";

function voiceNote(p: NearbyPerson) {
  if (p.voice === "connected") return "";
  if (p.voice === "failed") return " (falha na conexão de voz)";
  return " (conectando voz…)";
}

interface Props {
  ui: OfficeUiState;
  onToggleMute: () => void;
}

export function StatusBar({ ui, onToggleMute }: Props) {
  const micLabel = !ui.hasMic ? "🔇 Sem microfone" : ui.muted ? "🔇 Mic desligado" : "🎙️ Mic ligado";

  return (
    <footer className="bar">
      <div className="status">
        {ui.nearby.length === 0 ? (
          ui.inMeeting ? "Sala de reunião — ninguém aqui ainda" : "Ninguém por perto"
        ) : (
          <>
            🔊 Conversando com{" "}
            {ui.nearby.map((p, i) => (
              <span key={p.name + i}>
                {i > 0 && ", "}
                <b>{p.name}</b>
                {voiceNote(p)}
              </span>
            ))}
          </>
        )}
      </div>
      <button className={ui.muted || !ui.hasMic ? "off" : ""} onClick={onToggleMute} disabled={!ui.hasMic}>
        {micLabel}
      </button>
    </footer>
  );
}
