import type { TeamId } from "../config";
import type { Point, Status } from "./types";

export const TILE = 32;
export const HUG_DURATION = 1250;
export const COLS = 102;
export const ROWS = 38;
export const BUILDING_RIGHT = 65;
export const BUILDING_BOTTOM = 27;
export const LOTUS_POND = { x: 95.5, y: 4.8, rx: 2.2, ry: 1.18 };
export const FOUNTAIN={x:83.5,y:10.5,r:1.25};
export const OUTDOOR_TREES = [
 [6,31],[16,35],[22,35],[34,31],[48,35],[55,35],[62,31],[72,31],[87,31],[87,36],
 [70,2],[76,2],[88,3],[91,2],[99,3],[100,15],[99,21],[98,28],[93,32],[99,34],
 [93,27],[70,4],[87,9],[70,26],[88,28],[85,15],[72,10],
].map(([x,y])=>({x,y}));
export const OUTDOOR_BENCHES = [[8,32],[30,30],[51,36],[85,35],[77,10],[80,22],[92,5],[99,6]].map(([x,y])=>({x,y}));
export const GARDEN_LANTERNS = [[9,32],[24,32],[42,32],[57,32],[81,32],[69,11],[88,15],[73,30],[64,30],[92,15],[99,15],[95,28]];
export const FARM_RAILS = [93,94,95,97,98,99]; // North edge, one tile open at the centre.
export const GARDEN_TRELLISES = [[79,2],[85,6],[96,20],[56,30]];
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
  { id: "lazer", kind: "lazer", x: 46.2, w: 4.6, wallRow: 0 },
  { id: "pong", kind: "pong", x: 49.3, w: 2.6, wallRow: 11 },
  { id: "sdr", kind: "team", x: 57.2, w: 3, wallRow: 0 },
  { id: "onboarding", kind: "team", x: 60.35, w: 3, wallRow: 15 },
];

/** Quadros brancos colaborativos (na face sul da parede). */
export const BOARDS = [
  { id: "chefes", x: 6.6, w: 1.95, wallRow: 0, name: "Quadro da Sala dos Chefes" },
  { id: "daily", x: 28.5, w: 3, wallRow: 0, name: "Quadro da Daily" },
  { id: "processos", x: 10.5, w: 4, wallRow: 0, name: "Quadro de Processos" },
  { id: "onboarding", x: 55.55, w: 2.1, wallRow: 15, name: "Quadro do Onboarding" },
];

/** Quadros decorativos de parede (só enfeite, não clicam). */
export const FRAMES = [
  { id: "gem-a", x: 54.25, w: 1.1, wallRow: 15, art: "dark" as const },
  { id: "gem-b", x: 63.55, w: 1.1, wallRow: 15, art: "light" as const },
  // Sala de Música: parede de quadros e violões pendurados
  { id: "mus-1", x: 44.1, w: 0.8, wallRow: 0, art: "vinyl" as const },
  { id: "mus-2", x: 52.1, w: 0.8, wallRow: 0, art: "guitarWhite" as const },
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
  | "grass" | "gardenPath" | "asphalt" | "sidewalk" | "soil" | "deck" | "wall" | "wood" | "darkWood" | "carpet" | "carpetBlue" | "carpetGreen" | "purple" | "meeting" | "tile";

export const FLOOR: Floor[][] = Array.from({ length: ROWS }, () => Array<Floor>(COLS).fill("grass"));

function fill(x0: number, y0: number, x1: number, y1: number, f: Floor) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) FLOOR[y][x] = f;
}
function wallH(y: number, x0: number, x1: number, gaps: number[] = []) {
  for (let x = x0; x <= x1; x++) if (!gaps.includes(x)) FLOOR[y][x] = "wall";
}
function wallV(x: number, y0: number, y1: number) {
  for (let y = y0; y <= y1; y++) FLOOR[y][x] = "wall";
}

// Edifício contínuo, com o exterior ao leste e ao sul.
fill(1,1,64,26,"wood");
wallH(0,0,BUILDING_RIGHT); wallH(BUILDING_BOTTOM,0,BUILDING_RIGHT);
wallV(0,0,BUILDING_BOTTOM); wallV(BUILDING_RIGHT,0,BUILDING_BOTTOM);
// Entrada e trilhas de jardim: sem vias urbanas ou trânsito.
for (const y of [12,13,14]) FLOOR[y][BUILDING_RIGHT]="gardenPath";
fill(66,12,90,14,"gardenPath");
fill(66,1,68,30,"gardenPath");
fill(4,28,68,29,"gardenPath");
fill(67,28,68,37,"gardenPath");
fill(4,33,89,34,"gardenPath");
for (const x of [10,25,43,58,82]) fill(x,29,x+1,37,"gardenPath");
fill(13,30,22,32,"soil");
fill(28,35,39,36,"soil");
fill(46,30,55,32,"soil");
fill(71,35,79,36,"soil");
fill(74,2,75,30,"gardenPath");
fill(69,7,89,8,"gardenPath");
fill(69,20,89,21,"gardenPath");
fill(78,3,86,5,"soil");
fill(78,16,86,18,"soil");
fill(72,23,80,25,"soil");
// Bosque e pomar contínuos, sem piscina nem praia.
fill(91,12,100,14,"gardenPath");fill(90,3,91,31,"gardenPath");
fill(93,8,99,10,"soil");fill(93,16,100,19,"soil");fill(94,23,99,26,"soil");
fill(91,29,100,30,"gardenPath");fill(1,37,100,37,"gardenPath");
fill(92,6,99,7,"deck");
// Stone access through the demonstration field uses the unplanted verge.
fill(92,8,92,11,"gardenPath");
fill(93,11,99,11,"gardenPath");
// Small paved clearing surrounding the original fountain and connecting to the main path.
for(let y=8;y<=12;y++)for(let x=80;x<=86;x++)if(Math.hypot(x+.5-83.5,y+.5-10.5)<3.3)FLOOR[y][x]="gardenPath";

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

// Lado direito: Sala de Música (em cima, pode conversar e tocar) | Sala de Lazer (embaixo, pode falar)
fill(44, 1, 52, 26, "purple");
wallV(43, 1, 26);
for (const y of [12, 13, 14]) FLOOR[y][43] = "wood";
wallH(11, 44, 52, [47, 48]); // parede entre as duas, com porta
// Sala SDR e espaço de expansão integrados ao corredor interno.
wallV(53,1,26);
for (const y of [12,13,14]) FLOOR[y][53]="wood";
fill(54,1,64,10,"carpetBlue");
// Banheiro no canto da Sala SDR (porta aberta na parede do lado esquerdo)
wallV(61,1,10); wallH(6,61,64); fill(62,1,64,5,"carpetGreen"); for(let y=1;y<=5;y++) FLOOR[y][61]="carpetBlue"; wallH(11,62,64,[62,63]); fill(62,7,64,10,"tile");
wallH(11,54,64,[58,59,62,63]);
fill(54,16,64,26,"carpet");
wallH(15,54,64,[58,59]);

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
  { id: "musica", name: "Sala de Música", x0: 44, y0: 1, x1: 52, y1: 10 },
  { id: "lazer", name: "Sala de Lazer", x0: 44, y0: 15, x1: 52, y1: 26 },
  { id: "banheiro", name: "Banheiro", x0: 62, y0: 7, x1: 64, y1: 10, private: true, door: door(62,12,10) },
  { id: "sdr", name: "Sala SDR", team: "sdr", x0: 54, y0: 1, x1: 64, y1: 10, private: true, door: door(58,12,10) },
  { id: "onboarding", name: "Sala de Onboarding", x0: 54, y0: 16, x1: 64, y1: 26, door: door(58,14,16) },
  { id: "jardim", name: "Praça e jardim", x0: 69, y0: 1, x1: 90, y1: 30 },
  { id: "jardim-sul", name: "Jardim dos Ipês", x0: 1, y0: 28, x1: 90, y1: 36 },
  { id:"pomar",name:"Bosque das Cerejeiras",x0:91,y0:1,x1:101,y1:36 },
  { id:"trilha",name:"Trilha do bosque",x0:1,y0:37,x1:101,y1:37 },
];

/** "Cada mesa é um espaço": quem está dentro conversa só entre si (como no Spot). */
export interface DeskSpace {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** onde fica o nome (em tiles); padrão: logo abaixo da área */
  labelY?: number;
}
export const SPACES: DeskSpace[] = [
  { id: "m-chefes", name: "Mesa dos Chefes", x0: 1, y0: 2, x1: 8, y1: 4 },
  { id: "m-processos", name: "Mesa de Processos", x0: 10, y0: 2, x1: 17, y1: 4 },
  { id: "m-dev", name: "Time de Dev", x0: 19, y0: 2, x1: 26, y1: 4 },
  { id: "m-helpdesk", name: "Mesa do HelpDesk", x0: 1, y0: 17, x1: 9, y1: 23 },
  { id: "m-infra", name: "Mesa de Infra", x0: 12, y0: 17, x1: 19, y1: 23 },
  { id: "m-marketing", name: "Mesa de Marketing", x0: 25, y0: 17, x1: 32, y1: 19 },
  { id:"m-sdr",name:"Estações SDR",x0:54,y0:2,x1:60,y1:8 },
  { id:"m-onb-gem-1",name:"Onboarding Gemini Enterprise",x0:55,y0:17,x1:57,y1:19,labelY:18.5 },
  { id:"m-onb-gem-2",name:"Onboarding Gemini Enterprise",x0:61,y0:17,x1:63,y1:19,labelY:18.5 },
  { id:"m-onb-ws-1",name:"Onboarding Workspace",x0:55,y0:21,x1:57,y1:23,labelY:22.5 },
  { id:"m-onb-ws-2",name:"Onboarding Workspace",x0:61,y0:21,x1:63,y1:23,labelY:22.5 },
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
  | "server" | "beanbag" | "poster" | "pingpong" | "arcade" | "gameTable" | "speaker" | "tape" | "cone" | "onbTable" | "trophy" | "mic" | "piano" | "guitar" | "toilet" | "sink" | "petBed" | "petBowl" | "bin" | "cloudConsole" | "pool";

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
  game?: "chess" | "ttt" | "pool";
  /** pés de um mural (id do mural) */
  mural?: string;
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
// obra na sala: faixas zebradas e cones
add("tape", 3, 10, 3, 1, false);
add("tape", 4, 1.5, 1, 3.5, false);
add("tape", 1, 6, 3, 1, false);
for (const [cx, cy] of [[2.7, 9.5], [6, 9.5], [1, 5.5], [7, 1.5], [4.6, 5.4]] as const) add("cone", cx, cy, 1, 1, false);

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
add("poster", 21, 8, 3, 1, true, { mural: "dev" }); // pés do mural do Dev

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
add("poster", 8, 20, 3, 1, true, { mural: "mural" }); // pés do mural (só colisão; o mural é desenhado à parte)
add("sofa", 2, 24, 2, 1, true, { color: "#7aa6c9", facing: "up" }); // sofá de 2 lugares do HelpDesk
add("sofa", 6, 24, 3, 1, true, { color: "#7aa6c9", facing: "up" }); // sofá de 3 lugares, nos fundos
add("plant", 1, 16);
add("bigPlant", 10, 26);
add("plant", 1, 26);

// Infra — 5
desk(13, 18, "#64748b", "dual");
desk(17, 18, "#0ea5e9", "dual");
desk(13, 22, "#f97316", "laptop");
desk(17, 22, "#a855f7", "dual");
desk(19, 23, "#10b981", "laptop");
add("poster", 20.2, 20, 3, 1, true, { mural: "infra" }); // pés do mural da Infra (onde ficavam 2 servidores)
add("server", 21, 17, 2, 1);
add("cloudConsole", 19, 16, 2, 1, true, { id: "cloud" }); // Central Cloud: painel pra consertar a energia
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
add("poster", 27, 20, 3, 1, true, { mural: "marketing" }); // pés do mural do Marketing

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
add("bin", 42, 20, 1, 1, false, { id: "bin-copa" });

// Sala de Música — sofás de frente pro telão e pufes (só ouvir)
add("rug", 46, 3.6, 5, 3, false, { color: "disco" }); // pista de dança: tapete de discoteca
add("piano", 44, 2, 2, 1, true);
add("chair", 44.5, 3.4, 1, 1, false, { facing: "up", seatStyle: "cafe", id: "piano-stool" }); // banquinho do piano: sentou, aparecem as teclas
add("guitar", 51, 3, 1, 1, true);
add("sofa", 45, 7, 3, 1, true, { color: "#b83e4d", facing: "up" }); // sofás de couro
add("sofa", 49, 7, 3, 1, true, { color: "#b83e4d", facing: "up" });
add("beanbag", 51, 4, 1, 1, true, { color: "#ec4899" });
add("beanbag", 44, 6, 1, 1, true, { color: "#3b82f6" });
add("beanbag", 52, 7, 1, 1, true, { color: "#facc15" });
add("beanbag", 44, 9, 1, 1, true, { color: "#22c55e" });
add("beanbag", 51, 9, 1, 1, true, { color: "#f97316" });
add("lamp", 52, 5);
// Sala de Lazer — pingue-pongue, fliperamas e sofá pra conversar
add("pingpong", 46, 16, 4, 2);
add("arcade", 51, 15);
add("arcade", 52, 19);
add("plant", 44, 10);
add("speaker", 45, 1);
add("speaker", 51, 1);
add("plant", 52, 10);
add("bigPlant", 44, 26);
add("bigPlant", 52, 26);
add("plant", 44, 21);
add("pool", 47, 19, 4, 2, true, { game: "pool" }); // mesa de sinuca (1 contra 1)
add("sofa", 46.5, 22, 3, 1, true, { facing: "up" });
// mesas de jogos de tabuleiro (xadrez e jogo da velha), cada uma com 2 cadeiras
add("gameTable", 46, 24, 1, 1, true, { game: "chess" });
add("chair", 45, 24, 1, 1, false, { facing: "right", seatStyle: "conference" });
add("chair", 47, 24, 1, 1, false, { facing: "left", seatStyle: "conference" });
add("gameTable", 50, 24, 1, 1, true, { game: "ttt" });
add("chair", 49, 24, 1, 1, false, { facing: "right", seatStyle: "conference" });
add("chair", 51, 24, 1, 1, false, { facing: "left", seatStyle: "conference" });

// Nova sala SDR: três estações fixas.
desk(55,3,"#3b82f6","headset"); desk(58,3,"#14b8a6","headset"); desk(58,6,"#f59e0b","laptop");
add("shelf",54,6,1,2,true,{facing:"right"});
add("sofa",55,9,3,1,true,{color:"#835072",facing:"up"}); add("plant",54,10); add("plant",60,10);
// Banheiro: vaso (dá pra sentar), duas pias com espelho, tapete e plantinha
add("toilet",64,7,1,1,true,{facing:"down"});
add("sink",62,7,1,1,true); add("sink",63,7,1,1,true);
add("rug",62.3,9,2.4,1.4,false,{color:"#3d8f9c"});
add("plant",64,10);
add("bin",62,10,1,1,false,{id:"bin-banheiro"});
// Cantinho de descanso: pufes e tapete
add("rug",62,2,3,3,false,{color:"#8a6fa8"});
add("beanbag",62,1,1,1,true,{color:"#f472b6"}); add("beanbag",64,1,1,1,true,{color:"#22c55e"});
add("plant",62,5);
// Sala de Onboarding: 4 mesas fixas (sem dono) com 4 notebooks e 4 cadeiras cada.
{
  const tables: [string, number, number, string][] = [
    ["onb-gem-1", 55, 18, "#4d7cf6"], ["onb-gem-2", 61, 18, "#4d7cf6"],
    ["onb-ws-1", 55, 22, "#1fa97a"], ["onb-ws-2", 61, 22, "#1fa97a"],
  ];
  for (const [id, x, y, color] of tables) {
    add("onbTable", x, y, 3, 1, true, { id, color });
    for (const cx of [x + 0.25, x + 1.75]) {
      add("chair", cx, y - 1, 1, 1, false, { facing: "down", seatStyle: "conference" });
      add("chair", cx, y + 1, 1, 1, false, { facing: "up", seatStyle: "conference" });
    }
  }
  // prateleiras com troféus nas duas paredes laterais
  for (const [sx, sy] of [[54, 17], [54, 21], [64.5, 17], [64.5, 21]] as const) {
    add("shelf", sx, sy, 1, 2, true, { facing: "right" });
    add("trophy", sx, sy, 1, 1, false, { id: "plaque" });
    add("trophy", sx, sy + 1, 1, 1, false, { id: sy === 17 ? "cup" : "totem" });
  }
  add("rug", 55, 24.55, 9, 2.2, false, { color: "#365766" });
  add("sofa", 55, 25, 2, 1, true, { color: "#4d7cf6", facing: "up" });
  add("sofa", 62, 25, 2, 1, true, { color: "#1fa97a", facing: "up" });
  add("coffeeTable", 58.5, 25, 2, 1);
  add("plant", 54, 16); add("plant", 64, 16); add("bigPlant", 54, 26); add("bigPlant", 64, 26);
  add("lamp", 57.3, 25.2);
}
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
export const SEATS: Seat[] = [];
export function buildSeats() {
  SEATS.length = 0;
  for (const f of FURNITURE) {
    if (f.kind === "chair") {
      const cx = (f.x + f.w / 2) * TILE, cy = (f.y + f.h / 2) * TILE;
      SEATS.push({ x: cx, y: cy, cx, cy, facing: f.facing ?? "down", furniture: f });
    }
  }
  // sofás e pufes: um lugar por tile
  for (const f of FURNITURE) {
    if (f.kind !== "sofa" && f.kind !== "beanbag" && f.kind !== "toilet") continue;
    for (let i = 0; i < f.w; i++) {
      const cx = (f.x + i + 0.5) * TILE, cy = (f.y + 0.5) * TILE;
      SEATS.push({ x: cx, y: cy, cx, cy, facing: f.kind === "beanbag" || f.kind === "toilet" ? "down" : f.facing ?? "down", furniture: f });
    }
  }
}
buildSeats();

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
function buildChairCells() {
  chairCells.clear();
  for (const seat of SEATS.filter(s => s.furniture.kind === "chair")) {
    for (let y = Math.floor((seat.cy-18)/TILE); y <= Math.floor((seat.cy+18)/TILE); y++)
      for (let x = Math.floor((seat.cx-24)/TILE); x <= Math.floor((seat.cx+24)/TILE); x++) {
        const key = y * COLS + x;
        chairCells.set(key, [...(chairCells.get(key) ?? []), seat]);
      }
  }
}
buildChairCells();

export const isSolid = (tx: number, ty: number) =>
  ty < 0 || ty >= ROWS || tx < 0 || tx >= COLS ? true : SOLID[ty][tx];

export type TileFilter = (tx: number, ty: number) => boolean;

/** Pés: colisão com paredes, permissões e a área real dos móveis. */
export function isBlocked(x: number, y: number, allowed?: TileFilter, ignore?: Furn): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return true;
  const r = FOOT_R, ry = r / 2;
  const x0 = Math.floor((x-r)/TILE), x1 = Math.floor((x+r)/TILE);
  const y0 = Math.floor((y-ry)/TILE), y1 = Math.floor((y+ry)/TILE);
  for (let ty=y0; ty<=y1; ty++) for (let tx=x0; tx<=x1; tx++) {
    if (tx<0 || tx>=COLS || ty<0 || ty>=ROWS || FLOOR[ty][tx]==="wall" || (allowed && !allowed(tx,ty))) return true;
  }
  if (Math.abs(y-8*TILE)<ry+2 && FARM_RAILS.some(tx=>x>tx*TILE-r && x<(tx+1)*TILE+r)) return true;
  if (Math.hypot((x-LOTUS_POND.x*TILE)/(LOTUS_POND.rx*TILE+r),(y-LOTUS_POND.y*TILE)/(LOTUS_POND.ry*TILE+ry)) < 1) return true;
  if(Math.hypot(x-FOUNTAIN.x*TILE,y-FOUNTAIN.y*TILE)<FOUNTAIN.r*TILE+r)return true;
  for(const t of OUTDOOR_TREES)if(Math.abs(x-(t.x+.5)*TILE)<r+6&&Math.abs(y-(t.y+.5)*TILE)<ry+6)return true;
  for(const t of OUTDOOR_BENCHES)if(Math.abs(x-(t.x+.5)*TILE)<r+23&&Math.abs(y-(t.y+.5)*TILE)<ry+5)return true;
  for(const [tx,ty] of GARDEN_LANTERNS){
    if(Math.abs(x-(tx+.5)*TILE)<r+4 && Math.abs(y-(ty+.5)*TILE)<ry+4)return true;
  }
  for(const [tx,ty] of GARDEN_TRELLISES){
    if(Math.abs(x-(tx+.5)*TILE)<r+18 && Math.abs(y-(ty+.5)*TILE)<ry+6)return true;
  }
  let nearSolid=false;
  for(let ty=y0;ty<=y1;ty++) for(let tx=x0;tx<=x1;tx++) if(SOLID[ty][tx]) nearSolid=true;
  if(nearSolid) for (const f of FURNITURE) {
    if (!f.solid || f === ignore) continue;
    if (x+r > f.x*TILE && x-r < (f.x+f.w)*TILE && y+ry > f.y*TILE && y-ry < (f.y+f.h)*TILE) return true;
  }
  const chairs = chairCells.get(Math.floor(y/TILE)*COLS + Math.floor(x/TILE));
  return !!chairs?.some(s => s.furniture!==ignore && Math.abs(x-s.cx)<14+r && Math.abs(y-s.cy)<12+ry);
}
export function clearSegment(from: Point, to: Point, allowed?: TileFilter, ignore?: Furn) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/3));
  for(let i=1;i<=steps;i++) {
    const t=i/steps;
    if(isBlocked(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t,allowed,ignore)) return false;
  }
  return true;
}
export function seatApproaches(s: Seat, from: Point, allowed?: TileFilter): Point[] {
  const directions = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]];
  const points: Point[]=[];
  for (const distance of [20,24,28,32,40,48]) for(const [dx,dy] of directions) {
    const n=Math.hypot(dx,dy);
    const p={x:s.cx+dx/n*distance,y:s.cy+dy/n*distance};
    if (!isBlocked(p.x,p.y,allowed) && clearSegment(p,s,allowed,s.furniture)) points.push(p);
  }
  return points.sort((a,b)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(b.x-from.x,b.y-from.y));
}

export const tileCenter = (tx: number, ty: number): Point => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });

/** Grade de meio tile; todos os segmentos são validados. */
export function findPath(from: Point, target: Point, allowed: TileFilter = () => true): Point[] {
  if (isBlocked(from.x,from.y,allowed)) return [];
  if (clearSegment(from,target,allowed)) return Math.hypot(target.x-from.x,target.y-from.y)<.01 ? [] : [target];
  const unit=TILE/2, cols=COLS*2, rows=ROWS*2;
  const center=(id:number)=>({x:(id%cols+.5)*unit,y:(Math.floor(id/cols)+.5)*unit});
  const queue:number[]=[], prev=new Map<number,number>();
  const fx=Math.floor(from.x/unit), fy=Math.floor(from.y/unit);
  for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
    const x=fx+dx,y=fy+dy,id=y*cols+x;
    if(x<0||x>=cols||y<0||y>=rows||!clearSegment(from,center(id),allowed)) continue;
    queue.push(id); prev.set(id,-1);
  }
  let best=-1, bestDistance=Infinity, exact=false;
  for(let i=0;i<queue.length;i++) {
    const id=queue[i], p=center(id), d=Math.hypot(p.x-target.x,p.y-target.y);
    if(d<bestDistance) {best=id;bestDistance=d;}
    if(d<=unit*2 && clearSegment(p,target,allowed)) {best=id;exact=true;break;}
    const x=id%cols,y=Math.floor(id/cols);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx=x+dx,ny=y+dy,nid=ny*cols+nx;
      if(nx<0||nx>=cols||ny<0||ny>=rows||prev.has(nid)||!clearSegment(p,center(nid),allowed)) continue;
      prev.set(nid,id);queue.push(nid);
    }
  }
  if(best<0 || (!exact && bestDistance>TILE*2)) return [];
  const nodes:Point[]=[];
  for(let id=best;id!==-1;id=prev.get(id)!) nodes.unshift(center(id));
  if(exact) nodes.push(target);
  const route:Point[]=[];let current=from;
  for(let i=0;i<nodes.length;) {
    if(!clearSegment(current,nodes[i],allowed)) return [];
    let next=i;
    while(next+1<nodes.length&&clearSegment(current,nodes[next+1],allowed)) next++;
    current=nodes[next];route.push(current);i=next+1;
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
  if (zoneAt(a).silent || zoneAt(b).silent) return 0;
  const za = zoneAt(a), zb = zoneAt(b);
  // focado/ausente não escuta nem fala com ninguém, nem no mesmo ambiente (nem na Daily)
  if (a.status !== "disponivel" || b.status !== "disponivel") return 0;
  // mesmo ambiente (sala, Copa, Lazer): todos se ouvem, sem depender da distância
  if (za.id === zb.id && !["corredor","jardim","jardim-sul","pomar","trilha"].includes(za.id)) {
    return 1;
  }
  if (za.private || zb.private) return 0;
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d <= HEAR_FULL) return 1;
  if (d >= HEAR_MAX) return 0;
  return 1 - (d - HEAR_FULL) / (HEAR_MAX - HEAR_FULL);
}

/** "Perto" para o chat (ignora status). */
export function isNear(a: Point, b: Point): boolean {
  const za = zoneAt(a), zb = zoneAt(b);
  if (za.private || zb.private || za.silent || zb.silent || za.id === "musica" || zb.id === "musica") return za.id === zb.id;
  return Math.hypot(a.x - b.x, a.y - b.y) <= HEAR_MAX * 1.2;
}

/** Slots livres da sala de expansão. A ativação é monotônica e idempotente, sem sobrepor salas. */
const EXTRA_KEY="movtec-expansion-v1";
// A sala virou a Sala de Onboarding (mesas fixas): não há mais mesas de expansão.
export const EXTRA_SLOTS:{id:string;x:number;y:number}[]=[];
const enabledSlots=new Set<string>();
export const extraDeskIds=()=>[...enabledSlots].sort();
export function activateExtraDesk(id:string):boolean {
 const slot=EXTRA_SLOTS.find(s=>s.id===id);if(!slot||enabledSlots.has(id))return false;
 const {x,y}=slot;
 const table:Furn={kind:"desk",x,y,w:2,h:1,solid:true,id,color:"#68859c",variant:"dual"};
 const chair:Furn={kind:"chair",x,y:y+1,w:2,h:1,solid:false,deskId:id,facing:"up"};
 FURNITURE.push(table,chair);
 DESKS.push({id,x,y,w:2,color:"#68859c",variant:"dual",zoneId:"flex",n:EXTRA_SLOTS.indexOf(slot)+1});
 for(let tx=x;tx<x+2;tx++)SOLID[y][tx]=true;
 const cx=(x+1)*TILE,cy=(y+1.5)*TILE;
 const s:Seat={x:cx,y:cy,cx,cy,furniture:chair,facing:"up"};SEATS.push(s);
 for(let ty=Math.floor((cy-18)/TILE);ty<=Math.floor((cy+18)/TILE);ty++)for(let tx=Math.floor((cx-24)/TILE);tx<=Math.floor((cx+24)/TILE);tx++){const k=ty*COLS+tx;chairCells.set(k,[...(chairCells.get(k)??[]),s]);}
 enabledSlots.add(id);try{localStorage.setItem(EXTRA_KEY,JSON.stringify(extraDeskIds()));}catch{/* storage unavailable */}
 return true;
}
try{const v:unknown=JSON.parse(localStorage.getItem(EXTRA_KEY)??"[]");if(Array.isArray(v))for(const id of v)if(typeof id==="string")activateExtraDesk(id);}catch{/* no storage */}

// ------------------------------------------------------------------ layout editável (mesas, murais, data center)
export interface LayoutState { ts: number; moves: Record<string, { dx: number; dy: number }>; removed: string[] }
export interface LayoutItem { key: string; label: string; kind: "desk" | "mural" | "server"; parts: Furn[]; removable: boolean }
const LAYOUT_KEY = "movtec-layout-v1";
export const layoutVersion = { n: 0 };
const ORIG = new Map<Furn, { x: number; y: number }>();
const MURAL_ORIG = new Map<string, { x: number; z: number }>();
const INDOOR = new Set<Floor>(["wood", "darkWood", "carpet", "carpetBlue", "carpetGreen", "purple", "meeting", "tile"]);
for (const f of FURNITURE) ORIG.set(f, { x: f.x, y: f.y });
for (const m of MURALS) MURAL_ORIG.set(m.id, { x: m.x, z: m.z });

export const LAYOUT_ITEMS: LayoutItem[] = [
  ...FURNITURE.filter(f => f.kind === "desk" && f.id && !f.id.startsWith("mesa-flex")).map(f => ({
    key: f.id!, label: "Mesa", kind: "desk" as const, removable: false,
    parts: FURNITURE.filter(o => o === f || o.deskId === f.id),
  })),
  ...FURNITURE.filter(f => f.kind === "poster" && f.mural).map(f => ({
    key: "mural:" + f.mural, label: MURALS.find(m => m.id === f.mural)?.name ?? "Mural", kind: "mural" as const, removable: false, parts: [f],
  })),
  ...FURNITURE.filter(f => f.kind === "server").map(f => ({
    key: `server:${f.x}-${f.y}`, label: "Data center", kind: "server" as const, removable: true, parts: [f],
  })),
];
for (const it of LAYOUT_ITEMS) if (it.kind === "desk") it.label = "Mesa " + (DESKS.find(d => d.id === it.key)?.n ?? "") + " · " + (zoneOfTile(Math.floor(it.parts[0].x), Math.floor(it.parts[0].y)).name ?? "");
export const layoutItem = (key: string) => LAYOUT_ITEMS.find(i => i.key === key);

export function rebuildWorld() {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) SOLID[y][x] = FLOOR[y][x] === "wall";
  for (const f of FURNITURE) {
    if (!f.solid) continue;
    for (let y = Math.floor(f.y); y < Math.ceil(f.y + f.h); y++)
      for (let x = Math.floor(f.x); x < Math.ceil(f.x + f.w); x++) if (SOLID[y]?.[x] !== undefined) SOLID[y][x] = true;
  }
  buildSeats();
  buildChairCells();
  for (const d of DESKS) {
    const f = FURNITURE.find(o => o.kind === "desk" && o.id === d.id);
    if (!f) continue;
    d.x = f.x; d.y = f.y;
    if (d.zoneId !== "flex") { const z = zoneOfTile(Math.floor(f.x), Math.floor(f.y)); d.zoneId = z.id; d.team = z.team; }
  }
  for (const d of DESKS) d.n = DESKS.filter(o => o.zoneId === d.zoneId).indexOf(d) + 1;
  layoutVersion.n++;
}

export const emptyLayout = (): LayoutState => ({ ts: 0, moves: {}, removed: [] });

/** Aplica o estado absoluto (a partir das posições originais). */
export function applyLayout(st: LayoutState) {
  for (const it of LAYOUT_ITEMS) {
    const hidden = st.removed.includes(it.key), mv = st.moves[it.key] ?? { dx: 0, dy: 0 };
    for (const f of it.parts) {
      const o = ORIG.get(f)!;
      f.x = o.x + mv.dx; f.y = o.y + mv.dy;
      const present = FURNITURE.includes(f);
      if (hidden && present) FURNITURE.splice(FURNITURE.indexOf(f), 1);
      if (!hidden && !present) FURNITURE.push(f);
    }
    if (it.kind === "mural") {
      const m = MURALS.find(k => "mural:" + k.id === it.key), o = m && MURAL_ORIG.get(m.id);
      if (m && o) { m.x = o.x + mv.dx; m.z = o.z + mv.dy; }
    }
  }
  rebuildWorld();
}

/** Pode colocar o item deslocado (dx,dy) em relação à posição original? */
export function layoutFits(it: LayoutItem, dx: number, dy: number): boolean {
  const mine = new Set(it.parts);
  for (const f of it.parts) {
    const o = ORIG.get(f)!, x = o.x + dx, y = o.y + dy;
    if (x < 0 || y < 0 || x + f.w > COLS || y + f.h > ROWS) return false;
    for (let ty = Math.floor(y + 0.001); ty < Math.ceil(y + f.h - 0.001); ty++)
      for (let tx = Math.floor(x + 0.001); tx < Math.ceil(x + f.w - 0.001); tx++)
        if (!INDOOR.has(FLOOR[ty][tx])) return false;
    for (const g of FURNITURE) {
      if (mine.has(g) || g.kind === "rug" || g.kind === "lamp" && !g.solid) continue;
      if (!g.solid && g.kind !== "chair") continue;
      if (x < g.x + g.w - 0.05 && x + f.w > g.x + 0.05 && y < g.y + g.h - 0.05 && y + f.h > g.y + 0.05) return false;
    }
  }
  return true;
}

export const loadLayout = (): LayoutState => {
  try {
    const v = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "null") as LayoutState | null;
    if (v && typeof v.ts === "number" && v.moves && typeof v.moves === "object" && Array.isArray(v.removed)) return v;
  } catch { /* sem storage */ }
  return emptyLayout();
};
export const saveLayout = (st: LayoutState) => { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(st)); } catch { /* sem storage */ } };
{ const st = loadLayout(); if (st.ts) applyLayout(st); }
