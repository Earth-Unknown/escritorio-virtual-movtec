import { paintHeadwear } from "./wardrobeLayers";
import { shade, ACC_COLORS, HAIR_COLORS, SKINS } from "./look";
import type { avatarFit } from "./avatarFit";
import type { Dir, Look } from "./types";

export function paintAccessories(ctx: CanvasRenderingContext2D, look: Look, dir: Dir, fit: ReturnType<typeof avatarFit>, custom: boolean, seated: boolean, head = true) {
  const color = ACC_COLORS[look.accColor];
  const ink = "#211d28";
  const front = dir === "down";
  const box = (fill: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };

  ctx.save();
  if (head) paintLegacyHead(ctx, look, dir, fit, custom);
  ctx.restore();
  ctx.save();
  const torso = Math.min(.78, fit.chestWidth / 29);
  ctx.translate(fit.chestX, fit.chestY + 33 * torso);
  ctx.scale(torso, torso);
  if (front && look.neck) {
    const neck = look.neck;
    box(neck === 1 ? ink : color, -5, -33, 10, 2);
    if (neck === 2) box("#ffdc98", -1, -30, 3, 3);
    if (neck === 3) {
      box(color, -1, -32, 2, 7);
      box("#ccdfea", -3, -27, 6, 7);
      box("#52789d", -2, -26, 4, 2);
    }
    if (neck === 4) {
      box(color, -2, -32, 4, 10);
      box(color, -1, -22, 2, 2);
    }
  }
  if (look.detail === 1 || look.detail === 3) {
    box(ink, 10, -22, 6, 4);
    box(look.detail === 1 ? "#81cbda" : color, 11, -23, 4, 3);
  }
  if (look.detail === 2 && dir !== "up") {
    box("#bcc6c9", 4, -19, 2, 3);
    box("#bcc6c9", 6, -17, 5, 2);
    box("#edf0e8", 10, -21, 2, 4);
  }
  if (look.detail === 5) {
    for (let i=0; i<11; i++) box("#70513d", 8-i, -34+i, 3, 2);
    box(ink,-9,-24,12,9);
    box("#996643",-8,-23,10,7);
    box("#c28e5e",-8,-23,10,3);
    box("#e7c78b",-4,-21,2,2);
  }
  if (look.detail === 6 && front) {
    // logo da Movtec bordado no peito (lado esquerdo de quem veste)
    box("#2f9fd0", 3, -28, 6, 2);
    box("#68d0e8", 4, -26, 6, 2);
    box("#2f9fd0", 3, -24, 5, 1);
  }
  if (look.detail === 4) {
    box("#503126", 11, -35, 9, 8);
    box("#91613b", 14, -36, 6, 7);
    box("#d2a768", 16, -41, 7, 6);
    box(ink, 21, -40, 2, 2);
    box("#ecc459", 22, -37, 3, 2);
    box("#ecc459", 14, -28, 5, 2);
  }
  ctx.restore();
  if (custom && !seated && look.pants === 6 && dir !== "up") {
    ctx.save();
    ctx.scale(.75, .77);
    box(SKINS[look.skin], -8, -12, 5, 2);
    box("#e8e3d6", -10, -13, 8, 1);
    box("#c8dce1", 3, -9, 6, 2);
    box(SKINS[look.skin], 4, -10, 4, 1);
    ctx.restore();
  }
}

/** Chapéus, óculos e barba dos bonequinhos antigos (cabeça grande, sem pontos do rosto medidos). */
function paintLegacyHead(ctx: CanvasRenderingContext2D, look: Look, dir: Dir, fit: ReturnType<typeof avatarFit>, custom: boolean) {
  const color = ACC_COLORS[look.accColor];
  const ink = "#211d28";
  const profile = dir === "left" || dir === "right";
  const box = (fill: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  const head = Math.min(.86, fit.headWidth / 30);
  ctx.translate(fit.headX, fit.top + 57 * head);
  ctx.scale(head, head);
  if ([1, 5, 6].includes(look.hat)) {
    const trim = look.hat === 5 ? "#98a2af" : color;
    box(ink, -9, -59, 18, 3);
    box("#abb5bb", -7, -59, 14, 1);
    for (const sign of [-1, 1]) {
      const x = sign < 0 ? -14 : 10;
      box(ink, x, -56, 4, 10);
      box(trim, x + 1, -54, 2, 7);
    }
    for (const x of profile ? [-7] : [-15, 9]) {
      box(ink, x+1, -49, 6, 11);
      box(ink, x, -47, 8, 7);
      box(shade(trim,-25), x+1, -47, 6, 7);
      box(trim, x+2, -47, 4, 6);
      box(shade(trim,65), x+2, -47, 2, 4);
      if (look.hat === 6) box("#eb6a57", x+3, -42, 3, 2);
    }
    if (look.hat !== 5 && dir !== "up") {
      const x = profile ? -3 : 12;
      box(ink, x, -40, 2, 4);
      box(ink, profile ? x : x-5, -37, 7, 2);
      box("#56616a", profile ? x+5 : x-5, -38, 3, 3);
    }
  } else paintHeadwear(ctx, look.hat, color, dir);

  if (dir !== "up" && look.glasses) {
    const frame = look.glasses === 2 ? ink : color;
    const round = look.glasses === 3;
    const centers = profile ? [3] : [-5, 5];
    for (const cx of centers) {
      box(frame, cx - (round ? 2 : 3), -47, round ? 4 : 6, 1);
      box(frame, cx - (round ? 2 : 3), -42, round ? 4 : 6, 1);
      box(frame, cx-4, -46, 1, 4);
      box(frame, cx+3, -46, 1, 4);
      box(look.glasses === 2 ? "#324658" : "#adcfdc55", cx-3, -46, 6, 4);
      box("#e1f1f0", cx-2, -46, 2, 1);
    }
    box(frame, profile ? -5 : -1, -45, profile ? 5 : 2, 1);
  }
  if (dir !== "up" && custom && look.beard) {
    const beard = HAIR_COLORS[look.hairColor];
    box(beard, -4, -38, 8, 2);
    if (look.beard === 1) {
      box(beard, -7, -36, 14, 2);
      box(beard, -4, -34, 8, 2);
    }
  }
}
