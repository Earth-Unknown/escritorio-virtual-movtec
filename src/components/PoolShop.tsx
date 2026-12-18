import { useState } from "react";
import { CUES, MAX_UP, STAT_HELP, STAT_LABEL, loadSave, levels, upOf, upgradeCost, writeSave, type PoolSave, type Stat } from "./poolShop";

export function PoolShop({ name, back }: { name: string; back: () => void }) {
  const [save, setSave] = useState<PoolSave>(() => loadSave(name));
  const [note, setNote] = useState("");
  const commit = (s: PoolSave) => { writeSave(name, s); setSave({ ...s }); };
  const buy = (id: string, price: number) => {
    if (save.coins < price) { setNote("Moedas insuficientes."); return; }
    commit({ ...save, coins: save.coins - price, owned: [...save.owned, id], equipped: id }); setNote("Taco comprado e equipado!");
  };
  const up = (id: string, st: Stat) => {
    const u = upOf(save, id), cost = upgradeCost(u[st]);
    if (u[st] >= MAX_UP) return;
    if (save.coins < cost) { setNote("Moedas insuficientes."); return; }
    commit({ ...save, coins: save.coins - cost, up: { ...save.up, [id]: { ...u, [st]: u[st] + 1 } } }); setNote(`${STAT_LABEL[st]} melhorada!`);
  };
  return (
    <div className="pool-shop">
      <strong>🛒 Loja de tacos · 🪙 {save.coins}</strong>
      <small>Ganhe moedas jogando contra outras pessoas: vitória 100, derrota 25, +5 por bola encaçapada.</small>
      {note && <small className="pool-shop-note">{note}</small>}
      <div className="pool-shop-list">
        {CUES.map((c) => {
          const owned = save.owned.includes(c.id), eq = save.equipped === c.id, l = levels(save, c.id), u = upOf(save, c.id);
          return (
            <div key={c.id} className={`pool-cue${eq ? " eq" : ""}`}>
              <div className="pool-cue-top">
                <span className="pool-cue-stick" style={{ background: `linear-gradient(90deg, #2a1a0e 0 30%, ${c.color} 30%)` }} />
                <div><b>{c.name}</b><small>{c.desc}</small></div>
                {!owned && <button onClick={() => buy(c.id, c.price)} disabled={save.coins < c.price}>🪙 {c.price}</button>}
                {owned && !eq && <button onClick={() => commit({ ...save, equipped: c.id })}>Equipar</button>}
                {eq && <em>Equipado</em>}
              </div>
              {(Object.keys(STAT_LABEL) as Stat[]).map((st) => (
                <div key={st} className="pool-stat" title={STAT_HELP[st]}>
                  <span>{STAT_LABEL[st]}</span>
                  <div className="pool-stat-bar"><div style={{ width: `${Math.min(100, l[st] / (MAX_UP + 4) * 100)}%` }} /></div>
                  <small>{l[st]}</small>
                  {owned && <button disabled={u[st] >= MAX_UP || save.coins < upgradeCost(u[st])} onClick={() => up(c.id, st)}>{u[st] >= MAX_UP ? "MAX" : `+ 🪙${upgradeCost(u[st])}`}</button>}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <button onClick={back}>← Voltar</button>
    </div>
  );
}
