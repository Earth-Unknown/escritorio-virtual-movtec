import { prop } from "./pixelSprites";
import { projected, viewDepth } from "./officeProjection";
import { rectangle } from "./pixelRoom";
import { TILE } from "./world";

/**
 * Decoração de Natal: árvores com pisca-pisca, guirlandas, faixa de Feliz Natal, presentes e neve no chão.
 * Aparece de `from` até `until` (inclusive, no horário do navegador). Para ver fora das datas, abra o site com `?natal`.
 */
export const XMAS = { from: "2026-12-01", until: "2027-01-06" };

export function xmasActive(now = new Date()) {
  try {
    if (new URLSearchParams(location.search).has("natal")) return true;
  } catch { /* sem location */ }
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return today >= XMAS.from && today <= XMAS.until;
}

type Ctx = CanvasRenderingContext2D;
export interface XmasDrawable { x: number; anchor: number; order: number; plane: "front"; paint: () => void }

const LIGHTS = ["#ff4d4d", "#ffd54a", "#4cc2e0", "#7bd66b", "#f472b6"];
const hash = (i: number) => { const n = Math.sin(i * 91.7 + 13.3) * 43758.5453; return n - Math.floor(n); };

function line(ctx: Ctx, color: string, x0: number, y0: number, x1: number, y1: number, size = 1) {
  ctx.fillStyle = color;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0;
    ctx.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), size, size);
  }
}

const offset = (ox: number, oy: number, wx: number, wy: number, z = 0) => projected(wx - ox, wy - oy, z);

/** árvore de Natal com enfeites, pisca-pisca e estrela; presentes embaixo */
function tree(ctx: Ctx, tx: number, ty: number, seed: number, time: number): XmasDrawable {
  const wx = tx * TILE, wy = ty * TILE;
  return { x: wx, anchor: wy, plane: "front", order: viewDepth(wx, wy) + 2,
    paint: () => {
      const x = Math.round(wx), y = Math.round(wy);
      const H = 56, body = H - 6;
      // sombra e vaso
      ctx.fillStyle = "#00000026";
      ctx.fillRect(x - 15, y - 1, 31, 3);
      rectangle(ctx, "#8b2f2f", x - 5, y - 7, 11, 7);
      rectangle(ctx, "#b94545", x - 5, y - 7, 11, 2);
      rectangle(ctx, "#6b4226", x - 1, y - 10, 3, 4);
      const halfAt = (r: number) => {
        const t = r / body, tier = Math.min(2, Math.floor(t * 3)), local = t * 3 - tier;
        return Math.round([15, 11, 7][tier] * (1 - local * .72)) + 1;
      };
      for (let r = 0; r < body; r++) {
        const yy = y - 10 - r, half = halfAt(r);
        ctx.fillStyle = "#17502b"; ctx.fillRect(x - half, yy, half * 2 + 1, 1);
        if (half > 2) { ctx.fillStyle = "#2a8745"; ctx.fillRect(x - half + 1, yy, half * 2 - 1, 1); }
        if (half > 4) { ctx.fillStyle = "#44b062"; ctx.fillRect(x - half + 1, yy, Math.min(3, half - 2), 1); }
      }
      // fio de luzes em zigue-zague + enfeites
      for (let i = 0; i < 16; i++) {
        const r = Math.floor(4 + hash(seed * 7 + i) * (body - 8)), half = halfAt(r) - 2;
        const px = x + Math.round((hash(seed * 11 + i) - .5) * 2 * half), py = y - 10 - r;
        if (i % 2) {
          const on = Math.floor(time / 450 + i + seed) % 2 === 0;
          ctx.fillStyle = LIGHTS[(i + seed) % LIGHTS.length] + (on ? "" : "66");
          ctx.fillRect(px, py, 2, 2);
          if (on) { ctx.fillStyle = "#ffffffb0"; ctx.fillRect(px, py, 1, 1); }
        } else {
          rectangle(ctx, ["#d9363e", "#f2b632", "#3b82f6", "#ffffff"][i % 4], px, py, 3, 3);
          ctx.fillStyle = "#ffffff99"; ctx.fillRect(px, py, 1, 1);
        }
      }
      // estrela (brilha devagar)
      const glow = Math.floor(time / 600) % 2 === 0;
      const sy = y - 10 - body - 2;
      ctx.fillStyle = "#f5c518";
      ctx.fillRect(x - 1, sy - 4, 3, 9); ctx.fillRect(x - 4, sy - 1, 9, 3); ctx.fillRect(x - 2, sy - 2, 5, 5);
      ctx.fillStyle = glow ? "#fff3a0" : "#ffe066";
      ctx.fillRect(x - 1, sy - 1, 3, 3);
      // presentes
      prop(ctx, "gift", wx - 19, wy + 2, 14, 14);
      if (seed % 2) prop(ctx, "gift", wx + 15, wy + 3, 12, 12);
    } };
}

/** guirlanda de pinheiro com laços e luzes entre dois pontos (em tiles), na altura z; com faixa opcional no meio */
function garland(ctx: Ctx, ax: number, ay: number, bx: number, by: number, z: number, seed: number, time: number, banner = false): XmasDrawable {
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
        const t = i / steps;
        if (!(banner && Math.abs(t - .5) < .16)) {
          line(ctx, "#17502b", prev[0], prev[1] - 1, cur[0], cur[1] - 1, 3);
          line(ctx, "#2f9a4e", prev[0], prev[1], cur[0], cur[1], 2);
        } else line(ctx, "#4a3f55", prev[0], prev[1], cur[0], cur[1]);
        prev = cur;
      }
      const marks = Math.floor(length / 14);
      for (let i = 1; i < marks; i++) {
        const t = i / marks;
        if (banner && Math.abs(t - .5) < .16) continue;
        const [fx, fy] = at(t);
        if (i % 2) { // laço vermelho
          rectangle(ctx, "#c62832", Math.round(fx) - 3, Math.round(fy) - 1, 3, 3);
          rectangle(ctx, "#c62832", Math.round(fx) + 1, Math.round(fy) - 1, 3, 3);
          rectangle(ctx, "#f2b632", Math.round(fx) - 1, Math.round(fy), 3, 2);
        } else { // luz piscando
          const on = Math.floor(time / 500 + i + seed) % 2 === 0;
          ctx.fillStyle = LIGHTS[(i + seed) % LIGHTS.length] + (on ? "" : "55");
          ctx.fillRect(Math.round(fx) - 1, Math.round(fy) + 2, 3, 3);
        }
      }
      if (banner) {
        const [cx, cy] = at(.5);
        const w = 74, h = 22, left = Math.round(cx - w / 2), top = Math.round(cy) + 1;
        line(ctx, "#4a3f55", left + 6, top - 1, left + 6, top);
        line(ctx, "#4a3f55", left + w - 6, top - 1, left + w - 6, top);
        rectangle(ctx, "#4a1519", left, top, w, h);
        rectangle(ctx, "#f2b632", left + 1, top + 1, w - 2, h - 2);
        rectangle(ctx, "#b3202b", left + 3, top + 3, w - 6, h - 6);
        for (let i = 0; i < 6; i++) rectangle(ctx, i % 2 ? "#ffffff" : "#2f9a4e", left + 6 + i * 12, top + h - 3, 2, 1);
        ctx.fillStyle = "#fff6e5";
        ctx.textAlign = "center";
        ctx.font = "bold 7px Georgia, serif";
        ctx.fillText("FELIZ NATAL", cx, top + 10);
        ctx.fillStyle = "#ffe08a";
        ctx.font = "bold 7px Georgia, serif";
        ctx.fillText("Boas Festas!", cx, top + 18);
        ctx.textAlign = "start";
      }
    } };
}

/** flocos de neve espalhados pelo chão (desenhados no plano do piso) */
export function xmasSnow(ctx: Ctx) {
  const areas: [number, number, number, number, number][] = [
    [34.3, 16.4, 41.8, 25.6, 60], [19.5, 12.1, 42, 14.9, 60], [2.5, 12.1, 18, 14.9, 26], [44.5, 12.4, 52, 18, 24],
  ];
  let n = 0;
  for (const [x0, y0, x1, y1, count] of areas) {
    for (let i = 0; i < count; i++, n++) {
      const x = (x0 + hash(n * 2) * (x1 - x0)) * TILE, y = (y0 + hash(n * 2 + 1) * (y1 - y0)) * TILE;
      ctx.fillStyle = n % 3 === 0 ? "#ffffffd9" : n % 3 === 1 ? "#dff1ffc0" : "#c62832cc";
      ctx.fillRect(Math.round(x), Math.round(y), n % 3 === 2 ? 2 : 1, n % 3 === 2 ? 2 : 1);
    }
  }
}

export function xmasDrawables(ctx: Ctx, time: number): XmasDrawable[] {
  return [
    // árvores (mesmos cantos livres da decoração anterior)
    tree(ctx, 34.8, 24.6, 1, time), tree(ctx, 41.4, 19.2, 2, time), tree(ctx, 21.4, 13.6, 3, time), tree(ctx, 30.5, 14.2, 4, time),
    tree(ctx, 40.8, 13.4, 5, time), tree(ctx, 8.6, 13.5, 6, time), tree(ctx, 45.2, 13.4, 7, time),
    // guirlandas e faixas
    garland(ctx, 19.8, 12.5, 41.5, 12.5, 96, 0, time, true),
    garland(ctx, 2.5, 12.5, 18.2, 12.5, 96, 3, time),
    garland(ctx, 34.4, 18.9, 41.8, 18.9, 94, 1, time, true),
    garland(ctx, 44.5, 14.6, 51.6, 14.6, 94, 2, time),
  ];
}
