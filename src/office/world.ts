import type { TeamId } from "../config";
import type { Point, Status } from "./types";

export const TILE = 32;
export const HUG_DURATION = 1250;
export const COLS = 54;
export const ROWS = 28;
export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;

/** Raio do "pé" para colisão, velocidade e distâncias da voz (px do mundo). */
export const FOOT_R = 9;
export const SPEED = 4.5 * TILE;
export const HEAR_FULL = 2 * TILE;
export const HEAR_MAX = 4.5 * TILE;

/** Telão da Sala da Daily (mostra a Daily; tocar nele abre o Meet). Em tiles, na parede de cima. */
export const DAILY_SCREEN = { x: 32, w: 7 };

/** TVs nas paredes: da Daily, de cada equipe (foto) e da Sala de Lazer (YouTube). Em tiles. */
export interface WallScreen {
  id: string; // "daily" | zoneId da equipe | "lazer"
  kind: "daily" | "team" | "lazer" | "pong";
  x: number; // tile inicial
  w: number; // largura em tiles
  wallRow: number; // linha da parede (a TV fica na face sul dela)
}
export const SCREENS: WallScreen[] = [
  { id: "daily", kind: "daily", x: 32, w: 7, wallRow: 0 },
  { id: "chefes", kind: "team", x: 2.4, w: 3.8, wallRow: 0 },
  { id: "processos", kind: "team", x: 15, w: 2.5, wallRow: 0 },
  { id: "dev", kind: "team", x: 21, w: 3, wallRow: 0 },
  { id: "helpdesk", kind: "team", x: 7.2, w: 3, wallRow: 15 },
  { id: "infra", kind: "team", x: 12.5, w: 3, wallRow: 15 },
  { id: "marketing", kind: "team", x: 30, w: 2.6, wallRow: 15 },
  { id: "lazer", kind: "lazer", x: 45, w: 7, wallRow: 0 },
  { id: "pong", kind: "pong", x: 49.3, w: 2.6, wallRow: 11 },
];

/** Quadros brancos colaborativos (na face sul da parede). */
export const BOARDS = [
  { id: "chefes", x: 6.6, w: 1.95, wallRow: 0, name: "Quadro da Sala dos Chefes" },
  { id: "daily", x: 28.5, w: 3, wallRow: 0, name: "Quadro da Daily" },
  { id: "processos", x: 10.5, w: 4, wallRow: 0, name: "Quadro de Processos" },
];

/** Mural de cortiça de pé (links e recados), no lado direito da Sala do HelpDesk. Em tiles. */
export const MURALS = [
  { id: "mural", x: 8.2, w: 2.6, z: 20.45, name: "Mural do HelpDesk" },
  { id: "infra", x: 20.2, w: 2.6, z: 20.45, name: "Mural da Infra" },
  { id: "marketing", x: 27.2, w: 2.6, z: 20.45, name: "Mural do Marketing" },
  { id: "dev", x: 21.2, w: 2.6, z: 8.45, name: "Mural do Dev" },
];

export const SPAWN: Point = { x: 22 * TILE, y: 13.5 * TILE };

// ------------------------------------------------------------------ chão e paredes
export type Floor =
  | "wall" | "wood" | "darkWood" | "carpet" | "carpetBlue" | "carpetGreen" | "purple" | "meeting" | "tile";

export const FLOOR: Floor[][] = Array.from({ length: ROWS }, () => Array<Floor>(COLS).fill("wood"));

function fill(x0: number, y0: number, x1: number, y1: number, f: Floor) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) FLOOR[y][x] = f;
}
function wallH(y: number, x0: number, x1: number, gaps: number[] = []) {
  for (let x = x0; x <= x1; x++) if (!gaps.includes(x)) FLOOR[y][x] = "wall";
}
function wallV(x: number, y0: number, y1: number) {
  for (let y = y0; y <= y1; y++) FLOOR[y][x] = "wall";
}

// bordas
wallH(0, 0, COLS - 1);
wallH(ROWS - 1, 0, COLS - 1);
wallV(0, 0, ROWS - 1);
wallV(COLS - 1, 0, ROWS - 1);

// fileira de cima: Chefes | Processos | Desenvolvimento | Daily
fill(1, 1, 8, 10, "darkWood");
fill(10, 1, 17, 10, "carpet");
fill(19, 1, 26, 10, "carpetBlue");
fill(28, 1, 42, 10, "meeting");
wallV(9, 1, 11);
wallV(18, 1, 11);
wallV(27, 1, 11);
wallH(11, 1, 42, [4, 5, 13, 14, 22, 23, 34, 35, 36]);

// corredor: linhas 12–14 (madeira)

// fileira de baixo: HelpDesk | Infra | Marketing | Copa
fill(1, 16, 10, 26, "carpetGreen");
fill(12, 16, 23, 26, "carpet");
fill(25, 16, 32, 26, "purple");
fill(34, 16, 42, 26, "tile");
wallV(11, 15, 26);
wallV(24, 15, 26);
wallV(33, 15, 26);
wallH(15, 1, 42, [5, 6, 17, 18, 28, 29, 37, 38, 39]);

// Lado direito: Sala de Música (em cima, só ouvir) | Sala de Lazer (embaixo, pode falar)
fill(44, 1, 52, 26, "purple");
wallV(43, 1, 26);
for (const y of [12, 13, 14]) FLOOR[y][43] = "wood";
wallH(11, 44, 52, [47, 48]); // parede entre as duas, com porta

// ------------------------------------------------------------------ áreas
export interface Zone {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** voz só entre quem está dentro */
  private?: boolean;
  /** ninguém fala aqui dentro (Sala de Música: só ouvir) */
  silent?: boolean;
  /** sala de equipe: quem não é da equipe pede para entrar */
  team?: TeamId;
  /** ponto do lado de fora da porta e o primeiro ponto de dentro */
  door?: { outside: Point; inside: Point };
}

const door = (tx: number, outY: number, inY: number) => ({
  outside: { x: (tx + 1) * TILE, y: (outY + 0.5) * TILE },
  inside: { x: (tx + 1) * TILE, y: (inY + 0.5) * TILE },
});

export const ZONES: Zone[] = [
  { id: "chefes", name: "Sala dos Chefes", team: "chefes", x0: 1, y0: 1, x1: 8, y1: 10, private: true, door: door(4, 12, 10) },
  { id: "processos", name: "Processos", team: "processos", x0: 10, y0: 1, x1: 17, y1: 10, private: true, door: door(13, 12, 10) },
  { id: "dev", name: "Desenvolvimento", team: "dev", x0: 19, y0: 1, x1: 26, y1: 10, private: true, door: door(22, 12, 10) },
  { id: "daily", name: "Sala da Daily", x0: 28, y0: 1, x1: 42, y1: 10, private: true, door: door(34.5, 12, 10) },
  { id: "helpdesk", name: "HelpDesk", team: "helpdesk", x0: 1, y0: 16, x1: 10, y1: 26, private: true, door: door(5, 14, 16) },
  { id: "infra", name: "Infra", team: "infra", x0: 12, y0: 16, x1: 23, y1: 26, private: true, door: door(17, 14, 16) },
  { id: "marketing", name: "Marketing", team: "marketing", x0: 25, y0: 16, x1: 32, y1: 26, private: true, door: door(28, 14, 16) },
  { id: "copa", name: "Copa", x0: 34, y0: 16, x1: 42, y1: 26, door: door(37.5, 14, 16) },
  { id: "musica", name: "Sala de Música", x0: 44, y0: 1, x1: 52, y1: 10, silent: true },
  { id: "lazer", name: "Sala de Lazer", x0: 44, y0: 12, x1: 52, y1: 26 },
];

/** "Cada mesa é um espaço": quem está dentro conversa só entre si (como no Spot). */
export interface DeskSpace {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export const SPACES: DeskSpace[] = [
  { id: "m-chefes", name: "Mesa dos Chefes", x0: 1, y0: 2, x1: 8, y1: 4 },
  { id: "m-processos", name: "Mesa de Processos", x0: 10, y0: 2, x1: 17, y1: 4 },
  { id: "m-dev", name: "Time de Dev", x0: 19, y0: 2, x1: 26, y1: 4 },
  { id: "m-helpdesk", name: "Mesa do HelpDesk", x0: 1, y0: 17, x1: 9, y1: 23 },
  { id: "m-infra", name: "Mesa de Infra", x0: 12, y0: 17, x1: 19, y1: 23 },
  { id: "m-marketing", name: "Mesa de Marketing", x0: 25, y0: 17, x1: 32, y1: 19 },
];
export function spaceAt(p: Point): DeskSpace | null {
  const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
  return SPACES.find((s) => tx >= s.x0 && tx <= s.x1 && ty >= s.y0 && ty <= s.y1) ?? null;
}
const CORRIDOR: Zone = { id: "corredor", name: "Corredor", x0: 0, y0: 0, x1: 0, y1: 0 };

export function zoneOfTile(tx: number, ty: number): Zone {
  return ZONES.find((z) => tx >= z.x0 && tx <= z.x1 && ty >= z.y0 && ty <= z.y1) ?? CORRIDOR;
}
export const zoneAt = (p: Point): Zone => zoneOfTile(Math.floor(p.x / TILE), Math.floor(p.y / TILE));
export const zoneById = (id: string) => ZONES.find((z) => z.id === id);

// ------------------------------------------------------------------ móveis
export type FurnKind =
  | "desk" | "chair" | "plant" | "bigPlant" | "shelf" | "sofa" | "coffeeTable" | "meetingTable"
  | "counter" | "fridge" | "cafeTable" | "cooler" | "tv" | "whiteboard" | "rug" | "lamp" | "cabinet"
  | "server" | "beanbag" | "poster" | "pingpong" | "arcade" | "gameTable";

export interface Furn {
  kind: FurnKind;
  x: number; // em tiles
  y: number;
  w: number;
  h: number;
  solid: boolean;
  color?: string;
  facing?: "down" | "up" | "left" | "right";
  seatStyle?: "conference" | "cafe";
  variant?: "dual" | "laptop" | "headset";
  /** id da mesa (só mesas) */
  id?: string;
  /** cadeira que pertence a uma mesa (desenhada junto com a mesa, pode ser trocada na Lojinha) */
  deskId?: string;
  /** mesa de jogo de tabuleiro */
  game?: "chess" | "ttt";
}

export const FURNITURE: Furn[] = [];
const add = (kind: FurnKind, x: number, y: number, w = 1, h = 1, solid = true, extra: Partial<Furn> = {}) =>
  FURNITURE.push({ kind, x, y, w, h, solid, ...extra });

/** Mesa de trabalho (2 tiles) com cadeira embaixo. */
function desk(x: number, y: number, color: string, variant: Furn["variant"] = "dual") {
  const id = `mesa-${x}-${y}`;
  add("desk", x, y, 2, 1, true, { color, variant, id });
  add("chair", x, y + 1, 2, 1, false, { facing: "up", deskId: id });
}

// tapetes primeiro (desenhados por baixo)
add("rug", 1.95, 5.35, 6.1, 4.2, false, { color: "#425e5c" });
add("rug", 29.6, 3, 11.8, 4.6, false, { color: "#365766" });
add("rug", 25, 22, 8, 4, false, { color: "#6b6ec2" });

// Sala dos Chefes — 2
desk(2, 3, "#7c5cff", "dual");
desk(6, 3, "#2ecc8f", "laptop");
add("shelf", 1, 1, 1, 1);
add("meetingTable", 3, 7, 4, 1);
for (const x of [3, 4, 5, 6]) {
  add("chair", x + .08, 5.9, .84, 1, false, { facing: "down", seatStyle: "conference" });
  add("chair", x + .08, 8.15, .84, 1, false, { facing: "up", seatStyle: "conference" });
}
add("chair", 2, 7, 1, 1, false, { facing: "right", seatStyle: "conference" });
add("chair", 7, 7, 1, 1, false, { facing: "left", seatStyle: "conference" });
add("plant", 8, 4);
add("bigPlant", 1, 9);
add("lamp", 8, 9);

// Processos — 2
desk(11, 3, "#f59e0b", "dual");
desk(15, 3, "#3b82f6", "laptop");
add("shelf", 10, 6, 1, 2, true, { facing: "right" });
add("bigPlant", 10, 9);
add("plant", 17, 1);

// Desenvolvimento — 2
desk(20, 3, "#3b9cff", "dual");
desk(24, 3, "#ff5fa8", "dual");
add("shelf", 19, 6, 1, 2, true, { facing: "right" });
add("cooler", 26, 1);
add("bigPlant", 26, 9);
add("plant", 19, 1);
add("poster", 21, 8, 3, 1, true); // pés do mural do Dev

// Sala da Daily (livre para todos; voz só entre quem está dentro)
add("meetingTable", 32, 4, 7, 2);
for (const x of [32, 34, 36, 38]) {
  add("chair", x, 2.75, 1, 1, false, { facing: "down", seatStyle: "conference" });
  add("chair", x, 6, 1, 1, false, { facing: "up", seatStyle: "conference" });
}
add("chair", 31, 4.5, 1, 1, false, { facing: "right", seatStyle: "conference" });
add("chair", 39, 4.5, 1, 1, false, { facing: "left", seatStyle: "conference" });
add("bigPlant", 28, 2);
add("bigPlant", 42, 2);
add("plant", 28, 9);
add("plant", 42, 9);
add("cabinet", 39, 1, 3, 1);
add("lamp", 29, 8);

// HelpDesk — 3
desk(2, 18, "#22c55e", "headset");
desk(6, 18, "#14b8a6", "headset");
desk(4, 22, "#3b82f6", "headset");
add("shelf", 1, 22, 1, 2, true, { facing: "right" });
add("poster", 8, 20, 3, 1, true); // pés do mural (só colisão; o mural é desenhado à parte)
add("plant", 1, 16);
add("bigPlant", 10, 26);
add("plant", 1, 26);

// Infra — 5
desk(13, 18, "#64748b", "dual");
desk(17, 18, "#0ea5e9", "dual");
desk(13, 22, "#f97316", "laptop");
desk(17, 22, "#a855f7", "dual");
desk(19, 23, "#10b981", "laptop");
add("poster", 20.2, 20, 3, 1, true); // pés do mural da Infra (onde ficavam 2 servidores)
add("server", 21, 17, 2, 1);
add("plant", 12, 16);
add("bigPlant", 23, 26);

// Marketing — 2
desk(26, 18, "#ec4899", "laptop");
desk(30, 18, "#f59e0b", "dual");
add("beanbag", 26, 23, 1, 1, true, { color: "#f472b6" });
add("beanbag", 31, 23, 1, 1, true, { color: "#facc15" });
add("coffeeTable", 28, 23, 2, 1);
add("plant", 25, 16);
add("bigPlant", 32, 26);
add("poster", 27, 20, 3, 1, true); // pés do mural do Marketing

// Copa — balcão, geladeira e mesas com cadeiras
add("counter", 34, 16, 3, 1);
add("counter", 34, 17, 1, 2);
add("fridge", 42, 16);

for (const [tx, ty] of [[35, 22], [39, 22]]) {
  add("cafeTable", tx, ty, 2, 1);
  for (const off of [0, 1]) {
    add("chair", tx + off, ty - 1, 1, 1, false, { facing: "down", seatStyle: "cafe" });
    add("chair", tx + off, ty + 1, 1, 1, false, { facing: "up", seatStyle: "cafe" });
  }
}
add("plant", 34, 26);
add("bigPlant", 42, 26);

// Sala de Música — sofás de frente pro telão e pufes (só ouvir)
add("rug", 45, 3, 7, 7, false, { color: "#5b5fb8" });
add("sofa", 45, 7, 3, 1, true, { color: "#f0a27a", facing: "up" });
add("sofa", 49, 7, 3, 1, true, { color: "#f0a27a", facing: "up" });
add("coffeeTable", 47, 5, 3, 1);
add("beanbag", 45, 4, 1, 1, true, { color: "#3b82f6" });
add("beanbag", 51, 4, 1, 1, true, { color: "#ec4899" });
add("beanbag", 45, 10, 1, 1, true, { color: "#22c55e" });
add("beanbag", 51, 10, 1, 1, true, { color: "#facc15" });
// Sala de Lazer — pingue-pongue, fliperamas e sofá pra conversar
add("pingpong", 46, 16, 4, 2);
add("arcade", 52, 13);
add("arcade", 52, 15);
add("bigPlant", 44, 1);
add("bigPlant", 52, 1);
add("bigPlant", 44, 26);
add("bigPlant", 52, 26);
add("plant", 44, 21);
add("coffeeTable", 47, 20, 2, 1);
add("sofa", 46.5, 22, 3, 1, true, { facing: "up" });
// mesas de jogos de tabuleiro (xadrez e jogo da velha), cada uma com 2 cadeiras
add("gameTable", 46, 24, 1, 1, true, { game: "chess" });
add("chair", 45, 24, 1, 1, false, { facing: "right", seatStyle: "conference" });
add("chair", 47, 24, 1, 1, false, { facing: "left", seatStyle: "conference" });
add("gameTable", 50, 24, 1, 1, true, { game: "ttt" });
add("chair", 49, 24, 1, 1, false, { facing: "right", seatStyle: "conference" });
add("chair", 51, 24, 1, 1, false, { facing: "left", seatStyle: "conference" });

/** Mesas de trabalho (cada pessoa pode pegar uma da sua equipe e decorar). */
export interface DeskInfo {
  id: string;
  x: number;
  y: number;
  w: number;
  color: string;
  variant: NonNullable<Furn["variant"]>;
  zoneId: string;
  team?: TeamId;
  /** número da mesa dentro da sala (1, 2, 3…) */
  n: number;
}
export const DESKS: DeskInfo[] = FURNITURE.filter((f) => f.kind === "desk" && f.id).map((f) => {
  const z = zoneOfTile(Math.floor(f.x), Math.floor(f.y));
  return { id: f.id!, x: f.x, y: f.y, w: f.w, color: f.color ?? "#3b9cff", variant: f.variant ?? "dual", zoneId: z.id, team: z.team, n: 0 };
});
for (const d of DESKS) d.n = DESKS.filter((o) => o.zoneId === d.zoneId).indexOf(d) + 1;
export const deskById = (id: string) => DESKS.find((d) => d.id === id);

// ------------------------------------------------------------------ assentos
export interface Seat extends Point {
  furniture: Furn;
  facing: "down" | "up" | "left" | "right";
  /** centro do assento (pra achar o assento tocado) */
  cx: number;
  cy: number;
}
/** Onde o bonequinho fica quando senta em cada cadeira (pés um pouco abaixo do assento). */
export const SEATS: Seat[] = [
  ...FURNITURE.filter((f) => f.kind === "chair").map((f) => {
    const cx = (f.x + f.w / 2) * TILE, cy = (f.y + f.h / 2) * TILE;
    return { x: cx, y: cy, cx, cy, facing: f.facing ?? "down", furniture: f };
  }),
  // sofás: um lugar por tile
  ...FURNITURE.filter((f) => f.kind === "sofa").flatMap((f) =>
    Array.from({ length: f.w }, (_, i) => {
      const cx = (f.x + i + 0.5) * TILE, cy = (f.y + 0.5) * TILE;
      return { x: cx, y: cy, cx, cy, facing: f.facing ?? "down", furniture: f } as Seat;
    }),
  ),
];

/** Assento mais perto de um ponto (ex.: onde a pessoa tocou). */
export function seatAt(p: Point, maxDist = 22): Seat | null {
  let best: Seat | null = null, bestD = maxDist;
  for (const s of SEATS) {
    const d = Math.hypot(s.cx - p.x, s.cy - p.y);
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

// Seats have a smaller footprint than the desk bay containing them.
const chairCells = new Map<number, Seat[]>();
for (const seat of SEATS.filter(s => s.furniture.kind === "chair")) {
  for (let y = Math.floor((seat.cy-16)/TILE); y <= Math.floor((seat.cy+16)/TILE); y++)
    for (let x = Math.floor((seat.cx-21)/TILE); x <= Math.floor((seat.cx+21)/TILE); x++) {
      const key = y * COLS + x;
      chairCells.set(key, [...(chairCells.get(key) ?? []), seat]);
    }
}

export const isSolid = (tx: number, ty: number) =>
  ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS ? true : SOLID[ty][tx];

export type TileFilter = (tx: number, ty: number) => boolean;

/** Pés do bonequinho batem em algo? (parede, móvel ou sala sem permissão) */
export function isBlocked(x: number, y: number, allowed?: TileFilter): boolean {
  const chairs = chairCells.get(Math.floor(y/TILE)*COLS + Math.floor(x/TILE));
  if (chairs?.some(s => Math.abs(x-s.cx) < 11+FOOT_R && Math.abs(y-s.cy) < 10+FOOT_R/2)) return true;
  const r = FOOT_R;
  for (const [dx, dy] of [[-r, -r / 2], [r, -r / 2], [-r, r / 2], [r, r / 2]]) {
    const tx = Math.floor((x + dx) / TILE), ty = Math.floor((y + dy) / TILE);
    if (isSolid(tx, ty) || (allowed && !allowed(tx, ty))) return true;
  }
  return false;
}

export function clearSegment(from: Point, to: Point, allowed?: TileFilter) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (isBlocked(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, allowed)) return false;
  }
  return true;
}

export const tileCenter = (tx: number, ty: number): Point => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });

/** Rota em grade com atalhos em linha reta, respeitando colisões e permissões. */
export function findPath(from: Point, target: Point, allowed: TileFilter = () => true): Point[] {
  const free = (x: number, y: number) => !isBlocked((x+.5)*TILE, (y+.5)*TILE, allowed);
  const fx = Math.floor(from.x / TILE), fy = Math.floor(from.y / TILE);
  let tx = Math.floor(target.x / TILE), ty = Math.floor(target.y / TILE);

  if (!free(tx, ty)) {
    // tocou num móvel: vai para o tile livre mais próximo dele
    const options: [number, number][] = [];
    for (let r = 1; r <= 3 && !options.length; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) if (free(tx + dx, ty + dy)) options.push([tx + dx, ty + dy]);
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
      if (!prev.has(nk) && free(nx, ny) && clearSegment(k === key(fx,fy) ? from : tileCenter(x,y), tileCenter(nx,ny), allowed)) {
        prev.set(nk, k);
        queue.push(nk);
      }
    }
  }
  if (!prev.has(key(tx, ty))) return [];
  const out: Point[] = [];
  for (let k = key(tx, ty); k !== -1; k = prev.get(k)!) out.unshift(tileCenter(k % COLS, Math.floor(k / COLS)));
  if (!isBlocked(target.x, target.y, allowed)) out.push(target);
  const route: Point[] = [];
  let start = from;
  for (let i = 0; i < out.length;) {
    let next = i;
    while (next + 1 < out.length && clearSegment(start, out[next + 1], allowed)) next++;
    if (start.x !== out[next].x || start.y !== out[next].y) route.push(out[next]);
    start = out[next];
    i = next + 1;
  }
  return route;
}

// ------------------------------------------------------------------ regra da voz
interface Hearer extends Point {
  status: Status;
}

/**
 * Volume (0–1) com que A ouve B.
 * Mesmo ambiente (salas, Copa, Lazer): todos se ouvem; no corredor vale a distância. Focado/ausente: sem voz (menos na Daily).
 */
export function audibility(a: Hearer, b: Hearer): number {
  // Sala de Música: só ouvir, ninguém fala (nem ouve quem está fora)
  if (zoneAt(a).silent || zoneAt(b).silent) return 0;
  const za = zoneAt(a), zb = zoneAt(b);
  // mesmo ambiente (sala, Copa, Lazer): todos se ouvem, sem depender da distância
  if (za.id === zb.id && za.id !== "corredor") {
    if (za.id === "daily") return 1;
    return a.status === "disponivel" && b.status === "disponivel" ? 1 : 0;
  }
  if (za.private || zb.private) return 0;
  if (a.status !== "disponivel" || b.status !== "disponivel") return 0;
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d <= HEAR_FULL) return 1;
  if (d >= HEAR_MAX) return 0;
  return 1 - (d - HEAR_FULL) / (HEAR_MAX - HEAR_FULL);
}

/** "Perto" para o chat (ignora status). */
export function isNear(a: Point, b: Point): boolean {
  const za = zoneAt(a), zb = zoneAt(b);
  if (za.private || zb.private || za.silent || zb.silent) return za.id === zb.id;
  return Math.hypot(a.x - b.x, a.y - b.y) <= HEAR_MAX * 1.2;
}
