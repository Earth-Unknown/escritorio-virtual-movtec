import { COLS, FLOOR, FURNITURE, ROWS, TILE, WORLD_H, WORLD_W, ZONES, type Furn } from "./world";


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
    case "carpet":
    case "carpetBlue":
    case "carpetGreen": {
      const [a, b] = f === "carpet" ? ["#a3a8b5", "#9ca1ae"] : f === "carpetBlue" ? ["#8fa6c9", "#879ec2"] : ["#9fbfa6", "#97b89e"];
      r(ctx, x, y, TILE, TILE, a);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
        if ((i + j) % 2 === 0) r(ctx, x + i * 8, y + j * 8, 8, 8, b);
      break;
    }
    case "darkWood": {
      r(ctx, x, y, TILE, TILE, "#b88a5e");
      for (let i = 0; i < 4; i++) {
        r(ctx, x, y + i * 8 + 7, TILE, 1, "#a77a50");
        const seam = ((tx * 5 + ty * 3 + i * 7) % 4) * 8 + 2;
        r(ctx, x + seam, y + i * 8, 1, 7, "#a97c52");
      }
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

/** Tela com "conteúdo" (linhas de código / janelas) — fica nítida porque o mapa é desenhado na resolução da tela. */
function screen(ctx: Ctx, x: number, y: number, w: number, h: number, accent: string) {
  r(ctx, x, y, w, h, "#0f172a");
  r(ctx, x, y, w, 2, accent);
  const cols = ["#7dd3fc", "#f9a8d4", "#fde68a", "#86efac", "#c4b5fd"];
  for (let i = 0; i < Math.floor((h - 4) / 2.5); i++) {
    const lw = 3 + ((i * 7 + w) % (w - 6));
    r(ctx, x + 2 + (i % 3), y + 4 + i * 2.5, Math.min(lw, w - 4), 1, cols[i % cols.length]);
  }
}

function laptop(ctx: Ctx, cx: number, by: number, accent: string, flip = false) {
  // flip = notebook virado pra quem senta do lado de cima (sala de reunião)
  if (!flip) {
    rr(ctx, cx - 13, by - 18, 26, 17, 2, "#3f4454");
    screen(ctx, cx - 11, by - 16, 22, 13, accent);
    r(ctx, cx - 15, by - 1, 30, 7, "#c9cdd8");
    for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) r(ctx, cx - 13 + j * 4, by + k * 2, 3, 1, "#9aa1b3");
  } else {
    r(ctx, cx - 15, by - 6, 30, 7, "#c9cdd8");
    for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) r(ctx, cx - 13 + j * 4, by - 5 + k * 2, 3, 1, "#9aa1b3");
    rr(ctx, cx - 13, by + 1, 26, 6, 2, "#3f4454");
    r(ctx, cx - 4, by + 3, 8, 2, accent);
  }
}

function drawDesk(ctx: Ctx, f: Furn) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE, accent = f.color ?? "#3b9cff";
  // pés e tampo
  r(ctx, x + 3, y + 22, 3, 10, "#8b93a7");
  r(ctx, x + w - 6, y + 22, 3, 10, "#8b93a7");
  rr(ctx, x + 1, y + 4, w - 2, 20, 3, "#fafbff");
  r(ctx, x + 1, y + 21, w - 2, 3, "#d6d9e6");

  if (f.variant === "laptop") {
    laptop(ctx, x + w / 2, y + 14, accent);
    // caderno e caneta
    r(ctx, x + w - 17, y + 8, 12, 14, "#fef3c7");
    r(ctx, x + w - 17, y + 8, 2, 14, "#f59e0b");
    r(ctx, x + w - 13, y + 11, 6, 1, "#94a3b8");
    r(ctx, x + w - 13, y + 14, 6, 1, "#94a3b8");
  } else {
    const two = f.variant === "dual";
    const mons = two ? [x + w / 2 - 25, x + w / 2 + 1] : [x + w / 2 - 12];
    for (const mx of mons) {
      r(ctx, mx + 10, y + 2, 4, 6, "#2b2d3a"); // pé
      rr(ctx, mx, y - 12, 24, 16, 2, "#2b2d3a");
      screen(ctx, mx + 2, y - 10, 20, 12, accent);
    }
    // teclado com teclas
    r(ctx, x + w / 2 - 12, y + 11, 24, 7, "#d5d8e2");
    for (let k = 0; k < 3; k++) for (let j = 0; j < 6; j++) r(ctx, x + w / 2 - 11 + j * 4, y + 12 + k * 2, 3, 1, "#a3aabb");
    rr(ctx, x + w / 2 + 15, y + 12, 5, 7, 2, "#d5d8e2"); // mouse
    if (f.variant === "headset") {
      ctx.strokeStyle = "#1f2130";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 11, y + 15, 6, Math.PI, 0);
      ctx.stroke();
      rr(ctx, x + 4, y + 13, 4, 7, 2, accent);
      rr(ctx, x + 14, y + 13, 4, 7, 2, accent);
    }
  }
  // caneca
  rr(ctx, x + 4, y + (f.variant === "headset" ? 5 : 10), 7, 8, 2, "#ffffff");
  r(ctx, x + 5, y + (f.variant === "headset" ? 6 : 11), 5, 2, "#7a4b2a");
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
        const cx = x + (i + 0.5) * (w / 4);
        laptop(ctx, cx, y + 16, "#7c5cff", true); // virado pra quem senta em cima
        laptop(ctx, cx, y + h - 12, "#22c55e");
      }
      // jarra de água e copos
      rr(ctx, x + w / 2 - 4, y + h / 2 - 8, 8, 12, 3, "#bfe3ff");
      circle(ctx, x + w / 2 + 10, y + h / 2, 3, "#ffffff");
      circle(ctx, x + w / 2 - 10, y + h / 2, 3, "#ffffff");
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
    case "cafeTable":
      r(ctx, x + 6, y + h - 6, 3, 6, "#6b4a35");
      r(ctx, x + w - 9, y + h - 6, 3, 6, "#6b4a35");
      rr(ctx, x + 2, y + 2, w - 4, h - 6, 5, "#c99a6b");
      rr(ctx, x + 4, y + 3, w - 8, h - 10, 4, "#d9ad7f");
      rr(ctx, x + 10, y + 8, 7, 7, 2, "#fff"); // xícara
      r(ctx, x + 11, y + 9, 5, 2, "#7a4b2a");
      circle(ctx, x + w - 16, y + 12, 5, "#f8fafc"); // prato
      circle(ctx, x + w - 16, y + 12, 3, "#f59e0b");
      break;
    case "server":
      for (let i = 0; i < f.w; i++) {
        const sx = x + i * TILE + 2;
        r(ctx, sx, y - 22, TILE - 4, TILE + 20, "#1f2430");
        r(ctx, sx + 2, y - 20, TILE - 8, TILE + 16, "#2b3242");
        for (let k = 0; k < 6; k++) {
          r(ctx, sx + 4, y - 18 + k * 8, TILE - 12, 5, "#394155");
          r(ctx, sx + 6, y - 16 + k * 8, 2, 2, k % 2 ? "#22c55e" : "#38bdf8");
          r(ctx, sx + 10, y - 16 + k * 8, 2, 2, k === 3 ? "#f59e0b" : "#22c55e");
        }
      }
      break;
    case "poster":
      r(ctx, x + 6, y + 6, w - 12, TILE - 12, "#ffffff");
      r(ctx, x + 9, y + 9, w - 18, 8, f.color ?? "#7c5cff");
      r(ctx, x + 9, y + 19, w - 26, 2, "#94a3b8");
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
    const cy = (z.y1 + 0.35) * TILE; // embaixo da sala, longe das portas de baixo
    const text = (z.team ? "🔒 " : z.id === "daily" ? "🎥 " : "") + z.name;
    const w = ctx.measureText(text).width + 18;
    rr(ctx, cx - w / 2, cy - 11, w, 22, 11, "#ffffffd0");
    ctx.fillStyle = "#4b5068";
    ctx.fillText(text, cx, cy + 1);
  }
}

/** Desenha o mapa inteiro (chão, paredes, móveis, nomes das áreas) num canvas fora da tela. */
export function renderStaticMap(res = 2): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.round(WORLD_W * res);
  c.height = Math.round(WORLD_H * res);
  const ctx = c.getContext("2d")!;
  ctx.scale(res, res);
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) drawFloorTile(ctx, tx, ty);
  // móveis de trás pra frente (y menor primeiro), tapetes antes de tudo
  const sorted = [...FURNITURE].sort((a, b) =>
    a.kind === "rug" ? -1 : b.kind === "rug" ? 1 : a.y + a.h - (b.y + b.h));
  for (const f of sorted) drawFurniture(ctx, f);
  drawZoneLabels(ctx);
  return c;
}
