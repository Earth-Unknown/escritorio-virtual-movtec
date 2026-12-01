import { shade } from "./look";
import { drawLayer, uncoverFace, type Face } from "./headLayers";
import type { AvatarFrame, avatarFit } from "./avatarFit";

type Fit = ReturnType<typeof avatarFit>;

/** Cabelo montado em camadas: comprimento, textura e franja escolhidos separadamente. */
export const HAIR_LENGTHS = ["Curto", "Médio", "Longo"];
export const HAIR_TEXTURES = ["Liso", "Ondulado", "Cacheado"];
export const HAIR_BANGS = ["Sem franja", "Reta", "Lateral", "Cortina"];

export interface HairCut {
  /** 1 curto · 2 médio · 3 longo */
  length: number;
  /** 0 liso · 1 ondulado · 2 cacheado */
  texture: number;
  /** 0 sem · 1 reta · 2 lateral · 3 cortina */
  bangs: number;
}

// Medidas em pixels do sprite, relativas ao centro do crânio (u) e ao topo da cabeça (v).
const SKULL = { cy: 6.2, rx: 5.8, ry: 6.4 };
/** até onde o cabelo desce (v), por comprimento */
const BOTTOM = [0, 8.6, 15, 26.5];

const inEllipse = (u: number, v: number, cx: number, cy: number, rx: number, ry: number) =>
  ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2 < 1;

/** Forma de cada camada numa direção. Devolve 0 fora, 1 cabelo da frente, 2 cabelo de trás (fica atrás do corpo). */
function shapeOf(cut: HairCut, face: Face, row: number) {
  const vol = [0.5, 0.9, 1.5][cut.texture];
  const bottom = BOTTOM[cut.length];
  // borda irregular conforme a textura
  const edge = (t: number) => cut.texture === 0 ? 0
    : cut.texture === 1 ? Math.sin(t * 1.25) * .55
    : Math.abs(Math.sin(t * 1.7)) * .9 - .3;
  const hem = (u: number) => bottom + (cut.texture === 0 ? -Math.abs(u) * .08 : cut.texture === 1 ? Math.sin(u * 1.4) * .7 : Math.abs(Math.sin(u * 1.6)) * 1.1);
  const brow = face.eyeY - 1.7;

  if (row === 2) {
    // de costas: tudo cobre a cabeça e as costas
    return (u: number, v: number) => {
      if (inEllipse(u, v, 0, SKULL.cy - .2, SKULL.rx + vol, SKULL.ry + vol * .8) && v < 9.4 - (u / 5) ** 2 * 1.6) return 1;
      if (cut.length === 1) return 0;
      const half = (cut.length === 3 ? 7 + Math.max(0, v - 12) * .08 : 6.5) + vol + edge(v);
      return v > 3 && v < hem(u) && Math.abs(u) < half ? 1 : 0;
    };
  }

  if (row === 1) {
    // de perfil, olhando para a direita: rosto do lado direito
    const front = face.sideFront;
    return (u: number, v: number) => {
      const crown = inEllipse(u, v, -.9, SKULL.cy - .2, SKULL.rx + .6 + vol, SKULL.ry + vol * .8);
      const faceArea = u > 1.2 && v > 3 && inEllipse(u, v, front - .6, 10.6, 5.3, 7.6);
      // a franja acompanha a testa, sem sair dela como um bloco
      const bang = cut.bangs > 0 && u > 1 && u < front - .3 && v > 2.4 && v < brow + .5 - (u - 1) * (cut.bangs === 3 ? .25 : 0)
        && inEllipse(u, v, -.9, SKULL.cy, SKULL.rx + 1.3 + vol * .4, SKULL.ry + .3);
      if (bang) return 1;
      if (crown && !faceArea && (v < 7.4 || u < -2.6)) return 1;
      if (cut.length === 1) return 0;
      const back = -(SKULL.rx + 1.2 + vol) - (cut.length === 3 ? Math.max(0, v - 12) * .1 : 0) + edge(v);
      return v > 5 && v < hem(u + 3) && u > back && u < -1.4 + edge(v * 1.3) * .5 ? 1 : 0;
    };
  }

  // de frente
  return (u: number, v: number) => {
    const face0 = inEllipse(u, v, 0, 10.4, 5.2, 7.4) && v > 3;
    const a = Math.abs(u);
    let bang = false;
    if (cut.bangs === 1) bang = v > 2.5 && v < brow + Math.sin(u * 3) * .35 && a < 5.2;
    if (cut.bangs === 2) bang = v > 2.5 && v < Math.min(brow + .4, 2.6 + (u + 5.5) * .4) && a < 5.4;
    if (cut.bangs === 3) bang = v > 2.5 && v < 2.8 + a ** 1.5 * .26 && a > .5 && a < 5.4;
    if (bang) return 1;
    const crown = inEllipse(u, v, 0, SKULL.cy - .2, SKULL.rx + vol, SKULL.ry + vol * .8);
    if (crown && !face0 && v < 7.2) return 1;
    // costeletas até a orelha
    if (!face0 && a > 4.9 && a < SKULL.rx + vol * .7 && v > 4 && v < 9) return 1;
    if (cut.length === 1) return 0;
    // mechas que caem na frente dos ombros
    const outer = SKULL.rx + .6 + vol + (cut.length === 3 ? Math.max(0, v - 13) * .12 : 0) + edge(v + (u > 0 ? 1.7 : 0));
    const inner = v < 13 ? 0 : cut.length === 3 ? 4.2 + Math.max(0, v - 18) * .25 : 4.6;
    if (!face0 && a < outer && a > inner && v > 5 && v < hem(u)) return 1;
    // volume de trás, atrás do corpo
    const backHalf = (cut.length === 3 ? 7.2 + Math.max(0, v - 14) * .06 : 6.8) + vol + edge(v);
    if (v > 3 && v < hem(u) + .4 && a < backHalf) return 2;
    return 0;
  };
}

export function paintLayeredHair(ctx: CanvasRenderingContext2D, cut: HairCut, color: string, row: number, fit: Fit,
  frame: AvatarFrame, k: number, face: Face) {
  const key = `layered|${cut.length}|${cut.texture}|${cut.bangs}|${color}|${row}|${fit.headX}|${fit.top - frame.y}`;
  drawLayer(ctx, key, frame, k, (layer) => {
    const shape = shapeOf(cut, face, row);
    const x0 = fit.headX, y0 = fit.top;
    const o = Math.max(1 / k, .4);
    const tones = {
      line: shade(color, -78), dark: shade(color, -42), base: color, light: shade(color, 32), shine: shade(color, 70),
      back: shade(color, -22), backDark: shade(color, -58),
    };
    const wobble = (v: number) => cut.texture === 0 ? 0 : cut.texture === 1 ? Math.sin(v * 1.2) * .8 : Math.sin(v * 2.3) * 1.1;
    const paint = (which: 1 | 2) => (x: number, y: number) => {
      const u = x - x0, v = y - y0;
      const here = shape(u, v);
      if (here !== which) return null;
      const outside = (du: number, dv: number) => shape(u + du, v + dv) === 0;
      if (outside(o, 0) || outside(-o, 0) || outside(0, o) || outside(0, -o)) return tones.line;
      if (which === 2) {
        const strand = ((u * 1.1 + wobble(v)) % 1.6 + 1.6) % 1.6;
        return strand < .35 ? tones.backDark : tones.back;
      }
      // sombra junto ao rosto e às mechas da frente
      if (shape(u, v - 1.1) === 0 && v > 4) return tones.dark;
      if (cut.texture === 2) {
        // cachos: tufos arredondados com brilho no alto de cada um
        const size = 1.9, rowI = Math.floor(v / size);
        const cu = (u + (rowI % 2) * size / 2 + Math.sin(rowI * 1.7) * .4) / size, fu = cu - Math.floor(cu), fv = v / size - rowI;
        const d = Math.hypot(fu - .5, (fv - .55) * 1.1);
        if (d > .56) return tones.dark;
        if (d < .3 && fu < .5 && fv < .5) return tones.light;
        return tones.base;
      }
      // mechas: abrem a partir da risca no alto da cabeça e caem retas (ou em ondas) abaixo das orelhas
      const t = v < 8.5 ? Math.atan2(u, v + 3) * 9 : u * 1.15 + wobble(v);
      const strand = ((t % 1.7) + 1.7) % 1.7;
      if (strand < .3) return tones.dark;
      if (strand > .85 && strand < 1.05 && v < 11) return tones.light;
      // brilho em arco no alto da cabeça
      const arc = Math.abs(Math.hypot(u * .9, v - 6.4) - 5.2);
      if (arc < .45 && v < 3.6 && Math.abs(u) < 4) return tones.shine;
      return tones.base;
    };
    // de frente o volume de trás aparece só fora do corpo
    if (row === 0 && cut.length > 1) {
      layer.fill(x0 - 12, y0 - 3, x0 + 12, y0 + 30, paint(2));
      layer.cutBody();
    }
    layer.fill(x0 - 12, y0 - 3, x0 + 12, y0 + 30, paint(1));
    uncoverFace(layer, fit, face, row);
  });
}

