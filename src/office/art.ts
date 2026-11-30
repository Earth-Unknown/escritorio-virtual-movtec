import { COLS, FLOOR, FURNITURE, ROWS, TILE, WORLD_H, WORLD_W, ZONES, type Furn } from "./world";

/** Escala do mapa pré-renderizado (2 = nítido em telas retina). */
export const MAP_RES = 2;

type Ctx = CanvasRenderingContext2D;

function r(ctx: Ctx, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function rr(ctx: Ctx, x: number, y: number, w: number, h: number, rad: number, c: string) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
  ctx.fill();
}
function circle(ctx: Ctx, x: number, y: number, rad: number, c: string) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
}

// ------------------------------------------------------------------ chão
function drawFloorTile(ctx: Ctx, tx: number, ty: number) {
  const x = tx * TILE, y = ty * TILE, f = FLOOR[ty][tx];
  switch (f) {
    case "wood": {
      r(ctx, x, y, TILE, TILE, "#ead6b4");
      for (let i = 0; i < 4; i++) {
        r(ctx, x, y + i * 8 + 7, TILE, 1, "#dcc49c");
        const seam = ((tx * 3 + ty * 5 + i * 7) % 4) * 8 + 4;
        r(ctx, x + seam, y + i * 8, 1, 7, "#dfc8a2");
      }
      break;
    }
    case "carpet": {
      r(ctx, x, y, TILE, TILE, "#a3a8b5");
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
        if ((i + j) % 2 === 0) r(ctx, x + i * 8, y + j * 8, 8, 8, "#9ca1ae");
      break;
    }
    case "purple": {
      r(ctx, x, y, TILE, TILE, "#8184d6");
      for (let i = 0; i < 4; i++) r(ctx, x, y + i * 8, TILE, 4, "#787bcc");
      break;
    }
    case "meeting": {
      r(ctx, x, y, TILE, TILE, "#b4c3e2");
      r(ctx, x, y, TILE, 1, "#a7b7d8");
      r(ctx, x, y, 1, TILE, "#a7b7d8");
      break;
    }
    case "tile": {
      r(ctx, x, y, TILE, TILE, "#f3f3f7");
      r(ctx, x, y + 15, TILE, 1, "#e0e0ea");
      r(ctx, x + 15, y, 1, TILE, "#e0e0ea");
      r(ctx, x, y + 31, TILE, 1, "#e0e0ea");
      r(ctx, x + 31, y, 1, TILE, "#e0e0ea");
      break;
    }
    case "wall": {
      const below = ty + 1 < ROWS ? FLOOR[ty + 1][tx] : "wall";
      if (below !== "wall") {
        // parede vista de frente
        r(ctx, x, y, TILE, TILE, "#c7d0e8");
        r(ctx, x, y, TILE, 8, "#5b6992");
        r(ctx, x, y + 8, TILE, 2, "#e2e7f5");
        r(ctx, x, y + TILE - 4, TILE, 4, "#9aa6c8");
        r(ctx, x + 15, y + 10, 1, TILE - 14, "#b9c3df");
      } else {
        r(ctx, x, y, TILE, TILE, "#5b6992");
        r(ctx, x + 2, y + 2, TILE - 4, TILE - 4, "#64729c");
      }
      break;
    }
  }
}

// ------------------------------------------------------------------ móveis
function drawChair(ctx: Ctx, cx: number, cy: number, facing: Furn["facing"]) {
  if (facing === "up") {
    rr(ctx, cx - 9, cy - 6, 18, 14, 4, "#3e4152");
    rr(ctx, cx - 10, cy + 4, 20, 8, 4, "#2c2e3b");
  } else if (facing === "down") {
    rr(ctx, cx - 10, cy - 10, 20, 8, 4, "#2c2e3b");
    rr(ctx, cx - 9, cy - 4, 18, 14, 4, "#3e4152");
  } else {
    rr(ctx, cx - 8, cy - 8, 16, 16, 4, "#3e4152");
  }
}

function drawDesk(ctx: Ctx, f: Furn) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE;
  // tampo e pés
  r(ctx, x + 2, y + 22, 3, 10, "#9aa0b4");
  r(ctx, x + w - 5, y + 22, 3, 10, "#9aa0b4");
  rr(ctx, x + 1, y + 6, w - 2, 18, 3, "#fafbff");
  r(ctx, x + 1, y + 21, w - 2, 3, "#d6d9e6");
  // monitor
  const mx = x + w / 2 - 13;
  r(ctx, mx + 11, y + 4, 4, 6, "#2b2d3a");
  rr(ctx, mx, y - 8, 26, 14, 2, "#2b2d3a");
  r(ctx, mx + 2, y - 6, 22, 10, f.color ?? "#3b9cff");
  r(ctx, mx + 4, y - 4, 10, 2, "#ffffff99");
  r(ctx, mx + 4, y - 1, 14, 1, "#ffffff66");
  // teclado, mouse e caneca
  r(ctx, x + w / 2 - 10, y + 12, 20, 5, "#c9ccd8");
  r(ctx, x + w / 2 + 13, y + 13, 4, 5, "#c9ccd8");
  rr(ctx, x + 6, y + 10, 7, 8, 2, "#ffffff");
  r(ctx, x + 7, y + 11, 5, 2, "#7a4b2a");
  // plantinha/objeto à direita
  circle(ctx, x + w - 9, y + 11, 4, "#45b36b");
}

function drawPlant(ctx: Ctx, f: Furn, big: boolean) {
  const cx = (f.x + 0.5) * TILE, by = (f.y + 1) * TILE - 2;
  rr(ctx, cx - 8, by - 12, 16, 12, 3, "#c8693a");
  r(ctx, cx - 8, by - 12, 16, 3, "#a9552e");
  const leaves = big
    ? [[-9, -20, 9], [9, -20, 9], [0, -30, 10], [-5, -38, 7], [6, -36, 7], [0, -18, 8]]
    : [[-6, -16, 6], [6, -16, 6], [0, -22, 7]];
  for (const [dx, dy, s] of leaves) circle(ctx, cx + dx, by + dy, s, "#2f9e5f");
  for (const [dx, dy, s] of leaves) circle(ctx, cx + dx - 2, by + dy - 2, s * 0.55, "#4cc27a");
}

function drawShelf(ctx: Ctx, f: Furn) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE;
  r(ctx, x + 1, y - 16, w - 2, TILE + 14, "#8b5a3c");
  r(ctx, x + 3, y - 14, w - 6, TILE + 8, "#6e4630");
  const colors = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#f3f4f6"];
  for (let row = 0; row < 3; row++) {
    const sy = y - 13 + row * 15;
    r(ctx, x + 3, sy + 12, w - 6, 2, "#8b5a3c");
    for (let i = 0, bx = x + 5; bx < x + w - 8; i++) {
      const bw = 3 + ((i * 7 + row * 3 + f.x) % 3);
      const bh = 8 + ((i + row) % 3);
      r(ctx, bx, sy + 12 - bh, bw, bh, colors[(i + row * 2 + f.x) % colors.length]);
      bx += bw + 1;
    }
  }
}

function drawSofa(ctx: Ctx, f: Furn, up: boolean) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE, c = f.color ?? "#f0a27a";
  const dark = "#00000022";
  if (!up) {
    rr(ctx, x + 2, y - 4, w - 4, 16, 5, c); // encosto
    r(ctx, x + 2, y + 8, w - 4, 4, dark);
    rr(ctx, x, y + 6, w, 22, 6, c);
    for (let i = 1; i < f.w; i++) r(ctx, x + i * TILE, y + 10, 1, 16, dark);
    rr(ctx, x - 2, y + 2, 8, 26, 4, c);
    rr(ctx, x + w - 6, y + 2, 8, 26, 4, c);
  } else {
    rr(ctx, x, y + 2, w, 22, 6, c);
    for (let i = 1; i < f.w; i++) r(ctx, x + i * TILE, y + 4, 1, 16, dark);
    rr(ctx, x + 2, y + 18, w - 4, 14, 5, c); // encosto
    r(ctx, x + 2, y + 18, w - 4, 3, dark);
    rr(ctx, x - 2, y + 2, 8, 28, 4, c);
    rr(ctx, x + w - 6, y + 2, 8, 28, 4, c);
  }
}

function drawFurniture(ctx: Ctx, f: Furn) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE, h = f.h * TILE;
  switch (f.kind) {
    case "rug":
      rr(ctx, x, y, w, h, 10, f.color ?? "#f0c987");
      rr(ctx, x + 6, y + 6, w - 12, h - 12, 7, "#ffffff33");
      break;
    case "desk":
      drawDesk(ctx, f);
      break;
    case "chair":
      drawChair(ctx, x + w / 2, y + h / 2, f.facing);
      break;
    case "plant":
      drawPlant(ctx, f, false);
      break;
    case "bigPlant":
      drawPlant(ctx, f, true);
      break;
    case "shelf":
      drawShelf(ctx, f);
      break;
    case "sofa":
      drawSofa(ctx, f, false);
      break;
    case "sofaUp":
      drawSofa(ctx, f, true);
      break;
    case "coffeeTable":
      rr(ctx, x + 4, y + 6, w - 8, h - 10, 8, "#b9875a");
      rr(ctx, x + 6, y + 6, w - 12, h - 14, 6, "#cf9c6b");
      circle(ctx, x + w / 2 - 8, y + 14, 4, "#ffffff");
      r(ctx, x + w / 2 + 2, y + 10, 10, 7, "#f59e0b");
      break;
    case "meetingTable":
      rr(ctx, x, y + 4, w, h - 4, 14, "#a0714a");
      rr(ctx, x + 4, y + 6, w - 8, h - 12, 12, "#c18f61");
      for (let i = 0; i < 4; i++) {
        r(ctx, x + 20 + i * 64, y + 12, 18, 12, "#2b2d3a");
        r(ctx, x + 22 + i * 64, y + 14, 14, 8, "#8fb5ff");
        r(ctx, x + 20 + i * 64, y + h - 24, 18, 12, "#2b2d3a");
        r(ctx, x + 22 + i * 64, y + h - 22, 14, 8, "#ffd38f");
      }
      break;
    case "pingpong":
      r(ctx, x + 6, y + h - 6, 4, 6, "#555");
      r(ctx, x + w - 10, y + h - 6, 4, 6, "#555");
      rr(ctx, x, y, w, h - 6, 3, "#2f9e6b");
      r(ctx, x + 2, y + 2, w - 4, 2, "#fff");
      r(ctx, x + 2, y + h - 10, w - 4, 2, "#fff");
      r(ctx, x + w / 2 - 1, y, 2, h - 6, "#f3f4f6");
      r(ctx, x + 2, y + (h - 6) / 2 - 1, w - 4, 2, "#ffffff88");
      rr(ctx, x + 16, y + 10, 8, 10, 4, "#ef4444");
      rr(ctx, x + w - 26, y + h - 24, 8, 10, 4, "#111827");
      circle(ctx, x + w / 2 + 18, y + 18, 3, "#fff");
      break;
    case "beanbag":
      circle(ctx, x + 16, y + 18, 13, f.color ?? "#3b82f6");
      circle(ctx, x + 12, y + 14, 6, "#ffffff40");
      break;
    case "counter":
      r(ctx, x, y - 6, w, TILE + 4, "#e9ecf5");
      r(ctx, x, y - 6, w, 6, "#ffffff");
      for (let i = 0; i < f.w; i++) r(ctx, x + i * TILE + 2, y + 6, TILE - 4, 18, "#d5d9e6");
      // máquina de café
      r(ctx, x + 8, y - 18, 18, 16, "#3a3a44");
      r(ctx, x + 12, y - 14, 10, 4, "#ef4444");
      rr(ctx, x + 32, y - 10, 7, 8, 2, "#fff");
      rr(ctx, x + 42, y - 10, 7, 8, 2, "#fff");
      // pia
      r(ctx, x + 96, y - 4, 26, 8, "#b8c0d4");
      r(ctx, x + 106, y - 12, 3, 8, "#9aa3b8");
      break;
    case "fridge":
      r(ctx, x + 2, y - 22, TILE - 4, TILE + 20, "#dfe4ee");
      r(ctx, x + 2, y - 4, TILE - 4, 2, "#b9c0d0");
      r(ctx, x + TILE - 9, y - 16, 2, 8, "#9aa3b8");
      r(ctx, x + TILE - 9, y + 2, 2, 10, "#9aa3b8");
      break;
    case "roundTable":
      circle(ctx, x + w / 2, y + h / 2, w / 2 - 6, "#b9875a");
      circle(ctx, x + w / 2, y + h / 2 - 2, w / 2 - 8, "#d4a271");
      rr(ctx, x + w / 2 - 6, y + h / 2 - 8, 8, 9, 2, "#fff");
      circle(ctx, x + w / 2 + 8, y + h / 2 + 2, 5, "#f59e0b");
      break;
    case "cooler":
      r(ctx, x + 8, y + 4, 16, 26, "#e5e7eb");
      rr(ctx, x + 9, y - 14, 14, 20, 5, "#7cc4ff");
      r(ctx, x + 11, y + 12, 4, 3, "#3b82f6");
      r(ctx, x + 17, y + 12, 4, 3, "#ef4444");
      break;
    case "tv":
      // telão: o texto da Daily é desenhado por cima, ao vivo, pelo motor
      rr(ctx, x + 2, y + 1, w - 4, TILE - 3, 3, "#14121f");
      r(ctx, x + 5, y + 4, w - 10, TILE - 9, "#2a2350");
      r(ctx, x + w / 2 - 10, y + TILE - 3, 20, 3, "#14121f");
      break;
    case "cabinet":
      r(ctx, x + 2, y - 4, w - 4, TILE - 2, "#8b5a3c");
      r(ctx, x + 2, y - 4, w - 4, 4, "#a06a47");
      for (let i = 0; i < f.w; i++) r(ctx, x + i * TILE + 6, y + 4, TILE - 12, 16, "#6e4630");
      rr(ctx, x + 10, y - 14, 7, 10, 2, "#ffffff");
      rr(ctx, x + 20, y - 14, 7, 10, 2, "#ffffff");
      r(ctx, x + w - 30, y - 16, 16, 12, "#3a3a44");
      circle(ctx, x + w - 10, y - 10, 5, "#4cc27a");
      break;
    case "whiteboard":
      r(ctx, x + 2, y + 6, w - 4, TILE - 10, "#ffffff");
      r(ctx, x + 2, y + TILE - 6, w - 4, 2, "#9aa3b8");
      r(ctx, x + 10, y + 12, 30, 2, "#3b82f6");
      r(ctx, x + 10, y + 17, 46, 2, "#ef4444");
      r(ctx, x + 64, y + 10, 20, 12, "#fde68a");
      r(ctx, x + 90, y + 10, 20, 12, "#bbf7d0");
      break;
    case "lamp":
      r(ctx, x + 15, y + 6, 2, 22, "#555");
      rr(ctx, x + 7, y - 6, 18, 14, 6, "#f8d27a");
      break;
  }
}

function drawZoneLabels(ctx: Ctx) {
  ctx.font = "600 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const z of ZONES) {
    const cx = ((z.x0 + z.x1 + 1) / 2) * TILE;
    const cy = z.id === "reuniao" || z.id === "gestao" ? (z.y1 + 0.5) * TILE : (z.y0 + 0.25) * TILE;
    const text = (z.private ? "🔒 " : "") + z.name;
    const w = ctx.measureText(text).width + 18;
    rr(ctx, cx - w / 2, cy - 11, w, 22, 11, "#ffffffd0");
    ctx.fillStyle = "#4b5068";
    ctx.fillText(text, cx, cy + 1);
  }
}

/** Desenha o mapa inteiro (chão, paredes, móveis, nomes das áreas) num canvas fora da tela. */
export function renderStaticMap(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = WORLD_W * MAP_RES;
  c.height = WORLD_H * MAP_RES;
  const ctx = c.getContext("2d")!;
  ctx.scale(MAP_RES, MAP_RES);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) drawFloorTile(ctx, tx, ty);
  // móveis de trás pra frente (y menor primeiro), tapetes antes de tudo
  const sorted = [...FURNITURE].sort((a, b) =>
    a.kind === "rug" ? -1 : b.kind === "rug" ? 1 : a.y + a.h - (b.y + b.h));
  for (const f of sorted) drawFurniture(ctx, f);
  drawZoneLabels(ctx);
  return c;
}
