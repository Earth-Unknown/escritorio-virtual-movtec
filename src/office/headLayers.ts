import { shade } from "./look";
import type { AvatarFrame, avatarFit } from "./avatarFit";
import type { Dir } from "./types";

type Fit = ReturnType<typeof avatarFit>;
type Ctx = CanvasRenderingContext2D;

/**
 * Pontos do rosto dos corpos novos, medidos no sprite detalhado.
 * Tudo relativo ao centro do crânio (fit.headX) e ao topo da cabeça (fit.top), em pixels do sprite.
 */
export interface Face {
  eyeY: number; eyeMid: number; eyeDx: number;
  mouthY: number; chinY: number;
  /** de perfil (olhando para a direita) */
  sideEyeX: number; sideEyeY: number; sideFront: number;
}
export const FACES: Record<string, Face> = {
  "body-feminine": { eyeY: 7.5, eyeMid: .2, eyeDx: 3.4, mouthY: 11.7, chinY: 13, sideEyeX: 3.5, sideEyeY: 6.8, sideFront: 6.3 },
  "body-masculine": { eyeY: 6.2, eyeMid: -.1, eyeDx: 2.9, mouthY: 10.3, chinY: 12.3, sideEyeX: 3.6, sideEyeY: 5.7, sideFront: 6 },
};

// ------------------------------------------------------------------ camadas em pixel
// Cada camada é desenhada numa tela do tamanho do quadro (64px × resolução do sprite),
// com retângulos alinhados à grade: fica nítida tanto no escritório quanto no avatar detalhado.

const cache = new Map<string, HTMLCanvasElement>();
const sourceIds = new WeakMap<CanvasImageSource, number>();
let nextSource = 1;
export function frameKey(frame: AvatarFrame) {
  let id = sourceIds.get(frame.source);
  if (!id) sourceIds.set(frame.source, id = nextSource++);
  return `${id}:${frame.sx}:${frame.sy}`;
}

export interface Layer {
  ctx: Ctx;
  /** resolução (pixels de tela por pixel do sprite) */
  k: number;
  /** retângulo alinhado à grade da resolução */
  rect(color: string, x: number, y: number, w: number, h: number): void;
  /** elipse preenchida linha a linha (só entre y0 e y1, se dados) */
  ellipse(color: string, cx: number, cy: number, rx: number, ry: number, y0?: number, y1?: number): void;
  /** contorno de elipse com espessura t (só entre y0 e y1, se dados) */
  ring(color: string, cx: number, cy: number, rx: number, ry: number, t: number, y0?: number, y1?: number): void;
  line(color: string, x1: number, y1: number, x2: number, y2: number, t: number): void;
  /** mantém só o que cai dentro da silhueta do bonequinho */
  clipToBody(): void;
  /** apaga o que cai em cima do bonequinho (o que sobra fica "atrás" dele) */
  cutBody(): void;
  /** pinta pixel a pixel numa área: a função devolve a cor de cada ponto (ou nada) */
  fill(x0: number, y0: number, x1: number, y1: number, color: (x: number, y: number) => string | null | undefined): void;
  erase(x: number, y: number, w: number, h: number): void;
}

export function drawLayer(ctx: Ctx, key: string, frame: AvatarFrame, k: number, paint: (layer: Layer) => void) {
  const full = `${key}|${frameKey(frame)}|${k}`;
  let canvas = cache.get(full);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64 * k;
    const c = canvas.getContext("2d")!;
    c.imageSmoothingEnabled = false;
    c.setTransform(k, 0, 0, k, 32 * k, -frame.y * k);
    const snap = (v: number) => Math.round(v * k) / k;
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      const x0 = snap(x), y0 = snap(y);
      const x1 = Math.max(x0 + 1 / k, snap(x + w)), y1 = Math.max(y0 + 1 / k, snap(y + h));
      c.fillStyle = color;
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    const rows = (cy: number, ry: number, y0: number, y1: number, each: (y: number, dy: number) => void) => {
      const from = Math.max(snap(cy - ry), snap(y0)), to = Math.min(snap(cy + ry), snap(y1));
      for (let y = from; y < to; y += 1 / k) each(y, Math.abs(y + .5 / k - cy) / ry);
    };
    const layer: Layer = {
      ctx: c, k, rect,
      ellipse(color, cx, cy, rx, ry, y0 = -Infinity, y1 = Infinity) {
        rows(cy, ry, y0, y1, (y, d) => {
          if (d >= 1) return;
          const half = rx * Math.sqrt(1 - d * d);
          rect(color, cx - half, y, half * 2, 1 / k);
        });
      },
      ring(color, cx, cy, rx, ry, t, y0 = -Infinity, y1 = Infinity) {
        rows(cy, ry, y0, y1, (y, d) => {
          if (d >= 1) return;
          const outer = rx * Math.sqrt(1 - d * d);
          const di = Math.abs(y + .5 / k - cy) / (ry - t);
          const inner = di < 1 ? (rx - t) * Math.sqrt(1 - di * di) : 0;
          if (outer - inner < 1 / k || !inner) rect(color, cx - outer, y, outer * 2, 1 / k);
          else {
            rect(color, cx - outer, y, outer - inner, 1 / k);
            rect(color, cx + inner, y, outer - inner, 1 / k);
          }
        });
      },
      line(color, x1, y1, x2, y2, t) {
        const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * k));
        for (let i = 0; i <= steps; i++) {
          const p = i / steps;
          rect(color, x1 + (x2 - x1) * p - t / 2, y1 + (y2 - y1) * p - t / 2, t, t);
        }
      },
      clipToBody() {
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "destination-in";
        c.drawImage(frame.source, frame.sx * k, frame.sy * k, 64 * k, 64 * k, 0, 0, 64 * k, 64 * k);
        c.restore();
      },
      cutBody() {
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "destination-out";
        c.drawImage(frame.source, frame.sx * k, frame.sy * k, 64 * k, 64 * k, 0, 0, 64 * k, 64 * k);
        c.restore();
      },
      fill(x0, y0, x1, y1, color) {
        const step = 1 / k;
        for (let y = snap(y0); y < y1; y += step) {
          for (let x = snap(x0); x < x1; x += step) {
            const ink = color(x + step / 2, y + step / 2);
            if (ink) { c.fillStyle = ink; c.fillRect(x, y, step, step); }
          }
        }
      },
      erase(x, y, w, h) {
        c.save();
        c.globalCompositeOperation = "destination-out";
        c.fillStyle = "#000";
        c.fillRect(snap(x), snap(y), snap(x + w) - snap(x), snap(y + h) - snap(y));
        c.restore();
      },
    };
    paint(layer);
    if (cache.size >= 240) cache.delete(cache.keys().next().value!);
    cache.set(full, canvas);
  }
  ctx.drawImage(canvas, -32, frame.y, 64, 64);
}

/** Apaga cabelo em cima dos olhos (de frente) e na frente do rosto (de perfil). */
export function uncoverFace(layer: Layer, fit: Fit, face: Face, row: number) {
  const { headX: x, top } = fit;
  if (row === 0) {
    // só o olho em si: mechas que caem ao lado do rosto ficam inteiras
    for (const sign of [-1, 1]) layer.erase(x + face.eyeMid + sign * face.eyeDx - 1.2 - sign * .2, top + face.eyeY - .9, 2.4, 1.8);
  } else if (row === 1) {
    layer.erase(x + face.sideEyeX - 1.6, top + face.sideEyeY - 1.1, 8, face.chinY - face.sideEyeY + 3);
  }
}

// ------------------------------------------------------------------ acessórios da cabeça (corpos novos)

const INK = "#211d28";

export interface HeadLook { hat: number; glasses: number; beard: number; color: string; beardColor: string; }

/** Óculos, chapéus, fones e barba ancorados nos pontos do rosto. */
export function paintHeadGear(ctx: Ctx, look: HeadLook, dir: Dir, fit: Fit, face: Face, frame: AvatarFrame, k: number) {
  if (!look.hat && !look.glasses && !look.beard) return;
  const row = dir === "up" ? 2 : dir === "down" ? 0 : 1;
  const key = `gear|${look.hat}|${look.glasses}|${look.beard}|${look.color}|${look.beardColor}|${row}|${fit.headX}|${fit.top - frame.y}`;
  drawLayer(ctx, key, frame, k, (L) => {
    if (look.beard && row !== 2) beard(L, look, fit, face, row);
    hat(L, look, fit, face, row);
    if (look.glasses && row !== 2) glasses(L, look, fit, face, row);
  });
}

function beard(L: Layer, look: HeadLook, fit: Fit, face: Face, row: number) {
  const x = fit.headX, t = fit.top, c = look.beardColor, dark = shade(c, -25);
  const mouth = t + face.mouthY, chin = t + face.chinY;
  if (row === 0) {
    const mid = x + face.eyeMid;
    if (look.beard === 1) {
      // barba: acompanha a mandíbula, recortada pela silhueta do rosto
      L.ellipse(dark, mid, mouth - 1, 5.4, chin - mouth + 2.6, mouth - 1.5);
      L.ellipse(c, mid, mouth - 1, 5, chin - mouth + 2.2, mouth - 1.2);
      L.clipToBody();
      L.erase(mid - 1.3, mouth - .25, 2.6, .9);
    }
    if (look.beard === 3) {
      // cavanhaque: bigode fino e o queixo
      L.rect(c, mid - 1.4, mouth - 1, 2.8, .35);
      L.ellipse(c, mid, chin - .35, 1.25, .95);
      L.rect(c, mid - .3, mouth + .45, .6, .7);
      L.clipToBody();
      return;
    }
    L.rect(dark, mid - 2, mouth - 1.25, 4, 1);
    L.rect(c, mid - 1.7, mouth - 1.25, 3.4, .7);
  } else {
    const front = x + face.sideFront;
    if (look.beard === 1) {
      L.ellipse(dark, front - 2.6, mouth - .6, 3.6, chin - mouth + 2.4, mouth - 1.5);
      L.ellipse(c, front - 2.6, mouth - .6, 3.2, chin - mouth + 2, mouth - 1.2);
      L.clipToBody();
      L.erase(front - 1.8, mouth - .2, 2.4, .8);
    }
    if (look.beard === 3) {
      L.rect(c, front - 2.4, mouth - 1, 1.8, .35);
      L.ellipse(c, front - 1.5, chin - .35, 1.1, .95);
      L.clipToBody();
      return;
    }
    L.rect(dark, front - 3, mouth - 1.25, 2.6, 1);
    L.rect(c, front - 2.8, mouth - 1.25, 2.2, .7);
  }
}

function glasses(L: Layer, look: HeadLook, fit: Fit, face: Face, row: number) {
  const frameColor = look.glasses === 2 ? INK : look.color;
  const lens = look.glasses === 2 ? "#26313f" : "#bfe0ec66";
  const round = look.glasses === 3;
  const th = .5;
  const lensAt = (cx: number, cy: number, w: number) => {
    if (round) {
      L.ring(frameColor, cx, cy, w / 2 + .2, 1.55, th);
      L.ellipse(lens, cx, cy, w / 2 + .2 - th, 1.55 - th);
    } else {
      L.rect(frameColor, cx - w / 2, cy - 1.25, w, 2.5);
      L.rect(lens, cx - w / 2 + th, cy - 1.25 + th, w - th * 2, 2.5 - th * 2);
    }
    L.rect("#f2fbfb", cx - w / 2 + th + .2, cy - 1.25 + th + .1, .7, .4);
  };
  if (row === 0) {
    const y = fit.top + face.eyeY, mid = fit.headX + face.eyeMid;
    const w = Math.min(3.6, face.eyeDx * 2 - 1.3);
    for (const sign of [-1, 1]) lensAt(mid + sign * face.eyeDx, y, w);
    L.rect(frameColor, mid - face.eyeDx + w / 2, y - .75, face.eyeDx * 2 - w, th);
    L.rect(frameColor, fit.headX - 6.2, y - .75, mid - face.eyeDx - w / 2 - fit.headX + 6.2, th);
    L.rect(frameColor, mid + face.eyeDx + w / 2, y - .75, fit.headX + 6.2 - mid - face.eyeDx - w / 2, th);
  } else {
    const y = fit.top + face.sideEyeY, cx = fit.headX + face.sideEyeX + .7;
    lensAt(cx, y, 2.2);
    L.rect(frameColor, fit.headX - 2.2, y - .75, cx - 1.1 - fit.headX + 2.2, th);
  }
}

function hat(L: Layer, look: HeadLook, fit: Fit, face: Face, row: number) {
  const h = look.hat;
  if (!h) return;
  const x = fit.headX, t = fit.top, c = look.color;
  const side = row === 1, back = row === 2;
  // de costas o lado direito do boneco fica à esquerda da tela
  const mirror = back ? -1 : 1;
  const cx = side ? x - .5 : x;
  const ear = { x: side ? x - 2 : 0, y: t + face.eyeY + 1.2 };
  if (h === 1 || h === 5 || h === 6) {
    const trim = h === 5 ? "#98a2af" : c;
    const big = h !== 1;
    const cupW = big ? 2.8 : 2.3, cupH = big ? 4.6 : 4;
    const cup = (px: number) => {
      L.rect(INK, px - cupW / 2, ear.y - cupH / 2, cupW, cupH);
      L.rect(shade(trim, -25), px - cupW / 2 + .5, ear.y - cupH / 2 + .5, cupW - 1, cupH - 1);
      L.rect(trim, px - cupW / 2 + .5, ear.y - cupH / 2 + .5, cupW - 1.2, cupH - 1.6);
      L.rect(shade(trim, 60), px - cupW / 2 + .8, ear.y - cupH / 2 + .8, .6, cupH - 2.4);
      if (h === 6) L.rect("#eb6a57", px - .4, ear.y + cupH / 2 - 1.5, .8, .6);
    };
    if (side) {
      L.rect(INK, ear.x - .9, t - .5, 1.8, ear.y - t);
      L.rect(trim, ear.x - .45, t - .1, .9, ear.y - t - .4);
      cup(ear.x);
      if (h !== 5) {
        L.line(INK, ear.x + 1, ear.y + 1.4, x + face.sideFront - 1.6, t + face.mouthY - .3, .6);
        L.rect("#56616a", x + face.sideFront - 2.1, t + face.mouthY - .9, 1.2, 1.1);
      }
    } else {
      L.ring(INK, x, ear.y, 6.9, ear.y - t + 1.2, 1.1, -Infinity, ear.y - cupH / 2 + .3);
      L.ring(trim, x, ear.y, 6.6, ear.y - t + .9, .5, -Infinity, ear.y - cupH / 2 + .3);
      for (const sign of [-1, 1]) cup(x + sign * 6.4);
      if (h !== 5 && !back) {
        const from = x - 6.2, mouthX = x + face.eyeMid - 1.6, mouthY = t + face.mouthY - .2;
        L.line(INK, from, ear.y + 1.6, mouthX, mouthY, .6);
        L.rect("#56616a", mouthX - .4, mouthY - .55, 1.3, 1.1);
      }
    }
  } else if (h === 12) {
    // faixa elástica na testa: o cabelo fofo sobra por cima
    const dark = shade(c, -30), light = shade(c, 70);
    const band = (u: number, v: number) => {
      if (side) {
        const along = (u - (x - 6.8)) / (x + face.sideFront - .4 - (x - 6.8));
        if (along < 0 || along > 1) return null;
        const top = t + 5.8 - along * 3;
        return v < top ? null : v < top + .5 ? light : v < top + 1.8 ? c : v < top + 2.2 ? dark : null;
      }
      const du = u - x;
      if (Math.abs(du) > 6.5) return null;
      const top = t + (back ? 5.2 : 2.9) + (du / 6) ** 2 * 1.5;
      return v < top ? null : v < top + .5 ? light : v < top + 1.8 ? c : v < top + 2.2 ? dark : null;
    };
    L.fill(x - 8, t - 1, x + 8, t + 10, band);
  } else if (h === 2) {
    // boné
    const dark = shade(c, -35), light = shade(c, 45);
    L.ellipse(dark, cx, t + 4.6, 6.6, 5.9, -Infinity, t + 4.6);
    L.ellipse(c, cx, t + 4.6, 6.1, 5.4, -Infinity, t + 4.3);
    L.ellipse(light, cx - 1.6, t + 1.2, 2.2, 1.1);
    L.rect(dark, cx - .45, t - 1.4, .9, .7);
    if (side) {
      L.rect(dark, x + 3, t + 3.7, 6.2, 1.3);
      L.rect(c, x + 3, t + 3.7, 5.8, .7);
    } else if (back) {
      L.rect(dark, cx - 1.8, t + 3, 3.6, 1.6);
      L.rect(light, cx - 1.2, t + 3.4, 2.4, .5);
    } else {
      L.ellipse(dark, cx, t + 4.5, 7.4, 1.2);
      L.ellipse(c, cx, t + 4.3, 7, .8);
      L.rect(light, cx - .4, t + .2, .8, 3.6);
    }
  } else if (h === 3) {
    // gorro
    const dark = shade(c, -35), light = shade(c, 45);
    L.ellipse(dark, cx, t + 5.4, 6.8, 6.9, -Infinity, t + 4.4);
    L.ellipse(c, cx, t + 5.4, 6.3, 6.4, -Infinity, t + 4.4);
    for (let i = -4; i <= 4; i += 2) L.rect(light, cx + i - .25, t - .3 + Math.abs(i) * .25, .5, 4.2 - Math.abs(i) * .25);
    L.rect(dark, cx - 6.9, t + 3.6, 13.8, 2.5);
    for (let i = -6.4; i < 6.4; i += 1.2) L.rect(c, cx + i, t + 3.9, .7, 1.9);
    L.ellipse(dark, cx, t - 1.6, 1.8, 1.7);
    L.ellipse(light, cx, t - 1.7, 1.4, 1.3);
  } else if (h === 8) {
    // boina
    const dark = shade(c, -35), light = shade(c, 45);
    L.ellipse(dark, cx - 1 * mirror, t + 1.2, 7.4, 2.8);
    L.ellipse(c, cx - 1 * mirror, t + .9, 7, 2.4);
    L.ellipse(light, cx - 2.4 * mirror, t + .2, 2.6, .9);
    L.rect(dark, cx - 5.6, t + 2.4, 11.2, 1);
    L.rect(dark, cx - .4 + 1.3 * mirror, t - 2.3, .8, 1);
  } else if (h === 10) {
    // lenço com nó
    const dark = shade(c, -35), light = shade(c, 50);
    L.ellipse(dark, cx, t + 4.4, 6.7, 5.6, -Infinity, t + 4.4);
    L.ellipse(c, cx, t + 4.4, 6.2, 5.1, -Infinity, t + 4.1);
    for (const [dx, dy] of [[-3, 1.2], [0, .3], [3, 1.2], [-1.5, 2.8], [1.5, 2.8], [-4.5, 3.2], [4.5, 3.2]]) L.rect(light, cx + dx - .3, t + dy, .6, .6);
    L.rect(dark, cx - 6.6, t + 3.6, 13.2, .9);
    const knot = side ? x - 6.4 : back ? cx : cx + 6;
    if (!(row === 0)) {
      L.ellipse(dark, knot, t + 4.2, 1.2, 1);
      L.line(dark, knot, t + 4.6, knot - 1.4, t + 7.4, .9);
      L.line(c, knot + .2, t + 4.6, knot + 1, t + 7, .8);
    } else L.ellipse(dark, knot, t + 3.8, .9, .9);
  } else if (h === 9) {
    // tiara de pérolas
    const pearls = side ? [-.6, -.3, 0, .3] : [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1];
    for (const p of pearls) {
      const a = -Math.PI / 2 + p * 1.15;
      const px = cx + Math.cos(a) * (side ? 5.2 : 5.6), py = t + 5.4 + Math.sin(a) * 4.9;
      L.ellipse("#b9a99a", px, py + .1, .65, .65);
      L.ellipse("#f6ece0", px, py, .55, .55);
      L.rect("#ffffff", px - .3, py - .35, .3, .3);
    }
  } else {
    // laço, grampos, presilha: enfeites no alto da cabeça, do lado direito
    const ax = side ? x + 1 : x + 3.6 * mirror, ay = t + (h === 7 ? 2.6 : 1);
    if (h === 4) {
      const dark = shade(c, -35);
      for (const sign of [-1, 1]) {
        L.ellipse(dark, ax + sign * 1.5, ay, 1.7, 1.3);
        L.ellipse(c, ax + sign * 1.4, ay - .1, 1.3, .9);
      }
      L.ellipse(dark, ax, ay, .8, .9);
      L.rect(shade(c, 50), ax - .25, ay - .4, .5, .4);
    } else if (h === 7) {
      for (const [dy, dx] of [[0, 0], [1.4, .4]]) {
        L.rect(INK, ax - 1.5 + dx, ay + dy - .1, 3.2, .9);
        L.rect(c, ax - 1.3 + dx, ay + dy, 2.8, .55);
        L.rect("#f1bd56", ax + 1 + dx, ay + dy, .5, .55);
      }
    } else if (h === 11) {
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2 - Math.PI / 2;
        L.ellipse(shade(c, -30), ax + Math.cos(a) * 1.1, ay + 1.2 + Math.sin(a) * 1.1, .9, .9);
        L.ellipse(c, ax + Math.cos(a) * 1.05, ay + 1.1 + Math.sin(a) * 1.05, .7, .7);
      }
      L.ellipse("#f1bd56", ax, ay + 1.2, .6, .6);
    }
  }
}
