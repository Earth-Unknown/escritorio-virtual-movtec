import type { Dir, Look, Status } from "./types";

export const SKINS = ["#f6d3b3", "#e8b48f", "#c98a5e", "#9b6141", "#6b4029"];
export const HAIR_STYLES = ["Curto", "Longo", "Cacheado", "Coque", "Careca"];
export const HAIR_COLORS = ["#2b1d14", "#5a3a22", "#a0522d", "#d8b25a", "#b0b0b8", "#c2185b"];
export const SHIRTS = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#334155"];
export const PANTS = ["#1f2a44", "#4b5563", "#6b4423", "#111827", "#2563eb", "#e5e7eb"];
export const TOPS = ["Camiseta", "Moletom", "Social", "Jaqueta"];
export const GLASSES = ["Sem óculos", "Óculos", "Escuros", "Redondos"];
export const HATS = ["Nada", "Headset", "Boné", "Gorro", "Laço"];
export const BEARDS = ["Nada", "Barba", "Bigode"];
export const ACC_COLORS = ["#111827", "#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#ec4899", "#ffffff", "#7c5cff"];

/** Completa campos que não existiam em versões antigas do bonequinho. */
export function normalizeLook(l: Partial<Look>): Look {
  const n = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < max ? (v as number) : 0);
  return {
    skin: n(l.skin, SKINS.length), hair: n(l.hair, HAIR_STYLES.length), hairColor: n(l.hairColor, HAIR_COLORS.length),
    shirt: n(l.shirt, SHIRTS.length), pants: n(l.pants, PANTS.length), top: n(l.top, TOPS.length),
    glasses: n(l.glasses, GLASSES.length), hat: n(l.hat, HATS.length), accColor: n(l.accColor, ACC_COLORS.length),
    beard: n(l.beard, BEARDS.length),
  };
}

export const STATUS_COLORS: Record<Status, string> = {
  disponivel: "#22c55e",
  focado: "#ef4444",
  ausente: "#9ca3af",
};
export const STATUS_LABELS: Record<Status, string> = {
  disponivel: "Disponível",
  focado: "Focado",
  ausente: "Ausente",
};

export function randomLook(): Look {
  const pick = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: pick(SKINS.length),
    hair: pick(HAIR_STYLES.length),
    hairColor: pick(HAIR_COLORS.length),
    shirt: pick(SHIRTS.length),
    pants: pick(PANTS.length),
    top: pick(TOPS.length),
    glasses: Math.random() < 0.3 ? 1 + pick(GLASSES.length - 1) : 0,
    hat: Math.random() < 0.3 ? 1 + pick(HATS.length - 1) : 0,
    accColor: pick(ACC_COLORS.length),
    beard: Math.random() < 0.2 ? 1 + pick(BEARDS.length - 1) : 0,
  };
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  const rr = c(n >> 16), gg = c((n >> 8) & 255), bb = c(n & 255);
  return `#${((rr << 16) | (gg << 8) | bb).toString(16).padStart(6, "0")}`;
}

/** Tamanho do sprite em "pixels de arte". */
export const SPRITE_W = 14;
export const SPRITE_H = 21;

/**
 * Desenha o bonequinho em pixel art com os pés em (cx, footY).
 * p = tamanho de cada pixel de arte (2 no mapa). frame: 0 parado, 1/2 andando.
 */
export function drawCharacter(
  ctx: CanvasRenderingContext2D, cx: number, footY: number, look: Look, dir: Dir, frame: number, p = 2,
  sitting = false,
) {
  const skin = SKINS[look.skin] ?? SKINS[0];
  const hairC = HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0];
  const shirt = SHIRTS[look.shirt] ?? SHIRTS[0];
  const pants = PANTS[look.pants] ?? PANTS[0];
  const shoes = "#1b1b22";
  const style = look.hair;
  const acc = ACC_COLORS[look.accColor] ?? ACC_COLORS[0];
  const dark = "#1f2130";

  const left = cx - (SPRITE_W / 2) * p;
  const top = footY - SPRITE_H * p;
  const mirror = dir === "left";
  // sentado: o corpo desce 3 linhas e as pernas dobram
  const shift = sitting ? 3 : 0;
  const px = (col: number, row: number, w: number, h: number, color: string) => {
    const c = mirror ? SPRITE_W - col - w : col;
    ctx.fillStyle = color;
    ctx.fillRect(left + c * p, top + (row + 1 + shift) * p, w * p, h * p);
  };
  if (sitting) frame = 0;

  const legA = frame === 1 ? -1 : 0; // levanta uma perna
  const legB = frame === 2 ? -1 : 0;

  if (dir === "down" || dir === "up") {
    // pernas e sapatos
    if (!sitting) {
      px(4, 15, 3, 3 + legA, pants);
      px(7, 15, 3, 3 + legB, pants);
      px(4, 18 + legA, 3, 1, shoes);
      px(7, 18 + legB, 3, 1, shoes);
    } else if (dir === "down") {
      px(4, 15, 6, 1, pants); // coxas pra frente
      px(4, 16, 2, 1, shoes);
      px(8, 16, 2, 1, shoes);
    }
    // corpo e braços
    px(3, 9, 8, 6, shirt);
    px(3, 14, 8, 1, shade(shirt, -30));
    px(2, 10 + (frame === 1 ? 1 : 0), 1, 4, shade(shirt, -20));
    px(11, 10 + (frame === 2 ? 1 : 0), 1, 4, shade(shirt, -20));
    px(2, 14 + (frame === 1 ? 1 : 0), 1, 1, skin);
    px(11, 14 + (frame === 2 ? 1 : 0), 1, 1, skin);
    // pescoço e cabeça
    px(6, 8, 2, 1, shade(skin, -15));
    px(3, 1, 8, 7, skin);
    px(4, 0, 6, 1, skin);
    px(2, 4, 1, 2, skin); // orelhas
    px(11, 4, 1, 2, skin);

    if (dir === "down") {
      px(5, 4, 1, 2, "#1b1b22"); // olhos
      px(8, 4, 1, 2, "#1b1b22");
      px(6, 6, 2, 1, shade(skin, -35)); // boca
      px(4, 6, 1, 1, shade(skin, -10));
      px(9, 6, 1, 1, shade(skin, -10));
      // cabelo de frente
      if (style === 0) { px(3, 0, 8, 2, hairC); px(4, -1, 6, 1, hairC); px(3, 2, 1, 2, hairC); px(10, 2, 1, 2, hairC); px(4, 2, 3, 1, hairC); }
      if (style === 1) { px(3, 0, 8, 2, hairC); px(4, -1, 6, 1, hairC); px(2, 2, 2, 10, hairC); px(10, 2, 2, 10, hairC); px(4, 2, 2, 1, hairC); }
      if (style === 2) { px(2, -1, 10, 3, hairC); px(3, -2, 8, 1, hairC); px(1, 1, 2, 5, hairC); px(11, 1, 2, 5, hairC); px(3, 2, 8, 1, hairC); px(4, -1, 1, 1, shade(hairC, 25)); px(8, 0, 1, 1, shade(hairC, 25)); }
      if (style === 3) { px(3, 0, 8, 2, hairC); px(4, -1, 6, 1, hairC); px(5, -3, 4, 2, hairC); px(3, 2, 1, 2, hairC); px(10, 2, 1, 2, hairC); }
    } else {
      // de costas: cabeça coberta pelo cabelo (menos careca)
      if (style !== 4) { px(3, 0, 8, 8, hairC); px(4, -1, 6, 1, hairC); }
      if (style === 1) px(3, 8, 8, 4, hairC);
      if (style === 2) { px(2, -1, 10, 8, hairC); px(3, -2, 8, 1, hairC); px(1, 1, 12, 5, hairC); }
      if (style === 3) px(5, -3, 4, 2, hairC);
    }

    // roupa
    if (dir === "down") {
      if (look.top === 1) { px(6, 9, 1, 3, "#f3f4f6"); px(7, 9, 1, 3, "#f3f4f6"); px(5, 12, 4, 2, shade(shirt, -25)); }
      if (look.top === 2) { px(5, 9, 1, 1, "#ffffff"); px(8, 9, 1, 1, "#ffffff"); px(6, 9, 2, 5, acc); px(6, 9, 2, 1, shade(acc, -30)); }
      if (look.top === 3) { px(5, 9, 4, 6, "#f3f4f6"); px(6, 11, 2, 2, acc); px(4, 9, 1, 6, shade(shirt, -35)); px(9, 9, 1, 6, shade(shirt, -35)); }
      // rosto
      if (look.beard === 1) { px(3, 5, 1, 3, hairC); px(10, 5, 1, 3, hairC); px(4, 6, 6, 2, hairC); px(6, 6, 2, 1, shade(hairC, -25)); }
      if (look.beard === 2) px(5, 6, 4, 1, hairC);
      if (look.glasses === 1 || look.glasses === 3) {
        const fc = look.glasses === 3 ? acc : dark;
        px(4, 3, 3, 1, fc); px(7, 3, 3, 1, fc); px(4, 4, 1, 2, fc); px(9, 4, 1, 2, fc); px(6, 4, 2, 1, fc);
        px(5, 4, 1, 2, "#1b1b22"); px(8, 4, 1, 2, "#1b1b22");
      }
      if (look.glasses === 2) { px(4, 4, 3, 2, dark); px(7, 4, 3, 2, dark); px(3, 4, 1, 1, dark); px(10, 4, 1, 1, dark); px(5, 4, 1, 1, "#4b5563"); px(8, 4, 1, 1, "#4b5563"); }
    } else {
      if (look.top === 1) px(4, 8, 6, 2, shade(shirt, -25)); // capuz
      if (look.top === 2) px(5, 8, 4, 1, "#ffffff");
    }
    // cabeça
    if (look.hat === 1) {
      px(3, -1, 8, 1, dark); px(2, 0, 1, 3, dark); px(11, 0, 1, 3, dark);
      px(1, 3, 2, 3, acc); px(11, 3, 2, 3, acc);
      if (dir === "down") { px(3, 6, 2, 1, dark); px(5, 6, 1, 1, acc); }
    }
    if (look.hat === 2) {
      px(3, -2, 8, 3, acc); px(5, -2, 4, 1, shade(acc, 30));
      if (dir === "down") px(2, 1, 10, 1, shade(acc, -40)); else px(4, 1, 6, 1, shade(acc, -40));
    }
    if (look.hat === 3) { px(3, -2, 8, 3, acc); px(3, 1, 8, 1, shade(acc, -30)); px(6, -3, 2, 1, "#ffffff"); }
    if (look.hat === 4) { px(8, -2, 4, 2, acc); px(9, -2, 2, 2, shade(acc, -35)); }
  } else {
    // de lado (direita; esquerda é espelhado)
    const stepA = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    if (!sitting) {
      px(5 + stepA, 15, 2, 3, pants);
      px(7 - stepA, 15, 2, 3, shade(pants, -15));
      px(5 + stepA, 18, 3, 1, shoes);
      px(7 - stepA, 18, 3, 1, shoes);
    } else {
      px(5, 14, 6, 2, pants); // coxas na horizontal
      px(10, 16, 2, 2, pants);
      px(10, 18, 3, 1, shoes);
    }
    px(4, 9, 6, 6, shirt);
    px(4, 14, 6, 1, shade(shirt, -30));
    px(6 + (frame === 0 ? 0 : stepA), 10, 2, 4, shade(shirt, -20));
    px(6 + (frame === 0 ? 0 : stepA), 14, 2, 1, skin);
    px(6, 8, 2, 1, shade(skin, -15));
    px(4, 1, 7, 7, skin);
    px(5, 0, 5, 1, skin);
    px(9, 4, 1, 2, "#1b1b22");
    px(10, 6, 1, 1, shade(skin, -35));
    px(5, 4, 1, 2, shade(skin, -12)); // orelha
    if (style === 0) { px(4, 0, 7, 2, hairC); px(5, -1, 5, 1, hairC); px(4, 2, 2, 3, hairC); }
    if (style === 1) { px(4, 0, 7, 2, hairC); px(5, -1, 5, 1, hairC); px(3, 2, 3, 10, hairC); }
    if (style === 2) { px(3, -1, 9, 3, hairC); px(4, -2, 7, 1, hairC); px(2, 1, 4, 6, hairC); }
    if (style === 3) { px(4, 0, 7, 2, hairC); px(5, -1, 5, 1, hairC); px(4, 2, 2, 3, hairC); px(2, 0, 3, 3, hairC); }
    // roupa de lado
    if (look.top === 1) px(4, 8, 2, 2, shade(shirt, -25));
    if (look.top === 2) { px(9, 9, 1, 1, "#ffffff"); px(9, 10, 1, 3, acc); }
    if (look.top === 3) px(9, 9, 1, 6, "#f3f4f6");
    // rosto de lado
    if (look.beard === 1) { px(6, 5, 5, 3, hairC); px(10, 6, 1, 1, shade(hairC, -25)); }
    if (look.beard === 2) px(9, 6, 2, 1, hairC);
    if (look.glasses === 1 || look.glasses === 3) { const fc = look.glasses === 3 ? acc : dark; px(8, 3, 3, 1, fc); px(8, 4, 1, 2, fc); px(10, 4, 1, 2, fc); px(6, 4, 2, 1, fc); }
    if (look.glasses === 2) { px(8, 4, 3, 2, dark); px(6, 4, 2, 1, dark); }
    // cabeça de lado
    if (look.hat === 1) { px(5, -1, 5, 1, dark); px(5, 2, 2, 4, acc); px(7, 6, 3, 1, dark); }
    if (look.hat === 2) { px(4, -2, 7, 3, acc); px(9, 1, 4, 1, shade(acc, -40)); }
    if (look.hat === 3) { px(4, -2, 7, 3, acc); px(4, 1, 7, 1, shade(acc, -30)); px(7, -3, 2, 1, "#ffffff"); }
    if (look.hat === 4) { px(3, -1, 3, 2, acc); px(4, -1, 1, 2, shade(acc, -35)); }
  }
}

/** Sombra, anel de fala, bonequinho, nome com status, balão e aceno. */
export function drawAvatarFull(
  ctx: CanvasRenderingContext2D,
  a: {
    x: number; y: number; name: string; look: Look; dir: Dir; status: Status; muted: boolean;
    speaking: boolean; bubble: { text: string; until: number } | null; waveUntil: number; sitting: boolean;
  },
  frame: number, isMe: boolean, now: number,
) {
  const { x, y } = a;
  // sombra + anel de fala
  ctx.fillStyle = "#00000033";
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (a.speaking) {
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 15 + Math.sin(now / 110) * 1.5, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawCharacter(ctx, x, y, a.look, a.dir, frame, 2, a.sitting);
  if (a.sitting && a.dir === "up") {
    // encosto da cadeira por cima das costas
    ctx.fillStyle = "#2c2e3b";
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 2, 20, 8, 4);
    ctx.fill();
  }

  // nome
  const headTop = y - SPRITE_H * 2 - 4 + (a.sitting ? 6 : 0);
  ctx.font = "600 11px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const label = a.name + (a.muted ? " 🔇" : "");
  const tw = ctx.measureText(label).width;
  const w = tw + 22, h = 17, lx = x - w / 2, ly = headTop - h - 2;
  ctx.fillStyle = isMe ? "#5b3fd6ee" : "#1c1a2be6";
  ctx.beginPath();
  ctx.roundRect(lx, ly, w, h, 8);
  ctx.fill();
  ctx.fillStyle = STATUS_COLORS[a.status];
  ctx.beginPath();
  ctx.arc(lx + 9, ly + h / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(label, lx + 16, ly + h / 2 + 0.5);

  // aceno
  if (a.waveUntil > now) {
    ctx.font = "20px system-ui";
    ctx.textAlign = "center";
    const bob = Math.sin(now / 90) * 3;
    ctx.fillText("👋", x + 20, ly - 6 + bob);
  }

  // balão de chat
  if (a.bubble && a.bubble.until > now) {
    ctx.font = "500 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    const text = a.bubble.text.length > 60 ? a.bubble.text.slice(0, 57) + "…" : a.bubble.text;
    const lines = wrap(ctx, text, 150);
    const bw = Math.min(160, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16);
    const bh = lines.length * 15 + 10;
    const bx = x - bw / 2, by = ly - bh - 8;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#00000022";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, by + bh);
    ctx.lineTo(x, by + bh + 6);
    ctx.lineTo(x + 5, by + bh);
    ctx.fill();
    ctx.fillStyle = "#1f2130";
    lines.forEach((l, i) => ctx.fillText(l, x, by + 12 + i * 15));
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}
