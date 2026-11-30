import { useState } from "react";
import { CHAIRS, DECOR_COLORS, MAX_ITEMS, SHOP_ITEMS, type DeskDecor } from "../office/decor";
import { DESKS } from "../office/world";
import { teamName } from "../config";
import type { TeamId } from "../config";

interface Props {
  myTeam: TeamId;
  myDesk: DeskDecor | null;
  owners: Record<string, string>;
  onClaim: (deskId: string) => boolean;
  onRelease: () => void;
  onChange: (patch: Partial<Pick<DeskDecor, "screens" | "laptop" | "chair" | "color" | "items">>) => void;
  onFocus: (deskId: string) => void;
  onClose: () => void;
}

/** Lojinha: pega uma mesa da sua equipe e monta do seu jeito. Só a sua mesa muda. */
export function Shop({ myTeam, myDesk, owners, onClaim, onRelease, onChange, onFocus, onClose }: Props) {
  const [tab, setTab] = useState<"mesa" | "itens" | "cadeira">("mesa");
  const mine = DESKS.filter((d) => d.team === myTeam);

  const toggleItem = (id: string) => {
    if (!myDesk) return;
    const has = myDesk.items.includes(id);
    if (!has && myDesk.items.length >= MAX_ITEMS) return;
    onChange({ items: has ? myDesk.items.filter((i) => i !== id) : [...myDesk.items, id] });
  };

  return (
    <div className="shop-sheet">
      <div className="board-head">
        <h3>🛍️ Lojinha da mesa</h3>
        <button className="x" onClick={onClose}>×</button>
      </div>

      {!myDesk ? (
        <>
          <p className="muted-text" style={{ margin: "4px 0 8px" }}>
            Escolha a sua mesa na equipe {teamName(myTeam)}. Só você mexe nela, o resto do escritório ninguém altera.
          </p>
          <div className="shop-desks">
            {mine.length === 0 && <div className="muted-text">Sua equipe não tem mesa de trabalho.</div>}
            {mine.map((d) => {
              const owner = owners[d.id];
              return (
                <button
                  key={d.id}
                  className={owner ? "desk-card taken" : "desk-card"}
                  disabled={!!owner}
                  onClick={() => { if (onClaim(d.id)) onFocus(d.id); }}
                >
                  <b>Mesa {d.n}</b>
                  <span>{owner ? `de ${owner}` : "livre — pegar"}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="shop-tabs">
            <button className={tab === "mesa" ? "on" : ""} onClick={() => setTab("mesa")}>🖥️ Telas</button>
            <button className={tab === "itens" ? "on" : ""} onClick={() => setTab("itens")}>🎄 Enfeites</button>
            <button className={tab === "cadeira" ? "on" : ""} onClick={() => setTab("cadeira")}>💺 Cadeira</button>
          </div>

          {tab === "mesa" && (
            <div className="shop-body">
              <label>Monitores</label>
              <div className="stepper">
                <button disabled={myDesk.screens <= 0} onClick={() => onChange({ screens: myDesk.screens - 1 })}>−</button>
                <b>{myDesk.screens}</b>
                <button disabled={myDesk.screens >= 4} onClick={() => onChange({ screens: myDesk.screens + 1 })}>＋</button>
                <span className="muted-text">até 4 telas</span>
              </div>
              <label>Notebook</label>
              <button className={`chip ${myDesk.laptop ? "on" : ""}`} onClick={() => onChange({ laptop: !myDesk.laptop })}>
                💻 {myDesk.laptop ? "Na mesa" : "Sem notebook"}
              </button>
              <label>Cor da mesa</label>
              <div className="swatches">
                {DECOR_COLORS.map((c) => (
                  <button key={c} className={myDesk.color === c ? "on" : ""} style={{ background: c }} onClick={() => onChange({ color: c })} aria-label={c} />
                ))}
              </div>
            </div>
          )}

          {tab === "itens" && (
            <div className="shop-body">
              <label>Enfeites ({myDesk.items.length}/{MAX_ITEMS})</label>
              <div className="shop-items">
                {SHOP_ITEMS.map((it) => {
                  const on = myDesk.items.includes(it.id);
                  const full = !on && myDesk.items.length >= MAX_ITEMS;
                  return (
                    <button key={it.id} className={`item ${on ? "on" : ""}`} disabled={full} onClick={() => toggleItem(it.id)}>
                      <span>{it.emoji}</span>
                      <small>{it.name}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "cadeira" && (
            <div className="shop-body">
              <label>Cadeira</label>
              <div className="shop-items">
                {CHAIRS.map((c) => (
                  <button key={c.id} className={`item ${myDesk.chair === c.id ? "on" : ""}`} onClick={() => onChange({ chair: c.id })}>
                    <span>{c.emoji}</span>
                    <small>{c.name}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button onClick={() => { if (confirm("Liberar sua mesa? Ela volta ao padrão.")) onRelease(); }}>Liberar mesa</button>
            <button className="primary" onClick={onClose}>Pronto ✓</button>
          </div>
        </>
      )}
    </div>
  );
}
