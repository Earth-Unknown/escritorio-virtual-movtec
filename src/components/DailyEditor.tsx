import { useState } from "react";
import { isSafeUrl } from "../office/engine";
import type { DailyConfig } from "../office/types";

interface Props {
  daily: DailyConfig;
  onSave: (d: { title: string; time: string; url: string }) => void;
  onClose: () => void;
  /** textos quando usado pra outra sala (ex.: Onboarding) */
  heading?: string;
  hint?: string;
}

/** Editar título, horário e link do Meet da Daily (vale pra todo mundo, em tempo real). */
export function DailyEditor({ daily, onSave, onClose, heading = "🎥 Daily da equipe", hint = "O link fica visível pra todo mundo no telão da Sala de Reunião e no botão do topo." }: Props) {
  const [title, setTitle] = useState(daily.title);
  const [time, setTime] = useState(daily.time);
  const [url, setUrl] = useState(daily.url);
  const trimmed = url.trim();
  const invalid = trimmed !== "" && !isSafeUrl(trimmed);

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{heading}</h3>
        <p className="muted-text">{hint}</p>
        <label>Nome da reunião</label>
        <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="Daily Movtec" />
        <label>Horário</label>
        <input value={time} maxLength={40} onChange={(e) => setTime(e.target.value)} placeholder="Seg a Sex · 09:30" />
        <label>Link do Google Meet</label>
        <input
          value={url}
          maxLength={300}
          inputMode="url"
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://meet.google.com/abc-defg-hij"
        />
        {invalid && <div className="error">O link precisa começar com https://</div>}
        {daily.updatedBy && (
          <div className="muted-text small-note">
            Última edição: {daily.updatedBy}, {new Date(daily.updatedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
          </div>
        )}
        <div className="modal-actions">
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={invalid} onClick={() => { onSave({ title, time, url }); onClose(); }}>
            Salvar pra todos
          </button>
        </div>
      </div>
    </div>
  );
}
