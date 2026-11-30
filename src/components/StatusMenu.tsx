import { useState } from "react";
import { STATUS_COLORS, STATUS_LABELS } from "../office/sprite";
import type { Status } from "../office/types";

const HELP: Record<Status, string> = {
  disponivel: "Voz liga quando alguém chega perto",
  focado: "Ninguém te ouve nem você ouve (exceto em sala privada)",
  ausente: "Saí um pouco",
};

export function StatusMenu({ status, onChange }: { status: Status; onChange: (s: Status) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="status-menu">
      <button className="status-btn" onClick={() => setOpen((o) => !o)}>
        <span className="dot-status inline" style={{ background: STATUS_COLORS[status] }} />
        <span className="hide-sm">{STATUS_LABELS[status]}</span> ▾
      </button>
      {open && (
        <div className="popup up">
          {(Object.keys(STATUS_LABELS) as Status[]).map((s) => (
            <button
              key={s}
              className={`popup-item ${s === status ? "sel" : ""}`}
              onClick={() => { onChange(s); setOpen(false); }}
            >
              <span className="dot-status inline" style={{ background: STATUS_COLORS[s] }} />
              <div>
                <div>{STATUS_LABELS[s]}</div>
                <small>{HELP[s]}</small>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
