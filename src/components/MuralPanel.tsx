import { useState } from "react";
import { MURAL_COLORS, isSafeUrl } from "../office/engine";
import type { MuralItem } from "../office/types";

interface Props {
  items: MuralItem[];
  boards: { id: string; name: string }[];
  board: string;
  onBoard: (id: string) => void;
  onAdd: (title: string, url: string, color: string) => boolean;
  onRemove: (id: string) => void;
  onClose: () => void;
}

/** Mural da equipe: links mais usados (abrem numa aba nova) e recados. Todo mundo vê e cadastra. */
export function MuralPanel({ items, boards, board, onBoard, onAdd, onRemove, onClose }: Props) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [color, setColor] = useState(MURAL_COLORS[0]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");

  const fixedUrl = url.trim() && !/^https?:\/\//i.test(url.trim()) ? "https://" + url.trim() : url.trim();
  const shown = items.filter((i) => (i.board ?? "mural") === board).filter((i) => (i.title + " " + i.url).toLowerCase().includes(filter.toLowerCase()));

  function add() {
    if (!title.trim()) return setError("Dê um nome pro link ou recado.");
    if (fixedUrl && !isSafeUrl(fixedUrl)) return setError("O link precisa começar com https://");
    if (onAdd(title, fixedUrl, color)) {
      setTitle("");
      setUrl("");
      setError("");
    }
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide-modal mural-modal" onClick={(e) => e.stopPropagation()}>
        <div className="board-head">
          <h3>📌 Links e recados da equipe</h3>
          <button className="x" onClick={onClose}>×</button>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "4px 0 8px" }}>
          {boards.map((b) => (
            <button key={b.id} className={b.id === board ? "primary" : "ghost"} onClick={() => onBoard(b.id)}>
              {b.name.replace("Mural d", "D")}
            </button>
          ))}
        </div>

        {items.length > 6 && (
          <input className="mural-search" placeholder="🔎 Procurar…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        )}

        <div className="mural-grid">
          {shown.length === 0 && <div className="muted-text">Nenhum link ainda. Cadastre o primeiro aqui embaixo 👇</div>}
          {shown.map((it) => (
            <div key={it.id} className="mural-card" style={{ background: it.color }}>
              <button className="mural-del" title="Apagar" onClick={() => confirm(`Apagar "${it.title}" do mural?`) && onRemove(it.id)}>×</button>
              {it.url ? (
                <a href={it.url} target="_blank" rel="noopener noreferrer">
                  <b>🔗 {it.title}</b>
                  <span>{it.url.replace(/^https?:\/\//, "").slice(0, 40)}</span>
                </a>
              ) : (
                <div><b>📝 {it.title}</b></div>
              )}
              <small>por {it.by}</small>
            </div>
          ))}
        </div>

        <div className="mural-form">
          <label>Cadastrar novo</label>
          <input value={title} maxLength={60} placeholder="Nome (ex.: Sistema de chamados)" onChange={(e) => { setTitle(e.target.value); setError(""); }} />
          <input value={url} maxLength={400} inputMode="url" placeholder="Link (opcional — sem link vira recado)" onChange={(e) => { setUrl(e.target.value); setError(""); }} onKeyDown={(e) => e.key === "Enter" && add()} />
          <div className="swatches">
            {MURAL_COLORS.map((c) => (
              <button key={c} className={`swatch ${c === color ? "sel" : ""}`} style={{ background: c }} onClick={() => setColor(c)} />
            ))}
            <button className="primary add-btn" onClick={add}>＋ Pregar no mural</button>
          </div>
          {error && <div className="error">{error}</div>}
        </div>
      </div>
    </div>
  );
}
