export interface AvatarFrame {
  source: CanvasImageSource;
  sx: number;
  sy: number;
  y: number;
}

interface Fit {
  headX: number;
  /** centro do crânio (linhas logo abaixo do topo): estável entre quadros, não pega braço nem orelha */
  skullX: number;
  top: number;
  headWidth: number;
  chestX: number;
  chestY: number;
  chestWidth: number;
}

const fits = new WeakMap<CanvasImageSource, Map<number, Fit>>();
const probe = document.createElement("canvas");
probe.width = probe.height = 64;
const ctx = probe.getContext("2d", { willReadFrequently: true })!;

export function avatarFit({ source, sx, sy, y }: AvatarFrame, resolution = 1): Fit {
  let cache = fits.get(source);
  if (!cache) {
    cache = new Map();
    fits.set(source, cache);
  }
  const code = sx + sy * 512;
  let fit = cache.get(code);
  if (!fit) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.drawImage(source, sx*resolution, sy*resolution, 64*resolution, 64*resolution, 0, 0, 64, 64);
    const { data } = ctx.getImageData(0, 0, 64, 64);
    // O maior trecho sólido de cada linha ignora pontas de cabelo e mãos levantadas.
    const spans = Array.from({ length: 64 }, (_, row) => {
      let start = 0, length = 0, best = 0, left = 0;
      for (let x = 0; x < 64; x++) {
        if (data[(row * 64 + x) * 4 + 3] < 140) { length = 0; continue; }
        if (!length) start = x;
        length++;
        if (length > best) { best = length; left = start; }
      }
      return { width: best, center: left + best / 2 - 32 };
    });
    const first = spans.findIndex(span => span.width >= 9);
    let top = first < 0 ? 10 : first;
    while (top > 0 && spans[top-1].width >= 3) top--;
    const head = spans.slice(top + 3, top + 12).reduce((a, b) => b.width > a.width ? b : a, spans[top]);
    const chest = spans.slice(top + 24, top + 34).reduce((a, b) => b.width > a.width ? b : a, spans[top]);
    const skull = spans.slice(top + 1, top + 6).map(span => span.center).sort((a, b) => a - b)[2] ?? head.center;
    fit = {
      skullX: Math.max(-14, Math.min(14, skull)),
      headX: Math.max(-11, Math.min(11, head.center)), top,
      headWidth: Math.max(9, Math.min(31, head.width)),
      chestX: Math.max(-11, Math.min(11, chest.center)), chestY: Math.min(40, top + 25),
      chestWidth: Math.max(15, Math.min(28, chest.width)),
    };
    cache.set(code, fit);
  }
  return { ...fit, top: fit.top + y, chestY: fit.chestY + y };
}
