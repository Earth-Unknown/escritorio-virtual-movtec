/** Moedas, tacos e melhorias da sinuca. Salvo no navegador, por nome de jogador. */
export type Stat = "f" | "v" | "a";
export interface CueDef { id: string; name: string; price: number; color: string; base: Record<Stat, number>; desc: string }
export const STAT_LABEL: Record<Stat, string> = { f: "Força", v: "Velocidade", a: "Agilidade" };
export const STAT_HELP: Record<Stat, string> = {
  f: "tacada mais potente",
  v: "chega na força máxima puxando menos",
  a: "efeito na bola mais forte",
};
export const MAX_UP = 5;

export const CUES: CueDef[] = [
  { id: "madeira", name: "Taco de Madeira", price: 0, color: "#d6b27a", base: { f: 0, v: 0, a: 0 }, desc: "O básico do escritório." },
  { id: "bambu", name: "Taco de Bambu", price: 150, color: "#c9d77a", base: { f: 1, v: 0, a: 1 }, desc: "Leve e ágil." },
  { id: "carbono", name: "Fibra de Carbono", price: 400, color: "#3a3a46", base: { f: 2, v: 1, a: 1 }, desc: "Rígido e rápido." },
  { id: "titanio", name: "Titânio", price: 900, color: "#a9c0d6", base: { f: 2, v: 2, a: 2 }, desc: "Equilibrado de verdade." },
  { id: "dragao", name: "Taco Dragão", price: 1800, color: "#d6313b", base: { f: 3, v: 3, a: 2 }, desc: "Esquenta a mesa." },
  { id: "lendario", name: "Taco Lendário", price: 3500, color: "#f5c542", base: { f: 4, v: 4, a: 4 }, desc: "Dourado. Só os melhores." },
];

export interface PoolSave { coins: number; owned: string[]; equipped: string; up: Record<string, Record<Stat, number>> }
const fresh = (): PoolSave => ({ coins: 0, owned: ["madeira"], equipped: "madeira", up: {} });
const key = (name: string) => `movtec-taco-${name.trim().toLowerCase()}`;

export function loadSave(name: string): PoolSave {
  try {
    const raw = JSON.parse(localStorage.getItem(key(name)) || "null") as Partial<PoolSave> | null;
    if (!raw) return fresh();
    const owned = Array.isArray(raw.owned) ? raw.owned.filter((id) => CUES.some((c) => c.id === id)) : [];
    if (!owned.includes("madeira")) owned.unshift("madeira");
    return { coins: Math.max(0, Math.floor(Number(raw.coins) || 0)), owned, equipped: owned.includes(String(raw.equipped)) ? String(raw.equipped) : "madeira", up: raw.up && typeof raw.up === "object" ? raw.up : {} };
  } catch { return fresh(); }
}
export function writeSave(name: string, s: PoolSave) { try { localStorage.setItem(key(name), JSON.stringify(s)); } catch { /* sem storage */ } }
export function addCoins(name: string, n: number): PoolSave { const s = loadSave(name); s.coins += Math.max(0, Math.floor(n)); writeSave(name, s); return s; }

export const cueOf = (id: string) => CUES.find((c) => c.id === id) ?? CUES[0];
export const upOf = (s: PoolSave, id: string): Record<Stat, number> => { const u = s.up[id]; return { f: u?.f ?? 0, v: u?.v ?? 0, a: u?.a ?? 0 }; };
export function levels(s: PoolSave, id = s.equipped): Record<Stat, number> {
  const c = cueOf(id), u = upOf(s, id);
  return { f: c.base.f + u.f, v: c.base.v + u.v, a: c.base.a + u.a };
}
export const upgradeCost = (lvlUp: number) => 60 * (lvlUp + 1);
/** Efeitos no jogo. */
export function effects(s: PoolSave) {
  const l = levels(s);
  return { power: 1 + .07 * l.f, pull: Math.max(.4, 1 - .06 * l.v), spin: 1 + .15 * l.a, color: cueOf(s.equipped).color };
}
