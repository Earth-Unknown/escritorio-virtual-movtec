import { TILE, findPath, isBlocked } from "./world";
import type { Dir, Look, Point } from "./types";
import { dirt } from "./dirt";

/**
 * Equipe de limpeza (NPCs). Tudo é calculado pelo relógio, então todo mundo vê os
 * mesmos personagens nos mesmos lugares: rondas às 9h, 13h e 18h, visitas aleatórias
 * e chamadas quando o banheiro/copa ficam sujos.
 */
type Prop = "mop" | "broom" | "vacuum";
interface Seg { t0: number; t1: number; a: Point; b: Point; work: boolean; zone?: "banheiro" | "copa" }
interface Def {
  id: string; name: string; look: Look; prop: Prop; seed: number; offset: number;
  /** pontos onde para pra limpar (em tiles) */
  stops: [number, number, ("banheiro" | "copa")?][];
  speech: string[];
  tl?: { segs: Seg[]; total: number };
}

const WORK_MS = 13000, SPEED_NPC = 95; // px/s
const FIXED_HOURS = [9, 13, 18];
const BUCKET = 20 * 60 * 1000, RANDOM_CHANCE = .4;
const ENTRY_OUT: Point = { x: 67.5 * TILE, y: 13.5 * TILE };
const ENTRY_IN: Point = { x: 63.5 * TILE, y: 13.5 * TILE };

const base = { accColor: 0, glasses: 0, hat: 0, beard: 0, hairLength: 0, pants: 0, top: 4, shirt: 12 };
const DEFS: Def[] = [
  { id: "tia", name: "Dona Cida 🧹", prop: "mop", seed: 11, offset: 0,
    look: { ...base, body: "feminine", skin: 3, hair: 3, hairColor: 4, hat: 10, shirt: 5 },
    stops: [[35.5, 19.5, "copa"], [37.5, 20.5, "copa"], [41, 19.5, "copa"], [37, 24.5, "copa"], [40.5, 24.5, "copa"], [38.5, 18.5, "copa"],
      [63.5, 9.5, "banheiro"], [62.5, 8.5, "banheiro"], [63.5, 8.2, "banheiro"], [62.5, 10, "banheiro"]],
    speech: ["Cuidado, piso molhado!", "Bom dia, gente!", "Quem deixou café na pia?", "Já, já eu termino aqui!", "Com licença, minha filha!", "Esse banheiro hoje tá demais, hein…"] },
  { id: "tio1", name: "Seu Zé 🧹", prop: "mop", seed: 23, offset: 20000,
    look: { ...base, body: "masculine", skin: 1, hair: 4, hairColor: 0, beard: 2 },
    stops: [[11.5, 4], [15.5, 5], [13.5, 8.5], [21, 4], [24.5, 7], [22.5, 9], [30, 4], [35, 8], [40, 5], [37, 9]],
    speech: ["Com licença, doutor!", "Já já eu saio da sala.", "Hoje o chão tá limpinho!", "Bom dia!"] },
  { id: "tio2", name: "Seu Raimundo 🧹", prop: "broom", seed: 37, offset: 40000,
    look: { ...base, body: "masculine", skin: 4, hair: 5, hairColor: 6 },
    stops: [[3, 18], [7, 22], [4, 25], [14, 18], [20, 22], [16, 24], [27, 18], [30, 22], [28, 25]],
    speech: ["Passando a vassoura rapidinho!", "Cuidado com o pé!", "Quem fez essa bagunça?", "Tá quase acabando o expediente…"] },
  { id: "tio3", name: "Seu Antônio 🧹", prop: "vacuum", seed: 53, offset: 60000,
    look: { ...base, body: "masculine", skin: 2, hair: 0, hairColor: 4, glasses: 1, beard: 1 },
    stops: [[46, 3], [50, 6], [47, 9], [46, 18], [50, 22], [47, 24], [56, 4], [58, 8], [56, 6], [56, 18], [61, 22], [58, 24]],
    speech: ["Aspirando aqui, com licença!", "Ô, levanta o pé aí!", "Barulhento, mas rápido!", "Boa tarde, pessoal!"] },
];

function freeNear(p: Point): Point {
  if (!isBlocked(p.x, p.y)) return p;
  for (let r = 8; r <= 96; r += 8) for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, q = { x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) };
    if (!isBlocked(q.x, q.y)) return q;
  }
  return p;
}

function build(def: Def) {
  const segs: Seg[] = [];
  let t = 0, cur = ENTRY_OUT;
  const go = (to: Point) => {
    for (const p of findPath(cur, to)) {
      const dur = Math.hypot(p.x - cur.x, p.y - cur.y) / SPEED_NPC * 1000;
      if (dur > 0) { segs.push({ t0: t, t1: t + dur, a: cur, b: p, work: false }); t += dur; }
      cur = p;
    }
  };
  go(ENTRY_IN);
  for (const [sx, sy, zone] of def.stops) {
    go(freeNear({ x: sx * TILE, y: sy * TILE }));
    segs.push({ t0: t, t1: t + WORK_MS, a: cur, b: cur, work: true, zone });
    t += WORK_MS;
  }
  go(ENTRY_IN); go(ENTRY_OUT);
  return { segs, total: t };
}

const hash = (n: number) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

export interface NpcState {
  id: string; name: string; look: Look; x: number; y: number; dir: Dir; moving: boolean; working: boolean;
  prop: Prop; bubble: { text: string; until: number } | null;
}

export class Npcs {
  private calls: { npc: string; start: number }[] = [];
  private bubbles = new Map<string, { text: string; until: number }>();
  private dirt: Record<string, number> = {};

  /** Visita extra da tia (ou de outro) a partir de um instante combinado entre todos. */
  call(npc: string, start: number) {
    if (this.calls.some(c => c.npc === npc && Math.abs(c.start - start) < 120000)) return;
    this.calls.push({ npc, start });
    this.calls = this.calls.filter(c => Date.now() - c.start < 3600000);
  }
  /** Alguém usou o banheiro/a copa: depois de algumas vezes, a tia é chamada. */
  dirty(zone: string, at: number) {
    if (zone !== "banheiro" && zone !== "copa") return;
    this.dirt[zone] = (this.dirt[zone] ?? 0) + 1;
    if (this.dirt[zone] >= 3 && !dirt[zone]) { dirt[zone] = true; this.call("tia", at + 90000); }
  }
  private clean(zone: "banheiro" | "copa") { dirt[zone] = false; this.dirt[zone] = 0; }
  say(id: string, perfNow: number) {
    const d = DEFS.find(x => "npc:" + x.id === id);
    if (!d) return;
    this.bubbles.set(id, { text: d.speech[Math.floor(Math.random() * d.speech.length)], until: perfNow + 4000 });
  }

  private active(def: Def, now: number): number | null {
    const total = (def.tl ??= build(def)).total;
    const starts: number[] = [];
    for (const h of FIXED_HOURS) { const d = new Date(now); d.setHours(h, 0, 0, 0); starts.push(d.getTime() + def.offset); }
    const b0 = Math.floor(now / BUCKET);
    for (const b of [b0, b0 - 1]) if (hash(b * 7 + def.seed) < RANDOM_CHANCE) starts.push(b * BUCKET + hash(b * 13 + def.seed + 1) * Math.max(0, BUCKET - total));
    for (const c of this.calls) if (c.npc === def.id) starts.push(c.start);
    return starts.find(s => now >= s && now < s + total) ?? null;
  }

  states(now: number, perfNow: number): NpcState[] {
    const out: NpcState[] = [];
    for (const def of DEFS) {
      const start = this.active(def, now);
      if (start === null) continue;
      const t = now - start, seg = def.tl!.segs.find(s => t >= s.t0 && t < s.t1);
      if (!seg) continue;
      if (seg.work && seg.zone && t - seg.t0 > 5000) this.clean(seg.zone);
      const k = seg.work ? 0 : (t - seg.t0) / (seg.t1 - seg.t0);
      const x = seg.a.x + (seg.b.x - seg.a.x) * k, y = seg.a.y + (seg.b.y - seg.a.y) * k;
      const dx = seg.b.x - seg.a.x, dy = seg.b.y - seg.a.y;
      const dir: Dir = seg.work ? "down" : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      const id = "npc:" + def.id, b = this.bubbles.get(id);
      out.push({ id, name: def.name, look: def.look, x, y, dir, moving: !seg.work, working: seg.work, prop: def.prop,
        bubble: b && b.until > perfNow ? b : null });
    }
    return out;
  }
}

/** Ferramenta de limpeza ao lado do boneco (x,y = pés). */
export function paintCleanProp(ctx: CanvasRenderingContext2D, prop: Prop, x: number, y: number, dir: Dir, time: number, working: boolean) {
  const side = dir === "left" ? -1 : 1, sway = working ? Math.sin(time / 170) * 6 : Math.sin(time / 260) * 1.5;
  const hx = x + side * 12, bx = hx + sway * side;
  ctx.save();
  ctx.lineCap = "round";
  if (prop === "vacuum") {
    ctx.strokeStyle = "#6b7280"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + side * 6, y - 18); ctx.quadraticCurveTo(x + side * 16, y - 12, bx + side * 4, y - 2); ctx.stroke();
    ctx.fillStyle = "#d4372c"; ctx.fillRect(bx - 1 + side * 2 - 7, y - 8 + 3, 14, 7);
    ctx.fillStyle = "#222"; ctx.fillRect(bx + side * 2 - 7, y + 1, 14, 2);
  } else {
    ctx.strokeStyle = "#8a6a43"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx, y - 26); ctx.lineTo(bx, y + 1); ctx.stroke();
    ctx.fillStyle = prop === "mop" ? "#e6e6dc" : "#d9a521";
    ctx.fillRect(bx - 5, y - 1, 10, 4);
  }
  if (prop === "mop") {
    ctx.fillStyle = "#f2c230"; ctx.fillRect(x - side * 18 - 4, y - 3, 8, 8);
    ctx.fillStyle = "#4aa3e0"; ctx.fillRect(x - side * 18 - 3, y - 3, 6, 2);
  }
  ctx.restore();
}
