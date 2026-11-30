import type { Point } from "./types";

export const TILE = 32;

// #  parede        .  chão         D  mesa de trabalho   T  mesa de reunião
// c  cadeira       M  piso reunião S  sofá               P  planta
// C  balcão café   r  tapete
export const MAP = [
  "########################",
  "#P.....P#MMMMMM#P.....P#",
  "#.DDD...#MTTTTM#...DDD.#",
  "#..c....#MTTTTM#....c..#",
  "#.......#MccccM#.......#",
  "#.......#MMMMMM#.......#",
  "###...###MMMMMM###...###",
  "#......................#",
  "#......................#",
  "#.SSS......rrrrr.......#",
  "#..........rrrrr.......#",
  "#P.........rrrrr......P#",
  "#......................#",
  "#CCCC..................#",
  "########################",
] as const;

export const COLS = MAP[0].length;
export const ROWS = MAP.length;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;

/** Raio do bonequinho, velocidade e distâncias da voz (em pixels do mapa). */
export const AVATAR_R = 11;
export const SPEED = 4.2 * TILE;
export const HEAR_FULL = 2 * TILE;
export const HEAR_MAX = 4.5 * TILE;

export const SPAWN: Record<string, Point> = {
  Brenno: { x: 3.5 * TILE, y: 3.5 * TILE },
  Lorraine: { x: 20.5 * TILE, y: 3.5 * TILE },
};
export const DEFAULT_SPAWN: Point = { x: 11.5 * TILE, y: 9.5 * TILE };

const SOLID = new Set(["#", "D", "T", "S", "P", "C"]);

export const tileAt = (tx: number, ty: number): string =>
  ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS ? "#" : MAP[ty][tx];

export const isSolid = (tx: number, ty: number) => SOLID.has(tileAt(tx, ty));

/** Sala de reunião: colunas 9–14, linhas 1–6. */
export function inMeeting(p: Point): boolean {
  const tx = Math.floor(p.x / TILE);
  const ty = Math.floor(p.y / TILE);
  return tx >= 9 && tx <= 14 && ty >= 1 && ty <= 6;
}

export function isBlocked(x: number, y: number): boolean {
  const r = AVATAR_R;
  for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    if (isSolid(Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE))) return true;
  }
  return false;
}

/** Caminho (BFS em grade) do tile atual até o tile tocado. Retorna centros de tiles. */
export function findPath(from: Point, target: Point): Point[] {
  const fx = Math.floor(from.x / TILE);
  const fy = Math.floor(from.y / TILE);
  let tx = Math.floor(target.x / TILE);
  let ty = Math.floor(target.y / TILE);

  if (isSolid(tx, ty)) {
    const options = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]
      .map(([a, b]) => [tx + a, ty + b] as const)
      .filter(([a, b]) => !isSolid(a, b))
      .sort((A, B) => Math.hypot(A[0] - fx, A[1] - fy) - Math.hypot(B[0] - fx, B[1] - fy));
    if (!options.length) return [];
    [tx, ty] = options[0];
  }

  const key = (x: number, y: number) => `${x},${y}`;
  const prev = new Map<string, [number, number] | null>([[key(fx, fy), null]]);
  const queue: [number, number][] = [[fx, fy]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    if (x === tx && y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!isSolid(nx, ny) && !prev.has(key(nx, ny))) {
        prev.set(key(nx, ny), [x, y]);
        queue.push([nx, ny]);
      }
    }
  }
  if (!prev.has(key(tx, ty))) return [];

  const out: Point[] = [];
  let cur: [number, number] | null = [tx, ty];
  while (cur) {
    out.unshift({ x: (cur[0] + 0.5) * TILE, y: (cur[1] + 0.5) * TILE });
    cur = prev.get(key(cur[0], cur[1])) ?? null;
  }
  out.shift(); // o primeiro é o tile onde já estou
  return out;
}

/** Volume (0–1) com que A ouve B. A sala de reunião é privada. */
export function audibility(a: Point, b: Point): number {
  const ma = inMeeting(a), mb = inMeeting(b);
  if (ma || mb) return ma && mb ? 1 : 0;
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d <= HEAR_FULL) return 1;
  if (d >= HEAR_MAX) return 0;
  return 1 - (d - HEAR_FULL) / (HEAR_MAX - HEAR_FULL);
}
