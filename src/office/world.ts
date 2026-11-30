import { AREA_NAMES } from "../config";
import type { Point, Status } from "./types";

export const TILE = 32;
export const COLS = 40;
export const ROWS = 26;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;

/** Raio do "pé" para colisão, velocidade e distâncias da voz (px do mundo). */
export const FOOT_R = 9;
export const SPEED = 4.5 * TILE;
export const HEAR_FULL = 2 * TILE;
export const HEAR_MAX = 4.5 * TILE;

/** Telão da sala de reunião (mostra a Daily; tocar nele abre o Meet). Em tiles. */
export const DAILY_SCREEN = { x: 30, w: 6 };

export const SPAWN: Point = { x: 19.5 * TILE, y: 11.5 * TILE };

// ------------------------------------------------------------------ chão e paredes
export type Floor = "wall" | "wood" | "carpet" | "purple" | "meeting" | "tile";

export const FLOOR: Floor[][] = Array.from({ length: ROWS }, () => Array<Floor>(COLS).fill("wood"));

function fill(x0: number, y0: number, x1: number, y1: number, f: Floor) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) FLOOR[y][x] = f;
}
function wallH(y: number, x0: number, x1: number, gaps: number[] = []) {
  for (let x = x0; x <= x1; x++) if (!gaps.includes(x)) FLOOR[y][x] = "wall";
}
function wallV(x: number, y0: number, y1: number, gaps: number[] = []) {
  for (let y = y0; y <= y1; y++) if (!gaps.includes(y)) FLOOR[y][x] = "wall";
}

// bordas
wallH(0, 0, COLS - 1);
wallH(ROWS - 1, 0, COLS - 1);
wallV(0, 0, ROWS - 1);
wallV(COLS - 1, 0, ROWS - 1);
// Gestão (sala fechada com porta)
fill(1, 1, 9, 8, "carpet");
wallV(10, 1, 9);
wallH(9, 1, 10, [5, 6]);
// Desenvolvimento (aberto)
fill(12, 1, 24, 9, "carpet");
// Sala de reunião (privada)
fill(27, 1, 38, 8, "meeting");
wallV(26, 1, 9);
wallH(9, 26, 38, [31, 32]);
// Produto & Design
fill(1, 13, 10, 24, "carpet");
// Lounge & Jogos
fill(13, 13, 25, 24, "purple");
// Comercial & Atendimento
fill(27, 13, 38, 19, "carpet");
// Copa
fill(27, 21, 38, 24, "tile");
wallH(20, 26, 38, [32, 33]);
wallV(26, 20, 24);

// ------------------------------------------------------------------ áreas
export interface Zone {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  private?: boolean;
}

export const ZONES: Zone[] = [
  { id: "gestao", name: AREA_NAMES.gestao, x0: 1, y0: 1, x1: 9, y1: 8 },
  { id: "dev", name: AREA_NAMES.dev, x0: 12, y0: 1, x1: 24, y1: 9 },
  { id: "reuniao", name: AREA_NAMES.reuniao, x0: 27, y0: 1, x1: 38, y1: 8, private: true },
  { id: "produto", name: AREA_NAMES.produto, x0: 1, y0: 13, x1: 10, y1: 24 },
  { id: "lounge", name: AREA_NAMES.lounge, x0: 13, y0: 13, x1: 25, y1: 24 },
  { id: "comercial", name: AREA_NAMES.comercial, x0: 27, y0: 13, x1: 38, y1: 19 },
  { id: "copa", name: AREA_NAMES.copa, x0: 27, y0: 21, x1: 38, y1: 24 },
];
const CORRIDOR: Zone = { id: "corredor", name: "Corredor", x0: 0, y0: 0, x1: 0, y1: 0 };

export function zoneAt(p: Point): Zone {
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  return ZONES.find((z) => tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1) ?? CORRIDOR;
}

// ------------------------------------------------------------------ móveis
export type FurnKind =
  | "desk" | "chair" | "plant" | "bigPlant" | "shelf" | "sofa" | "sofaUp" | "coffeeTable"
  | "meetingTable" | "pingpong" | "beanbag" | "counter" | "fridge" | "roundTable" | "cooler"
  | "tv" | "whiteboard" | "rug" | "lamp" | "cabinet";

export interface Furn {
  kind: FurnKind;
  x: number; // em tiles
  y: number;
  w: number;
  h: number;
  solid: boolean;
  color?: string;
  facing?: "down" | "up" | "left" | "right";
}

export const FURNITURE: Furn[] = [];
const add = (kind: FurnKind, x: number, y: number, w = 1, h = 1, solid = true, extra: Partial<Furn> = {}) =>
  FURNITURE.push({ kind, x, y, w, h, solid, ...extra });

/** Mesa de trabalho (2 tiles) com cadeira embaixo. */
function desk(x: number, y: number, color: string) {
  add("desk", x, y, 2, 1, true, { color });
  add("chair", x, y + 1, 2, 1, false, { facing: "up" });
}

// tapetes primeiro (desenhados por baixo)
add("rug", 16, 15, 6, 3, false, { color: "#6b6ec2" });
add("rug", 31, 22, 6, 3, false, { color: "#cfe3f5" });
add("rug", 28, 2, 10, 5, false, { color: "#8e9fcb" });

// Gestão — 2 mesas
desk(2, 3, "#7c5cff");
desk(6, 3, "#2ecc8f");
add("shelf", 1, 1, 2, 1);
add("shelf", 8, 1, 2, 1);
add("sofa", 3, 7, 3, 1, true, { color: "#8fa8d8" });
add("bigPlant", 1, 7);
add("bigPlant", 9, 7);
add("lamp", 5, 1);

// Desenvolvimento — 4 mesas
desk(13, 3, "#3b9cff");
desk(17, 3, "#ff5fa8");
desk(13, 6, "#f5a623");
desk(17, 6, "#2ecc8f");
add("whiteboard", 14, 0, 4, 1, false);
add("bigPlant", 12, 1);
add("bigPlant", 24, 1);
add("cooler", 23, 4);
add("plant", 21, 2);
add("plant", 21, 8);
add("shelf", 22, 1, 2, 1);

// Sala de reunião
add("meetingTable", 29, 3, 8, 3);
for (const x of [30, 32, 34, 36]) {
  add("chair", x - 0.5, 2, 2, 1, false, { facing: "down" });
  add("chair", x - 0.5, 6, 2, 1, false, { facing: "up" });
}
add("chair", 28, 4, 1, 1, false, { facing: "right" });
add("chair", 37, 4, 1, 1, false, { facing: "left" });
add("tv", DAILY_SCREEN.x, 0, DAILY_SCREEN.w, 1, false);
add("bigPlant", 27, 1);
add("bigPlant", 38, 1);
add("plant", 27, 8);
add("plant", 38, 8);
add("cabinet", 34, 8, 3, 1);
add("lamp", 28, 7);

// Produto & Design — 4 mesas
desk(2, 15, "#ec4899");
desk(6, 15, "#8b5cf6");
desk(2, 19, "#14b8a6");
desk(6, 19, "#f59e0b");
add("shelf", 1, 13, 3, 1);
add("bigPlant", 10, 13);
add("bigPlant", 1, 24);
add("plant", 10, 24);
add("lamp", 5, 13);

// Lounge & Jogos
add("sofa", 17, 14, 4, 1, true, { color: "#f0a27a" });
add("coffeeTable", 18, 16, 2, 1);
add("sofaUp", 17, 18, 4, 1, true, { color: "#f0a27a" });
add("beanbag", 14, 15, 1, 1, true, { color: "#3b82f6" });
add("beanbag", 14, 17, 1, 1, true, { color: "#ec4899" });
add("beanbag", 23, 15, 1, 1, true, { color: "#8b5cf6" });
add("beanbag", 23, 17, 1, 1, true, { color: "#f59e0b" });
add("pingpong", 16, 21, 4, 2);
add("bigPlant", 13, 13);
add("bigPlant", 25, 13);
add("bigPlant", 13, 24);
add("bigPlant", 25, 24);

// Comercial & Atendimento — 4 mesas
desk(28, 14, "#3b9cff");
desk(32, 14, "#ef4444");
desk(28, 17, "#10b981");
desk(32, 17, "#f59e0b");
add("shelf", 36, 13, 3, 1);
add("bigPlant", 38, 19);
add("plant", 36, 17);

// Copa
add("counter", 27, 21, 5, 1);
add("fridge", 38, 21);
add("roundTable", 34, 22, 2, 2);
add("plant", 27, 24);
add("plant", 38, 24);

// ------------------------------------------------------------------ assentos
export interface Seat extends Point {
  facing: "down" | "up" | "left" | "right";
}
/** Onde o bonequinho fica quando senta em cada cadeira (pés um pouco abaixo do assento). */
export const SEATS: Seat[] = FURNITURE.filter((f) => f.kind === "chair").map((f) => ({
  x: (f.x + f.w / 2) * TILE,
  y: (f.y + f.h / 2) * TILE + 6,
  facing: f.facing ?? "down",
}));

export function seatAt(p: Point, maxDist = 22): Seat | null {
  let best: Seat | null = null, bestD = maxDist;
  for (const s of SEATS) {
    const d = Math.hypot(s.x - p.x, s.y - 6 - p.y);
    if (d <= bestD) { best = s; bestD = d; }
  }
  return best;
}

// ------------------------------------------------------------------ colisão
const SOLID: boolean[][] = FLOOR.map((row) => row.map((f) => f === "wall"));
for (const f of FURNITURE) {
  if (!f.solid) continue;
  for (let y = Math.floor(f.y); y < Math.ceil(f.y + f.h); y++)
    for (let x = Math.floor(f.x); x < Math.ceil(f.x + f.w); x++) SOLID[y][x] = true;
}

export const isSolid = (tx: number, ty: number) =>
  ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS ? true : SOLID[ty][tx];

export function isBlocked(x: number, y: number): boolean {
  const r = FOOT_R;
  for (const [dx, dy] of [[-r, -r / 2], [r, -r / 2], [-r, r / 2], [r, r / 2]]) {
    if (isSolid(Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE))) return true;
  }
  return false;
}

export const tileCenter = (tx: number, ty: number): Point => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });

/** Caminho (BFS em grade) até o tile tocado. Retorna centros de tiles. */
export function findPath(from: Point, target: Point): Point[] {
  const fx = Math.floor(from.x / TILE), fy = Math.floor(from.y / TILE);
  let tx = Math.floor(target.x / TILE), ty = Math.floor(target.y / TILE);

  if (isSolid(tx, ty)) {
    // tocou num móvel: vai para o tile livre mais próximo dele
    const options: [number, number][] = [];
    for (let r = 1; r <= 3 && !options.length; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) if (!isSolid(tx + dx, ty + dy)) options.push([tx + dx, ty + dy]);
    if (!options.length) return [];
    options.sort((A, B) => Math.hypot(A[0] - tx, A[1] - ty) - Math.hypot(B[0] - tx, B[1] - ty));
    [tx, ty] = options[0];
  }

  const key = (x: number, y: number) => y * COLS + x;
  const prev = new Map<number, number>([[key(fx, fy), -1]]);
  const queue: number[] = [key(fx, fy)];
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i], x = k % COLS, y = Math.floor(k / COLS);
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = key(nx, ny);
      if (!isSolid(nx, ny) && !prev.has(nk)) {
        prev.set(nk, k);
        queue.push(nk);
      }
    }
  }
  if (!prev.has(key(tx, ty))) return [];
  const out: Point[] = [];
  for (let k = key(tx, ty); k !== -1; k = prev.get(k)!) out.unshift(tileCenter(k % COLS, Math.floor(k / COLS)));
  out.shift(); // o primeiro é onde já estou
  return out;
}

// ------------------------------------------------------------------ regra da voz
interface Hearer extends Point {
  status: Status;
}

/** Volume (0–1) com que A ouve B. Sala privada: só quem está dentro. Focado/ausente: sem voz. */
export function audibility(a: Hearer, b: Hearer): number {
  const za = zoneAt(a), zb = zoneAt(b);
  if (za.private || zb.private) return za.private && za.id === zb.id ? 1 : 0;
  if (a.status !== "disponivel" || b.status !== "disponivel") return 0;
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d <= HEAR_FULL) return 1;
  if (d >= HEAR_MAX) return 0;
  return 1 - (d - HEAR_FULL) / (HEAR_MAX - HEAR_FULL);
}

/** "Perto" para o chat (ignora status). */
export function isNear(a: Point, b: Point): boolean {
  const za = zoneAt(a), zb = zoneAt(b);
  if (za.private || zb.private) return !!za.private && za.id === zb.id;
  return Math.hypot(a.x - b.x, a.y - b.y) <= HEAR_MAX * 1.2;
}
