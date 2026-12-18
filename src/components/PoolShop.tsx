import { useState } from "react";
import { createPortal } from "react-dom";
import { CUES, MAX_UP, STAT_HELP, STAT_LABEL, loadSave, levels, upOf, upgradeCost, writeSave, type CueDef, type PoolSave, type Stat } from "./poolShop";

export const Coin = () => <i className="coin" aria-hidden />;

/** Desenho horizontal do taco (ponta à direita). */
export function CueArt({ cue }: { cue: CueDef }) {
  const id = `cg-${cue.id}`;
  return (
    <svg className="pool-cue-art" viewBox="0 0 320 16" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#1b1109" /><stop offset=".32" stopColor="#2c1b0e" />
          <stop offset=".33" stopColor={cue.accent} /><stop offset=".36" stopColor={cue.color} /><stop offset="1" stopColor={cue.color} />
        </linearGradient>
        {cue.style === "glow" && <filter id={`${id}-f`}><feGaussianBlur stdDeviation="2.2" /></filter>}
      </defs>
      {cue.style === "glow" && <rect x="110" y="4" width="204" height="8" rx="4" fill={cue.color} filter={`url(#${id}-f)`} opacity=".9" />}
      <path d="M2 4 L304 6.2 L304 9.8 L2 12 Z" fill={`url(#${id})`} />
      <rect x="304" y="6.2" width="10" height="3.6" rx="1.8" fill="#8fd8ff" />
      <rect x="2" y="4" width="22" height="8" rx="3" fill="#0e0905" />
      {cue.style === "rings" && [70, 110, 150].map((x) => <rect key={x} x={x} y={x < 100 ? 4.7 : 5} width="5" height={x < 100 ? 6.6 : 6} fill={cue.accent} />)}
      {cue.style === "dots" && Array.from({ length: 9 }, (_, i) => <circle key={i} cx={50 + i * 14} cy="8" r="1.6" fill={cue.accent} />)}
      {cue.style === "scale" && Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${60 + i * 17} 5.2 l6 2.8 l-6 2.8 z`} fill={cue.accent} opacity=".85" />)}
      {cue.style === "gold" && <>
        {[48, 118, 188].map((x) => <rect key={x} x={x} y="4.6" width="7" height="6.8" fill={cue.accent} />)}
        {Array.from({ length: 8 }, (_, i) => <circle key={i} cx={64 + i * 8} cy="8" r="1.4" fill={cue.accent} />)}
      </>}
    </svg>
  );
}

const Segs = ({ n }: { n: number }) => <div className="pool-segs">{Array.from({ length: MAX_UP + 5 }, (_, i) => <i key={i} className={i < n ? "on" : ""} />)}</div>;

export function PoolShop({ name, back }: { name: string; back: () => void }) {
  const [save, setSave] = useState<PoolSave>(() => loadSave(name));
  const [note, setNote] = useState("");
  const commit = (s: PoolSave) => { writeSave(name, s); setSave({ ...s }); };
  const buy = (c: CueDef) => {
    if (save.coins < c.price) { setNote("Moedas insuficientes."); return; }
    commit({ ...save, coins: save.coins - c.price, owned: [...save.owned, c.id], equipped: c.id }); setNote(`${c.name} comprado e equipado!`);
  };
  const up = (id: string, st: Stat) => {
    const u = upOf(save, id), cost = upgradeCost(u[st]);
    if (u[st] >= MAX_UP) return;
    if (save.coins < cost) { setNote("Moedas insuficientes."); return; }
    commit({ ...save, coins: save.coins - cost, up: { ...save.up, [id]: { ...u, [st]: u[st] + 1 } } }); setNote(`${STAT_LABEL[st]} melhorada!`);
  };
  return createPortal(
    <div className="pool-shopwin"><div className="pool-shop">
      <div className="pool-shop-head"><button className="pool-back" onClick={back}>← Voltar</button><strong>Loja de tacos</strong><span className="pool-coins"><Coin /> {save.coins}</span></div>
      <small>Vitória 120 · participação 30 · +8 por bola · sequência de vitórias · 1ª vitória do dia +150</small>
      {note && <small className="pool-shop-note">{note}</small>}
      <div className="pool-shop-list">
        {CUES.map((c) => {
          const owned = save.owned.includes(c.id), eq = save.equipped === c.id, l = levels(save, c.id), u = upOf(save, c.id);
          return (
            <div key={c.id} className={`pool-cue${eq ? " eq" : ""}`}>
              <div className="pool-cue-top">
                <b>{c.name}</b>
                {!owned && <span className="pool-price"><Coin /> {c.price}</span>}
                {owned && !eq && <button className="pool-use" onClick={() => commit({ ...save, equipped: c.id })}>Usar</button>}
                {eq && <em>✔ Equipado</em>}
              </div>
              <div className="pool-cue-row">
                <div className="pool-cue-art-wrap"><CueArt cue={c} /></div>
                {!owned && <button className="pool-buy" onClick={() => buy(c)} disabled={save.coins < c.price}>Comprar</button>}
              </div>
              <div className="pool-stats">
                {(Object.keys(STAT_LABEL) as Stat[]).map((st) => (
                  <div key={st} className="pool-stat" title={STAT_HELP[st]}>
                    <span>{STAT_LABEL[st]}</span>
                    <Segs n={l[st]} />
                    {owned && <button disabled={u[st] >= MAX_UP || save.coins < upgradeCost(u[st])} onClick={() => up(c.id, st)}>{u[st] >= MAX_UP ? "MAX" : <><Coin />{upgradeCost(u[st])}</>}</button>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div></div>,
    document.body,
  );
}
