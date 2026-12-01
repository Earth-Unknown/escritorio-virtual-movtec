import { prop } from "./pixelSprites";
import { projected, viewDepth } from "./officeProjection";
import { rectangle } from "./pixelRoom";
import { TILE } from "./world";

/**
 * Decoração de aniversário: balões, bandeirolas, faixa de parabéns, bolo e confete.
 * Aparece de `from` até `until` (inclusive, no horário do navegador). Para ver fora das datas, abra o site com `?festa`.
 */
export const PARTY = { name: "Ana Bia", from: "2026-11-30", until: "2026-12-02" };

export function partyActive(now = new Date()) {
  try {
    if (new URLSearchParams(location.search).has("festa")) return true;
  } catch { /* sem location */ }
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return today >= PARTY.from && today <= PARTY.until;
}

type Ctx = CanvasRenderingContext2D;
export interface PartyDrawable { x: number; anchor: number; order: number; plane: "front"; paint: () => void }

const COLORS = ["#ef4f6d", "#f7b733", "#4cc2e0", "#7bd66b", "#a768e8", "#ff8a3d", "#f472b6"];
const dark = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `#${((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, "0")}`;
};
const hash = (i: number) => { const n = Math.sin(i * 91.7 + 13.3) * 43758.5453; return n - Math.floor(n); };

/** elipse em pixels (linhas de 1px): fica nítida como o resto da arte */
function blob(ctx: Ctx, color: string, cx: number, cy: number, rx: number, ry: number) {
  ctx.fillStyle = color;
  for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
    const half = Math.round(rx * Math.sqrt(1 - (y / (ry + .5)) ** 2));
    ctx.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1);
  }
}

function line(ctx: Ctx, color: string, x0: number, y0: number, x1: number, y1: number) {
  ctx.fillStyle = color;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), 1, 1);
  }
}

/** ponto do mundo (em px) → deslocamento na tela em relação à origem do desenhável */
const offset = (ox: number, oy: number, wx: number, wy: number, z = 0) => projected(wx - ox, wy - oy, z);

function balloon(ctx: Ctx, x: number, y: number, color: string) {
  // laço
  ctx.fillStyle = dark(color, -50);
  ctx.fillRect(Math.round(x) - 1, Math.round(y) + 7, 3, 1);
  ctx.fillRect(Math.round(x), Math.round(y) + 8, 1, 1);
  blob(ctx, dark(color, -45), x, y, 6, 7.5);
  blob(ctx, color, x - .5, y - .5, 5, 6.5);
  blob(ctx, dark(color, 38), x - 1.5, y - 2, 3, 4);
  ctx.fillStyle = "#ffffffc8";
  ctx.fillRect(Math.round(x) - 3, Math.round(y) - 4, 2, 2);
  ctx.fillRect(Math.round(x) - 2, Math.round(y) - 5, 1, 1);
}

/** cacho de balões amarrado num ponto do chão */
function cluster(ctx: Ctx, tx: number, ty: number, seed: number, time: number): PartyDrawable {
  const wx = tx * TILE, wy = ty * TILE;
  return { x: wx, anchor: wy, plane: "front", order: viewDepth(wx, wy) + 2,
    paint: () => {
      const balloons = [0, 1, 2, 3, 4].map(i => {
        const dx = (i - 2) * 7.5 + (hash(seed + i) - .5) * 5;
        const z = 52 + (hash(seed * 3 + i) * 20) + (i === 2 ? 8 : 0);
        const sway = Math.sin(time / 650 + seed + i * 1.3) * 1.3;
        return { x: wx + dx + sway, y: wy - z + Math.sin(time / 800 + i) * .8, color: COLORS[(seed + i * 2) % COLORS.length] };
      });
      // pesinho no chão
      ctx.fillStyle = "#3d3a4a";
      ctx.fillRect(Math.round(wx) - 2, Math.round(wy) - 2, 5, 3);
      ctx.fillStyle = "#f7d774";
      ctx.fillRect(Math.round(wx) - 1, Math.round(wy) - 3, 3, 1);
      for (const b of balloons) line(ctx, "#ffffff7a", wx, wy - 3, b.x, b.y + 8);
      for (const b of balloons.sort((a, c) => c.y - a.y)) balloon(ctx, b.x, b.y, b.color);
    } };
}

/** bandeirolas entre dois pontos (em tiles), na altura z; com faixa opcional no meio */
function bunting(ctx: Ctx, ax: number, ay: number, bx: number, by: number, z: number, seed: number, banner = false): PartyDrawable {
  const x0 = ax * TILE, y0 = ay * TILE, x1 = bx * TILE, y1 = by * TILE;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return { x: mx, anchor: my, plane: "front", order: viewDepth(mx, my) + 3,
    paint: () => {
      const length = Math.hypot(x1 - x0, y1 - y0);
      const sag = Math.min(9, length / 28);
      const at = (t: number) => {
        const [px, py] = offset(mx, my, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z - Math.sin(Math.PI * t) * sag);
        return [mx + px, my + py] as const;
      };
      const steps = Math.ceil(length / 2);
      let prev = at(0);
      for (let i = 1; i <= steps; i++) {
        const cur = at(i / steps);
        line(ctx, "#4a3f55", prev[0], prev[1], cur[0], cur[1]);
        prev = cur;
      }
      const flags = Math.floor(length / 13);
      for (let i = 1; i < flags; i++) {
        const t = i / flags;
        if (banner && Math.abs(t - .5) < .16) continue;
        const [fx, fy] = at(t);
        const color = COLORS[(seed + i) % COLORS.length];
        for (let row = 0; row < 8; row++) {
          const half = Math.round(4 - row * .5);
          ctx.fillStyle = row === 0 ? dark(color, -45) : color;
          ctx.fillRect(Math.round(fx) - half, Math.round(fy) + 1 + row, half * 2 + 1, 1);
        }
        ctx.fillStyle = dark(color, 45);
        ctx.fillRect(Math.round(fx) - 3, Math.round(fy) + 2, 2, 1);
      }
      if (banner) {
        const [cx, cy] = at(.5);
        const w = 74, h = 22, left = Math.round(cx - w / 2), top = Math.round(cy) + 1;
        line(ctx, "#4a3f55", left + 6, top - 1, left + 6, top);
        line(ctx, "#4a3f55", left + w - 6, top - 1, left + w - 6, top);
        rectangle(ctx, "#6b2a43", left, top, w, h);
        rectangle(ctx, "#f7b733", left + 1, top + 1, w - 2, h - 2);
        rectangle(ctx, "#e8456f", left + 3, top + 3, w - 6, h - 6);
        for (let i = 0; i < 6; i++) rectangle(ctx, i % 2 ? "#fff3df" : "#f7d774", left + 6 + i * 12, top + h - 3, 2, 1);
        ctx.fillStyle = "#fff6e5";
        ctx.textAlign = "center";
        ctx.font = "bold 7px Georgia, serif";
        ctx.fillText("PARABÉNS", cx, top + 10);
        ctx.fillStyle = "#ffe08a";
        ctx.font = "bold 8px Georgia, serif";
        ctx.fillText(`${PARTY.name}!`, cx, top + 18);
        ctx.textAlign = "start";
      }
    } };
}

/** bolo com velinhas (a chama pisca) sobre a mesa da Copa */
function cake(ctx: Ctx, tx: number, ty: number, z: number, time: number): PartyDrawable {
  const wx = tx * TILE, wy = ty * TILE;
  return { x: wx, anchor: wy, plane: "front", order: viewDepth(wx, wy) + 6,
    paint: () => {
      const [px, py] = offset(wx, wy, wx, wy, z);
      const x = Math.round(wx + px), y = Math.round(wy + py);
      // prato
      blob(ctx, "#cfd8dc", x, y, 11, 2.5);
      blob(ctx, "#eceff1", x, y - 1, 10, 2);
      // camada de baixo
      rectangle(ctx, "#8a4b3a", x - 8, y - 7, 16, 6);
      rectangle(ctx, "#f2c9a5", x - 8, y - 8, 16, 2);
      rectangle(ctx, "#fff0e0", x - 8, y - 9, 16, 2);
      // glacê rosa escorrendo
      rectangle(ctx, "#f06292", x - 8, y - 10, 16, 3);
      for (const dx of [-7, -3, 1, 5]) rectangle(ctx, "#f06292", x + dx, y - 7, 2, 2 + (dx % 3 === 0 ? 1 : 0));
      // camada de cima
      rectangle(ctx, "#fff0e0", x - 5, y - 15, 10, 5);
      rectangle(ctx, "#f2c9a5", x - 5, y - 12, 10, 1);
      rectangle(ctx, "#f06292", x - 5, y - 16, 10, 2);
      for (const dx of [-4, 0, 3]) rectangle(ctx, "#f06292", x + dx, y - 14, 2, 2);
      // cerejas e confeitos
      for (const dx of [-4, 0, 4]) { rectangle(ctx, "#c2185b", x + dx - 1, y - 18, 3, 2); rectangle(ctx, "#ff8aab", x + dx - 1, y - 18, 1, 1); }
      for (let i = 0; i < 6; i++) rectangle(ctx, COLORS[i % COLORS.length], x - 7 + i * 3, y - 5, 1, 1);
      // velinhas
      for (const dx of [-3, 0, 3]) {
        rectangle(ctx, dx === 0 ? "#4cc2e0" : "#f7b733", x + dx, y - 22, 1, 4);
        const flick = Math.floor(time / 130 + dx) % 3;
        rectangle(ctx, "#ffd54a", x + dx, y - 24 - (flick === 0 ? 1 : 0), 1, 2);
        rectangle(ctx, "#fff3b0", x + dx, y - 23, 1, 1);
      }
    } };
}

function gift(ctx: Ctx, tx: number, ty: number, width: number): PartyDrawable {
  const wx = tx * TILE, wy = ty * TILE;
  return { x: wx, anchor: wy, plane: "front", order: viewDepth(wx, wy),
    paint: () => prop(ctx, "gift", wx, wy, width, width) };
}

/** confete espalhado pelo chão (desenhado no plano do piso) */
export function partyConfetti(ctx: Ctx) {
  const areas: [number, number, number, number, number][] = [
    [34.3, 16.4, 41.8, 25.6, 70], [19.5, 12.1, 42, 14.9, 70], [2.5, 12.1, 18, 14.9, 30], [44.5, 12.4, 52, 18, 28],
  ];
  let n = 0;
  for (const [x0, y0, x1, y1, count] of areas) {
    for (let i = 0; i < count; i++, n++) {
      const x = (x0 + hash(n * 2) * (x1 - x0)) * TILE, y = (y0 + hash(n * 2 + 1) * (y1 - y0)) * TILE;
      const color = COLORS[n % COLORS.length];
      const horizontal = hash(n + 50) < .5;
      rectangle(ctx, color, Math.round(x), Math.round(y), horizontal ? 3 : 1, horizontal ? 1 : 3);
    }
  }
}

export function partyDrawables(ctx: Ctx, time: number): PartyDrawable[] {
  return [
    // balões
    cluster(ctx, 34.8, 24.6, 1, time), cluster(ctx, 41.4, 19.2, 2, time), cluster(ctx, 38.3, 24.8, 3, time), cluster(ctx, 36.4, 19.4, 4, time),
    cluster(ctx, 21.4, 13.6, 5, time), cluster(ctx, 30.5, 14.2, 6, time), cluster(ctx, 40.8, 13.4, 7, time), cluster(ctx, 8.6, 13.5, 8, time),
    cluster(ctx, 45.2, 13.4, 9, time), cluster(ctx, 51.6, 24.5, 10, time),
    // bandeirolas e faixas
    bunting(ctx, 19.8, 12.5, 41.5, 12.5, 96, 0, true),
    bunting(ctx, 2.5, 12.5, 18.2, 12.5, 96, 3),
    bunting(ctx, 34.4, 18.9, 41.8, 18.9, 94, 1, true),
    bunting(ctx, 44.5, 14.6, 51.6, 14.6, 94, 2),
    // mesa de festa na Copa
    cake(ctx, 40, 22.5, 27, time),
    cake(ctx, 36, 22.5, 27, time + 400),
    gift(ctx, 38.6, 24.2, 17), gift(ctx, 37.5, 20.6, 15), gift(ctx, 41.2, 24.4, 14),
  ];
}
