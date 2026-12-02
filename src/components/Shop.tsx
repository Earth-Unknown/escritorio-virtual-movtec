import { DeskPreview } from "./DeskPreview";
import { useEffect, useRef, useState } from "react";
import { CHAIRS, DECOR_COLORS, MAX_ITEMS, SHOP_ITEMS, type ChairKind, type DeskDecor } from "../office/decor";
import { chairSprite, decorationSprite, spriteUrl, waitForSprites } from "../office/pixelSprites";
import { paintDeskChair } from "../office/deskSprite";
import { DESKS } from "../office/world";
import { teamName } from "../config";
import type { TeamId } from "../config";

function ChairIcon({ chair, color, executive }: { chair: ChairKind; color: string; executive: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    let active = true;
    void waitForSprites([chairSprite(chair), executive ? "executive-chair" : "office-chair-back"]).then(() => {
      if (!active) return;
      ctx.clearRect(0, 0, 32, 32);
      ctx.imageSmoothingEnabled = false;
      paintDeskChair(ctx, chair, 16, 31, executive, color);
    });
    return () => { active = false; };
  }, [chair, color, executive]);
  return <canvas ref={ref} width={32} height={32} className="shop-sprite" aria-hidden="true" />;
}

interface Props {
  myTeam: TeamId;
  myDesk: DeskDecor | null;
  owners: Record<string, string>;
  onClaim: (deskId: string) => boolean;
  onAdd:()=>string;
  onRelease: () => void;
  onAssign: (deskId: string, name: string) => string;
  onReleaseDesk: (deskId: string) => void;
  names: string[];
  onChange: (patch: Partial<Pick<DeskDecor, "screens" | "laptop" | "chair" | "color" | "items" | "plate">>) => void;
  onFocus: (deskId: string) => void;
  onClose: () => void;
}

/** Lojinha: pega uma mesa da sua equipe e monta do seu jeito. Só a sua mesa muda. */
export function Shop({ myTeam, myDesk, owners, onClaim, onAdd, onRelease, onAssign, onReleaseDesk, names, onChange, onFocus, onClose }: Props) {
  const [tab, setTab] = useState<"mesa" | "itens" | "cadeira">("itens");
  const mine = DESKS.filter((d) => d.team === myTeam||d.zoneId==="flex");
  const [addMessage,setAddMessage]=useState("");
  const [picking, setPicking] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [resDesk, setResDesk] = useState("");
  const [resName, setResName] = useState("");
  const [resMsg, setResMsg] = useState("");

  const executive = DESKS.some(d => d.id === myDesk?.deskId && d.team === "chefes");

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
        <button className="x" aria-label="Fechar lojinha" onClick={onClose}>×</button>
      </div>

      {!myDesk || picking ? (
        <>
          <p className="muted-text" style={{ margin: "4px 0 8px" }}>
            Escolha uma mesa da equipe {teamName(myTeam)} ou crie uma estação na sala de expansão.
          </p>
          <button className="primary" onClick={()=>setAddMessage(onAdd())}>＋ Adicionar mesa na expansão</button>
          {addMessage&&<p role="status">{addMessage}</p>}
          <div className="shop-desks">
            {mine.length === 0 && <div className="muted-text">Sua equipe não tem mesa de trabalho.</div>}
            {mine.map((d) => {
              const owner = owners[d.id];
              const mineNow = d.id === myDesk?.deskId;
              return (
                <div key={d.id} className={owner && !mineNow ? "desk-card taken" : "desk-card"}>
                  <b>{d.zoneId==="flex"?"Expansão":"Mesa"} {d.n}</b>
                  <span>{mineNow ? "sua mesa atual" : owner ? `de ${owner}` : "livre"}</span>
                  <div className="desk-actions">
                    <button onClick={() => onFocus(d.id)}>👁 Ver</button>
                    {!owner && <button className="primary" onClick={() => { if (confirm === "take:" + d.id) { if (onClaim(d.id)) { onFocus(d.id); setPicking(false); } setConfirm(null); } else setConfirm("take:" + d.id); }}>
                      {confirm === "take:" + d.id ? (myDesk ? "Confirmar: trocar pra esta" : "Confirmar") : "Pegar"}
                    </button>}
                    {owner && !mineNow && <button onClick={() => { if (confirm === "free:" + d.id) { onReleaseDesk(d.id); setConfirm(null); } else setConfirm("free:" + d.id); }}>
                      {confirm === "free:" + d.id ? `Confirmar: tirar nome de ${owner}` : "Tirar o nome"}
                    </button>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="shop-body">
            <label>Reservar uma mesa livre pra outra pessoa</label>
            <select value={resDesk} onChange={e => setResDesk(e.target.value)}>
              <option value="">Escolha a mesa…</option>
              {mine.filter(d => !owners[d.id]).map(d => <option key={d.id} value={d.id}>{d.zoneId==="flex"?"Expansão":"Mesa"} {d.n}</option>)}
            </select>
            <input list="shop-names" value={resName} placeholder="Nome da pessoa" maxLength={20} onChange={e => setResName(e.target.value)} />
            <datalist id="shop-names">{names.map(n => <option key={n} value={n} />)}</datalist>
            <button onClick={() => setResMsg(onAssign(resDesk, resName))}>Reservar pra ela</button>
            {resMsg && <p role="status">{resMsg}</p>}
          </div>
          {myDesk && <div className="modal-actions"><button onClick={() => setPicking(false)}>← Voltar pra minha mesa</button></div>}
        </>
      ) : (
        <>
          <div className="shop-switch">
            <span>Mesa {DESKS.find(d => d.id === myDesk.deskId)?.n}</span>
            <button onClick={() => setPicking(true)}>🔁 Trocar de mesa</button>
          </div>
          <DeskPreview decor={myDesk} executive={executive} />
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
              <label>Plaquinha com o nome na mesa</label>
              <input value={myDesk.plate ?? myDesk.ownerName} maxLength={20} placeholder="Texto da plaquinha" onChange={e => onChange({ plate: e.target.value })} />
              <div className="stepper">
                <button onClick={() => onChange({ plate: "" })}>Sem plaquinha</button>
                <button onClick={() => onChange({ plate: undefined })}>Usar meu nome</button>
              </div>
              <label>Cor do tapete de mesa</label>
              <div className="swatches">
                {DECOR_COLORS.map((c) => (
                  <button key={c} className={myDesk.color === c ? "on" : ""} style={{ background: c }} onClick={() => onChange({ color: c })} aria-label={c} />
                ))}
              </div>
            </div>
          )}

          {tab === "itens" && (
            <div className="shop-body">
              <label aria-live="polite">Enfeites ({myDesk.items.length}/{MAX_ITEMS}){myDesk.items.length === MAX_ITEMS && " · Remova um para trocar"}</label>
              <div className="shop-items">
                {SHOP_ITEMS.map((it) => {
                  const on = myDesk.items.includes(it.id);
                  const full = !on && myDesk.items.length >= MAX_ITEMS;
                  return (
                    <button key={it.id} className={`item ${on ? "on" : ""}`} aria-pressed={on} disabled={full} onClick={() => toggleItem(it.id)}>
                      <img className="shop-sprite" src={spriteUrl(decorationSprite(it.id))} alt="" />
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
                    <ChairIcon chair={c.id} color={myDesk.color} executive={executive} />
                    <small>{c.name}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button onClick={() => { if (confirm === "release") { onRelease(); setConfirm(null); } else setConfirm("release"); }}>{confirm === "release" ? "Confirmar: liberar minha mesa" : "Liberar mesa"}</button>
            <button className="primary" onClick={onClose}>Pronto ✓</button>
          </div>
        </>
      )}
    </div>
  );
}
