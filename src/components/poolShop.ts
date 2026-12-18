/** Moedas, tacos e melhorias da sinuca. Salvo no navegador, por nome de jogador. */
export type Stat = "f" | "v" | "a";
export type CueStyle = "plain" | "rings" | "dots" | "glow" | "scale" | "gold";
export interface CueDef { id: string; name: string; price: number; color: string; accent: string; style: CueStyle; base: Record<Stat, number>; desc: string }
export const STAT_LABEL: Record<Stat, string> = { f: "Força", v: "Velocidade", a: "Agilidade" };
export const STAT_HELP: Record<Stat, string> = {
  f: "tacada mais potente",
  v: "chega na força máxima puxando menos",
  a: "efeito na bola mais forte",
};
export const MAX_UP = 5;

export const CUES: CueDef[] = [
  { id: "madeira", name: "Taco de Madeira", price: 0, color: "#d6b27a", accent: "#8a5a2b", style: "plain", base: { f: 0, v: 0, a: 0 }, desc: "O básico do escritório." },
  { id: "bambu", name: "Taco de Bambu", price: 150, color: "#c9d77a", accent: "#6f8a2a", style: "rings", base: { f: 1, v: 0, a: 1 }, desc: "Leve e ágil." },
  { id: "carbono", name: "Fibra de Carbono", price: 400, color: "#4a4a58", accent: "#e8e8f0", style: "dots", base: { f: 2, v: 1, a: 1 }, desc: "Rígido e rápido." },
  { id: "cobra", name: "Taco Cobra", price: 750, color: "#5fbf4a", accent: "#e83fa0", style: "scale", base: { f: 2, v: 2, a: 3 }, desc: "Efeito de sobra." },
  { id: "titanio", name: "Titânio", price: 1200, color: "#a9c0d6", accent: "#34506b", style: "rings", base: { f: 3, v: 3, a: 2 }, desc: "Equilibrado de verdade." },
  { id: "raio", name: "Raio Azul", price: 2200, color: "#5fe3ff", accent: "#ffffff", style: "glow", base: { f: 3, v: 4, a: 3 }, desc: "Brilha no escuro." },
  { id: "dragao", name: "Taco Dragão", price: 3600, color: "#d6313b", accent: "#ffcf5a", style: "scale", base: { f: 4, v: 3, a: 4 }, desc: "Esquenta a mesa." },
  { id: "elfico", name: "Taco Élfico", price: 5500, color: "#f3e9c6", accent: "#d9a441", style: "gold", base: { f: 4, v: 4, a: 5 }, desc: "Entalhes dourados." },
  { id: "lendario", name: "Taco Lendário", price: 8000, color: "#f5c542", accent: "#7a1f9e", style: "gold", base: { f: 5, v: 5, a: 5 }, desc: "Só os melhores." },
];

export interface PoolSave { coins: number; owned: string[]; equipped: string; up: Record<string, Record<Stat, number>>; streak?: number; dayWin?: string }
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

const today = () => new Date().toISOString().slice(0, 10);
/** Fecha uma partida online: calcula e grava as moedas. */
export function settle(name: string, won: boolean, balls: number): { gain: number; parts: string[]; save: PoolSave } {
  const sv = loadSave(name);
  const parts: string[] = [];
  let gain = won ? 120 : 30;
  parts.push(`${won ? "vitória" : "participação"} ${gain}`);
  if (balls) { gain += balls * 8; parts.push(`${balls} bola${balls > 1 ? "s" : ""} ${balls * 8}`); }
  if (won) {
    sv.streak = (sv.streak ?? 0) + 1;
    if (sv.streak > 1) { const b = Math.min(100, (sv.streak - 1) * 20); gain += b; parts.push(`${sv.streak} vitórias seguidas ${b}`); }
    if (sv.dayWin !== today()) { sv.dayWin = today(); gain += 150; parts.push("1ª vitória do dia 150"); }
  } else sv.streak = 0;
  sv.coins += gain;
  writeSave(name, sv);
  return { gain, parts, save: sv };
}
