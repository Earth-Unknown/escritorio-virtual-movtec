import { AVATAR_R as R, COLS, HEAR_MAX, MAP, ROWS, TILE, inMeeting } from "./map";
import type { Avatar, Point } from "./types";

export interface View {
  scale: number;
  ox: number;
  oy: number;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function floorColor(tx: number, ty: number): string {
  const odd = (tx + ty) % 2 === 1;
  if (tx >= 9 && tx <= 14 && ty >= 1 && ty <= 6) return odd ? "#3c3570" : "#433b7b"; // reunião
  if (ty <= 6 && tx < 8) return odd ? "#c9a77c" : "#d1b087"; // sala do Brenno
  if (ty <= 6 && tx > 15) return odd ? "#e6b8a8" : "#ecc2b3"; // sala da Lorraine
  return odd ? "#d9d4e8" : "#e2ddef"; // área comum
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number) {
  ctx.font = "600 11px system-ui";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 12;
  rr(ctx, x - w / 2, y - 9, w, 17, 8, "#16132acc");
  ctx.fillStyle = "#fff";
  ctx.fillText(text, x, y + 3);
}

function forEachTile(ch: string, fn: (tx: number, ty: number) => void) {
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) if (MAP[ty][tx] === ch) fn(tx, ty);
}

export function drawMap(ctx: CanvasRenderingContext2D) {
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const ch = MAP[ty][tx], x = tx * TILE, y = ty * TILE;
      if (ch === "#") {
        ctx.fillStyle = "#2a2450";
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = "#352e66";
        ctx.fillRect(x, y + TILE - 6, TILE, 6);
        continue;
      }
      ctx.fillStyle = floorColor(tx, ty);
      ctx.fillRect(x, y, TILE, TILE);
      if (ch === "r") {
        ctx.fillStyle = "#7c5cff55";
        ctx.fillRect(x, y, TILE, TILE);
      }
    }
  }

  // mesas de trabalho
  for (const [x0, screen] of [[2, "#3b9cff"], [19, "#ff5fa8"]] as const) {
    const x = x0 * TILE, y = 2 * TILE;
    rr(ctx, x + 2, y + 4, 3 * TILE - 4, TILE - 6, 5, "#7a5636");
    rr(ctx, x + TILE * 1.1, y + 6, TILE * 0.8, 16, 3, "#1d1a33"); // monitor
    rr(ctx, x + TILE * 1.15, y + 8, TILE * 0.7, 11, 2, screen);
    rr(ctx, x + 10, y + 16, 14, 7, 2, "#ddd"); // teclado
    rr(ctx, x + 2.2 * TILE, y + 12, 10, 10, 5, "#fff"); // caneca
  }

  forEachTile("c", (tx, ty) => {
    ctx.fillStyle = "#4a4470";
    ctx.beginPath();
    ctx.arc((tx + 0.5) * TILE, (ty + 0.5) * TILE, 9, 0, Math.PI * 2);
    ctx.fill();
  });

  // mesa de reunião
  rr(ctx, 10 * TILE + 4, 2 * TILE + 4, 4 * TILE - 8, 2 * TILE - 8, 14, "#8a6a4a");
  rr(ctx, 10 * TILE + 10, 2 * TILE + 10, 4 * TILE - 20, 2 * TILE - 20, 10, "#9b7a57");

  // sofá
  rr(ctx, 2 * TILE, 9 * TILE + 4, 3 * TILE, TILE - 6, 8, "#5b7fd6");
  rr(ctx, 2 * TILE + 3, 9 * TILE + 4, 3 * TILE - 6, 8, 4, "#4a6bc0");

  forEachTile("P", (tx, ty) => {
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    rr(ctx, cx - 8, cy + 2, 16, 12, 3, "#b5653a");
    ctx.fillStyle = "#2fa86a";
    for (const [a, b] of [[-6, -2], [6, -2], [0, -9], [0, 0]]) {
      ctx.beginPath();
      ctx.arc(cx + a, cy + b, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // copa
  rr(ctx, TILE, 13 * TILE + 2, 4 * TILE, TILE - 4, 4, "#6b4a35");
  rr(ctx, TILE + 8, 13 * TILE + 6, 22, 18, 3, "#333");
  rr(ctx, TILE + 12, 13 * TILE + 10, 8, 6, 2, "#ff5d73");
  for (const i of [2, 3]) rr(ctx, i * TILE + 10, 13 * TILE + 10, 10, 12, 4, "#fff");

  label(ctx, "Mesa do Brenno", 4.5 * TILE, 5.5 * TILE);
  label(ctx, "Mesa da Lorraine", 19.5 * TILE, 5.5 * TILE);
  label(ctx, "🔒 Sala de Reunião", 12 * TILE, 1.5 * TILE);
  label(ctx, "☕ Copa", 3 * TILE, 12.5 * TILE);
  label(ctx, "Lounge", 13.5 * TILE, 8.4 * TILE);
}

export function drawAvatar(ctx: CanvasRenderingContext2D, a: Avatar, isMe: boolean, t: number) {
  const { x, y } = a;
  if (a.speaking) {
    ctx.strokeStyle = "#2ecc8f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, R + 5 + Math.sin(t / 120) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#0003";
  ctx.beginPath();
  ctx.ellipse(x, y + R, R, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = a.color;
  ctx.beginPath();
  ctx.arc(x, y, R + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = isMe ? 3 : 2;
  ctx.stroke();

  ctx.fillStyle = "#fff";
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(a.name[0] ?? "?", x, y + 4);

  ctx.font = "600 11px system-ui";
  const text = a.name + (a.muted ? " 🔇" : "");
  const w = ctx.measureText(text).width + 10;
  rr(ctx, x - w / 2, y - R - 22, w, 16, 8, isMe ? "#7c5cff" : "#16132add");
  ctx.fillStyle = "#fff";
  ctx.fillText(text, x, y - R - 10);
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  view: View,
  me: Avatar,
  others: Avatar[],
  click: (Point & { t: number }) | null,
  t: number,
) {
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#16132a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.ox, dpr * view.oy);

  drawMap(ctx);

  if (!inMeeting(me)) {
    // área onde os outros te ouvem
    ctx.fillStyle = "#7c5cff14";
    ctx.strokeStyle = "#7c5cff55";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(me.x, me.y, HEAR_MAX, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (click && t - click.t < 600) {
    ctx.strokeStyle = "#7c5cff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(click.x, click.y, 6 + (t - click.t) / 60, 0, Math.PI * 2);
    ctx.stroke();
  }

  const all: [Avatar, boolean][] = [...others.map((o) => [o, false] as [Avatar, boolean]), [me, true]];
  all.sort((a, b) => a[0].y - b[0].y);
  for (const [a, isMe] of all) drawAvatar(ctx, a, isMe, t);
}
