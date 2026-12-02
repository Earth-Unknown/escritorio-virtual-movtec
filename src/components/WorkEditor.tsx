import { useState } from "react";
import { COMPANIES, DAY_LABELS, WHERE_LABELS, type WorkInfo, type WorkWhere } from "../office/work";

interface Props {
  work?: WorkInfo;
  onSave: (w: WorkInfo) => void;
  onClose: () => void;
}

/** Meu perfil de trabalho: onde estou, empresa, cargo e escala. Aparece pra todos ao tocar no meu boneco. */
export function WorkEditor({ work, onSave, onClose }: Props) {
  const [where, setWhere] = useState<WorkWhere>(work?.where ?? "escritorio");
  const [company, setCompany] = useState(work?.company ?? "");
  const [role, setRole] = useState(work?.role ?? "");
  const [days, setDays] = useState<number[]>(work?.days ?? [1, 2, 3, 4, 5]);
  const [from, setFrom] = useState(work?.from ?? "08:00");
  const [to, setTo] = useState(work?.to ?? "17:00");
  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>🪪 Meu perfil de trabalho</h3>
        <p className="muted-text">Todo mundo vê isso ao tocar no seu boneco.</p>
        <label>Onde você está trabalhando</label>
        <div className="work-where">
          {(Object.keys(WHERE_LABELS) as WorkWhere[]).map((k) => (
            <button key={k} className={where === k ? "on" : ""} aria-pressed={where === k} onClick={() => setWhere(k)}>{WHERE_LABELS[k]}</button>
          ))}
        </div>
        {where === "cliente" && (
          <>
            <label>Em qual empresa</label>
            <select value={COMPANIES.includes(company) ? company : company ? "__outra" : ""} onChange={(e) => setCompany(e.target.value === "__outra" ? " " : e.target.value)}>
              <option value="">Escolha a empresa…</option>
              {COMPANIES.map((c) => <option key={c} value={c}>{c}</option>)}
              <option value="__outra">Outra empresa…</option>
            </select>
            {company && !COMPANIES.includes(company) && (
              <input value={company.trim() ? company : ""} maxLength={30} placeholder="Nome da empresa" onChange={(e) => setCompany(e.target.value || " ")} />
            )}
          </>
        )}
        <label>Cargo / função (opcional)</label>
        <input value={role} maxLength={30} placeholder="Ex.: Analista de suporte" onChange={(e) => setRole(e.target.value)} />
        <label>Escala (dias)</label>
        <div className="work-days">
          {DAY_LABELS.map((n, d) => (
            <button key={n} className={days.includes(d) ? "on" : ""} aria-pressed={days.includes(d)} onClick={() => toggle(d)}>{n}</button>
          ))}
        </div>
        <label>Horário</label>
        <div className="work-hours">
          <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span>até</span>
          <input type="time" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="modal-actions">
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" onClick={() => { onSave({ where, company: where === "cliente" ? company : undefined, role, days, from, to }); onClose(); }}>Salvar</button>
        </div>
      </div>
    </div>
  );
}
