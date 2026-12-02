import { DeskPreview } from "./DeskPreview";
import { useEffect, useRef, useState } from "react";
import { CHAIRS, DECOR_COLORS, MAX_ITEMS, SHOP_ITEMS, type ChairKind, type DeskDecor } from "../office/decor";
import { chairSprite, decorationSprite, spriteUrl, waitForSprites } from "../office/pixelSprites";
import { paintDeskChair } from "../office/deskSprite";
import { DESKS } from "../office/world";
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
  /** mesa tocada no mapa (null = abrir a minha / a lista) */
  viewDeskId: string | null;
  decorOf: (deskId: string) => DeskDecor | null;
  owners: Record<string, string>;
  onClaim: (deskId: string) => boolean;
  onAdd: () => string;
  onRelease: () => void;
  onAssign: (deskId: string, name: string) => string;
  onReleaseDesk: (deskId: string) => void;
  names: string[];
  onChange: (patch: Partial<Pick<DeskDecor, "screens" | "laptop" | "chair" | "color" | "items" | "plate">>) => void;
  onFocus: (deskId: string) => void;
  onClose: () => void;
}

const deskName = (d: { zoneId: string; n: number }) => (d.zoneId === "flex" ? "Expansão " : "Mesa ") + d.n;

/** Lojinha: toque numa mesa no mapa. Na sua, personalize; em mesa livre, pegue; na de outra pessoa, só veja. */
export function Shop({ myTeam, myDesk, viewDeskId, decorOf, owners, onClaim, onAdd, onRelease, onAssign, onReleaseDesk, names, onChange, onFocus, onClose }: Props) {
  const [tab, setTab] = useState<"mesa" | "itens" | "cadeira">("itens");
  const [viewId, setViewId] = useState<string | null>(viewDeskId ?? myDesk?.deskId ?? null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [resName, setResName] = useState("");
  const mine = DESKS.filter((d) => d.team === myTeam || d.zoneId === "flex");

  const open = (id: string) => { setViewId(id); setConfirm(null); setMsg(""); setResName(""); onFocus(id); };
  const desk = viewId ? DESKS.find((d) => d.id === viewId) : undefined;
  const isMine = !!desk && desk.id === myDesk?.deskId;
  const decor = desk ? (isMine ? myDesk! : decorOf(desk.id)) : null;
  const owner = desk ? owners[desk.id] : undefined;
  const executive = desk?.team === "chefes";

  const toggleItem = (id: string) => {
    if (!myDesk) return;
    const has = myDesk.items.includes(id);
    if (!has && myDesk.items.length >= MAX_ITEMS) return;
    onChange({ items: has ? myDesk.items.filter((i) => i !== id) : [...myDesk.items, id] });
  };

  return (
    <div className="shop-sheet">
      <div className="board-head">
        <h3>🛍️ {desk && decor ? `${deskName(desk)}${owner ? " · " + owner : ""}` : "Mesas"}</h3>
        <button className="x" aria-label="Fechar lojinha" onClick={onClose}>×</button>
      </div>

      {!desk || !decor ? (
        <>
          <p className="muted-text" style={{ margin: "4px 0 8px" }}>
            Dica: toque numa mesa no mapa pra abrir. Ou escolha aqui:
          </p>
          <div className="desk-list">
            {mine.map((d) => (
              <button key={d.id} className="desk-row" onClick={() => open(d.id)}>
                <b>{deskName(d)}</b>
                <span>{d.id === myDesk?.deskId ? "sua mesa" : owners[d.id] ? `de ${owners[d.id]}` : "livre"}</span>
              </button>
            ))}
          </div>
          <button onClick={() => setMsg(onAdd())}>＋ Adicionar mesa na expansão</button>
          {msg && <p role="status">{msg}</p>}
        </>
      ) : (
        <>
          <DeskPreview decor={decor} executive={executive} />

          {isMine && (
            <>
              <div className="shop-tabs">
                <button className={tab === "mesa" ? "on" : ""} onClick={() => setTab("mesa")}>🖥️ Mesa</button>
                <button className={tab === "itens" ? "on" : ""} onClick={() => setTab("itens")}>🎄 Enfeites</button>
                <button className={tab === "cadeira" ? "on" : ""} onClick={() => setTab("cadeira")}>💺 Cadeira</button>
              </div>

              {tab === "mesa" && (
                <div className="shop-body">
                  <label>Plaquinha com o nome</label>
                  <input value={myDesk!.plate ?? myDesk!.ownerName} maxLength={20} placeholder="Texto da plaquinha" onChange={e => onChange({ plate: e.target.value })} />
                  <div className="plate-actions">
                    <button onClick={() => onChange({ plate: "" })}>Sem plaquinha</button>
                    <button onClick={() => onChange({ plate: undefined })}>Usar meu nome</button>
                  </div>
                  <label>Monitores</label>
                  <div className="stepper">
                    <button disabled={myDesk!.screens <= 0} onClick={() => onChange({ screens: myDesk!.screens - 1 })}>−</button>
                    <b>{myDesk!.screens}</b>
                    <button disabled={myDesk!.screens >= 4} onClick={() => onChange({ screens: myDesk!.screens + 1 })}>＋</button>
                  </div>
                  <label>Notebook</label>
                  <button className={`chip ${myDesk!.laptop ? "on" : ""}`} onClick={() => onChange({ laptop: !myDesk!.laptop })}>
                    💻 {myDesk!.laptop ? "Na mesa" : "Sem notebook"}
                  </button>
                  <label>Cor do tapete de mesa</label>
                  <div className="swatches">
                    {DECOR_COLORS.map((c) => (
                      <button key={c} className={myDesk!.color === c ? "on" : ""} style={{ background: c }} onClick={() => onChange({ color: c })} aria-label={c} />
                    ))}
                  </div>
                </div>
              )}

              {tab === "itens" && (
                <div className="shop-body">
                  <label aria-live="polite">Enfeites ({myDesk!.items.length}/{MAX_ITEMS}){myDesk!.items.length === MAX_ITEMS && " · toque num marcado pra tirar"}</label>
                  <div className="shop-items">
                    {SHOP_ITEMS.map((it) => {
                      const on = myDesk!.items.includes(it.id);
                      const full = !on && myDesk!.items.length >= MAX_ITEMS;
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
                  <div className="shop-items">
                    {CHAIRS.map((c) => (
                      <button key={c.id} className={`item ${myDesk!.chair === c.id ? "on" : ""}`} onClick={() => onChange({ chair: c.id })}>
                        <ChairIcon chair={c.id} color={myDesk!.color} executive={executive} />
                        <small>{c.name}</small>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="modal-actions">
                <button onClick={() => { if (confirm === "release") { onRelease(); setConfirm(null); setViewId(null); } else setConfirm("release"); }}>
                  {confirm === "release" ? "Confirmar: liberar minha mesa" : "Liberar mesa"}
                </button>
                <button className="primary" onClick={onClose}>Pronto ✓</button>
              </div>
            </>
          )}

          {!isMine && owner && (
            <div className="shop-body">
              <p>Mesa de <b>{owner}</b>. Só ela personaliza.</p>
              <button onClick={() => { if (confirm === "free") { onReleaseDesk(desk.id); setConfirm(null); } else setConfirm("free"); }}>
                {confirm === "free" ? `Confirmar: tirar o nome de ${owner}` : "Tirar o nome desta mesa"}
              </button>
            </div>
          )}

          {!isMine && !owner && (
            <div className="shop-body">
              <p>Mesa livre.</p>
              {desk.team === myTeam || desk.zoneId === "flex" ? (
                <button className="primary" onClick={() => {
                  if (!myDesk || confirm === "take") { if (onClaim(desk.id)) { setConfirm(null); setMsg("Mesa sua! Agora personalize."); } }
                  else setConfirm("take");
                }}>
                  {confirm === "take" ? "Confirmar: soltar a minha e pegar esta" : "Pegar esta mesa"}
                </button>
              ) : <p className="muted-text">É de outra equipe.</p>}
              <label>Ou reservar pra outra pessoa</label>
              <input list="shop-names" value={resName} placeholder="Nome da pessoa" maxLength={20} onChange={e => setResName(e.target.value)} />
              <datalist id="shop-names">{names.map(n => <option key={n} value={n} />)}</datalist>
              <button onClick={() => setMsg(onAssign(desk.id, resName))}>Reservar pra ela</button>
              {msg && <p role="status">{msg}</p>}
            </div>
          )}

          <div className="modal-actions"><button onClick={() => { setViewId(null); setConfirm(null); setMsg(""); }}>← Todas as mesas</button></div>
        </>
      )}
    </div>
  );
}
