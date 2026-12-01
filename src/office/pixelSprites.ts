import { ACC_COLORS, HAIR_COLORS, PANTS, SHIRTS, SKINS } from "./look";
import { avatarModelSprite, premadeSprite } from "./avatarModels";
import { CAFE_DURATION, cafeSprite, type CafeOrder } from "./cafe";
import { avatarFit, type AvatarFrame } from "./avatarFit";
import { paintTop } from "./wardrobeLayers";
import { paintAccessories } from "./pixelAccessories";
import { paintLayeredHair } from "./layeredHair";
import { drawLayer, FACES, paintHeadGear, uncoverFace, type Face } from "./headLayers";
import type { Dir, Look } from "./types";

const files = import.meta.glob("../assets/pixel/*.png", { eager: true, import: "default", query: "?url&no-inline" });
const urls = new Map(Object.entries(files).map(([path, url]) => [path.split("/").pop()!.slice(0, -4), url as string]));
const images = new Map<string, HTMLImageElement>();
for (const [id, url] of urls) {
  if (id.endsWith("-portrait") || id === "wardrobe-room") continue;
  const image = new Image();
  image.src = url;
  images.set(id, image);
}

export const decorationSprite = (id: string) => id === "coffee" ? "mug" : id === "cake" ? "cafe-cake" : id;
export const chairSprite = (style: string | undefined) => style === "executiva" ? "armchair" : style === "bola" ? "beanbag" : "chair";
export const spriteUrl = (id: string) => urls.get(id);

export function sprite(id: string) {
  const image = images.get(id);
  return image?.complete && image.naturalWidth ? image : undefined;
}

export function prop(ctx: CanvasRenderingContext2D, id: string, x: number, bottom: number, width: number, maxHeight: number, flip = false) {
  const image = sprite(id);
  if (!image) return;
  const scale = Math.min(width / image.width, maxHeight / image.height);
  const w = Math.round(image.width * scale), h = Math.round(image.height * scale);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(bottom));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(image, -Math.floor(w / 2), -h, w, h);
  ctx.restore();
}

const palettes = new Map<string, HTMLCanvasElement>();
const detailedPalettes = new Map<string, HTMLCanvasElement>();
function recolor(sheet: HTMLImageElement, body: string, look: Look, resolution = 1) {
  const key = [sheet.src, body, look.skin, body === "neutral" ? 0 : look.hairColor, look.shirt, look.pants].join("|");
  const cache = resolution > 1 ? detailedPalettes : palettes;
  const cached = cache.get(key);
  if (cached) return cached;
  if (cache.size >= (resolution > 1 ? 6 : 64)) cache.delete(cache.keys().next().value!);
  const canvas = document.createElement("canvas");
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(sheet, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const palette = [SKINS[look.skin], HAIR_COLORS[look.hairColor], SHIRTS[look.shirt], PANTS[look.pants]]
    .map((hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16)));
  const base = [[220, 145, 94], [82, 53, 36], [54, 56, 76], [58, 58, 67]];
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!pixels.data[i + 3]) continue;
    const y = (Math.floor(i / 4 / canvas.width / resolution) % 64);
    const [r, g, b] = pixels.data.subarray(i, i + 3);
    const warm = r > g * 1.13 && g > b * 1.05;
    const tone = body === "neutral" ? (warm && r > 96 ? 0 : y >= 22 && y < 34 ? 2 : y >= 34 && y < 60 ? 3 : -1) : warm && r > 105 && y >= (body === "cropped" ? 7 : 16) && y < 49 ? 0
      : warm && (y < 27 || (body === "lorraine" && y < 45)) ? 1
      : y >= 30 && y < 50 && !warm ? 2 : y >= 50 && y < 60 && !warm ? 3 : -1;
    if (tone < 0 || Math.max(r, g, b) < 27) continue;
    for (let channel = 0; channel < 3; channel++) {
      const sample = pixels.data[i + channel];
      const reference = body === "neutral" && tone === 0 ? [208,151,113] : base[tone];
      const delta = (palette[tone][channel] - reference[channel]) * (sample < 50 ? 0.38 : 0.67);
      pixels.data[i + channel] = sample + delta;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  cache.set(key, canvas);
  return canvas;
}

const bodyHair: Record<number, string> = { 0: "crop", 1: "long-wave", 3: "bun", 5: "fade", 9: "buzz", 10: "long-straight" };
const hairArt: Record<number, string> = { 2: "curls", 6: "buns", 7: "braids", 8: "bob", 11: "pony", 12: "mohawk", 13: "afro", 14: "curtain", 15: "pigtails", 16: "pixie" };
const croppedBases: Record<number, number> = { 4: 5, 5: 8, 9: 1, 10: 2 };

export function avatarSprite(look: Look) {
  const premade = premadeSprite(look);
  if (premade) return premade;
  if (look.body) return "body-" + look.body;
  const model = croppedBases[look.hair] || (hairArt[look.hair] ? 5 : 0);
  return model ? avatarModelSprite(model) : look.hair === 1 || look.hair === 3 ? "lorraine" : "brenno";
}

const detailResolution = new WeakMap<CanvasImageSource, number>();
function region(ctx: CanvasRenderingContext2D, source: CanvasImageSource, x: number, y: number, w: number, h: number,
  dx: number, dy: number, dw: number, dh: number) {
  const k = detailResolution.get(source) ?? 1;
  ctx.drawImage(source,x*k,y*k,w*k,h*k,dx,dy,dw,dh);
}
function drawAvatarFrame(ctx: CanvasRenderingContext2D, source: CanvasImageSource, sx: number, sy: number, y = -64): AvatarFrame {
  region(ctx, source, sx, sy, 64, 64, -32, y, 64, 64);
  return { source, sx, sy, y };
}

function paintTeam(ctx: CanvasRenderingContext2D, sheet: CanvasImageSource, row: number, phase: number,
  moving: boolean, running: boolean, seated: boolean, motion?: CanvasImageSource) {
  const y = row * 64;
  if (seated && row === 2 && motion) {
    return drawAvatarFrame(ctx, motion, 128, 0);
  }
  if (!moving && !seated) {
    return row === 1 && motion ? drawAvatarFrame(ctx, motion, 64, 0) : drawAvatarFrame(ctx, sheet, 0, y);
  }
  if (moving && row === 1 && !seated) {
    const stride = phase === 0 || phase === 2;
    const rise = stride ? 0 : running ? 3 : 1;
    if (running && motion && stride) {
      return drawAvatarFrame(ctx, motion, 384, 0, -64 - (phase === 2 ? 2 : 0));
    }
    if (running) ctx.transform(1, 0, -.09, 1, 0, 0);
    return phase === 0 || !motion ? drawAvatarFrame(ctx, sheet, 0, y, -64 - rise)
      : drawAvatarFrame(ctx, motion, stride ? 0 : 64, 0, -64 - rise);
  }
  const hip = 43;
  const base = seated ? -55 : -64 - (running && phase % 2 ? 2 : 0);
  region(ctx, sheet, 0, y, 64, hip, -32, base, 64, hip);
  const leg = 64 - hip;
  const lift = running ? 5 : 3;
  const h = seated ? 12 : leg;
  const left = !seated && phase === 1 ? lift : 0;
  const right = !seated && phase === 3 ? lift : 0;
  region(ctx, sheet, 0, y + hip, 32, leg, -32, base + hip, 32, h - left);
  region(ctx, sheet, 32, y + hip, 32, leg, 0, base + hip, 32, h - right);
  return { source: sheet, sx: 0, sy: y, y: base };
}

const dyedHair = new Map<string, HTMLCanvasElement>();

function hairSheet(image: HTMLImageElement, color: string) {
  const key = image.src + color;
  const cached = dyedHair.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const rgb = [1,3,5].map(start => parseInt(color.slice(start,start+2),16));
  for (let i=0; i<data.data.length; i+=4) {
    if (!data.data[i+3]) continue;
    const light = Math.min(1,(data.data[i]*.5 + data.data[i+1]*.4 + data.data[i+2]*.1)/148);
    for (let c=0; c<3; c++) data.data[i+c] = rgb[c]*(.19 + light*.83) + Math.max(0,light-.55)*83;
  }
  ctx.putImageData(data,0,0);
  if (dyedHair.size >= 128) dyedHair.delete(dyedHair.keys().next().value!);
  dyedHair.set(key,canvas);
  return canvas;
}

export function avatarLayerIds(look: Look, detailed = false) {
  const body = avatarSprite(look);
  if (body.startsWith("chibi-")) return [body, body + "-detail"];
  const art = !(look.body && look.hairLength) && (hairArt[look.hair] ?? (look.body && bodyHair[look.hair]));
  return [body, body+"-motion", ...(detailed && body.startsWith("body-") ? [body+"-detail",body+"-motion-detail"] : []), ...(art ? ["hair-"+art] : [])];
}

const hairline: Record<string,number> = { pony:26, mohawk:27, buns:23, bun:19,
    afro:17, curls:20, bob:16, braids:10, "long-straight":10, "long-wave":12,
    pixie:20, curtain:16, pigtails:16, crop:15, fade:10, buzz:8 };
// Centro da abertura do rosto na célula de frente (quase todos ficam em 24).
// O rabo de cavalo é assimétrico: centrado em 24, a mecha lateral cobria o olho.
const faceCenter: Record<string,number> = { pony:29.5 };

// Cortes rentes acompanham o formato da cabeça (sem virar um "bloco" por cima).
const closeCuts = new Set(["buzz", "fade"]);

function paintHair(ctx: CanvasRenderingContext2D, look: Look, row: number, fit: ReturnType<typeof avatarFit>,
  frame: AvatarFrame, k: number, face?: Face) {
  const art = hairArt[look.hair] ?? (look.body && bodyHair[look.hair]);
  const image = art ? sprite("hair-" + art) : undefined;
  if (!image) return;
  const key = `hair|${art}|${look.hairColor}|${row}|${fit.headX}|${fit.top - frame.y}|${fit.headWidth}|${face ? 1 : 0}`;
  drawLayer(ctx, key, frame, k, (layer) => {
    const c = layer.ctx;
    const dyed = hairSheet(image, HAIR_COLORS[look.hairColor]);
    // Registration is measured in the original 48px hair cells. The fringe
    // meets the forehead even for tall buns and the front of a side profile.
    const templeSpan = art==="buns" || art==="pigtails" ? 29 : art==="afro" || art==="curls" ? 32 : 39;
    const unit = fit.headWidth / templeSpan;
    const anchor = row===1 ? 28 : row===0 ? faceCenter[art!] ?? 24 : 24;
    const fringe = hairline[art!] ?? 15;
    const forehead = fit.top + fit.headWidth*.26;
    const x = fit.headX - anchor*unit;
    const crown = fit.top - (row===2 ? 1.5 : 1);
    const y = Math.min(crown,forehead - fringe*unit) - (row!==2 && (art==="afro" || art==="curls") ? 3 : 0);
    // Short cuts and tied styles expose their roots between the painted strands.
    // Lay a fitted crown underneath so transparent parts never show a bald patch;
    // it is clipped to the head so it never pokes out as a flat dome.
    const radius = fit.headWidth*.46;
    c.fillStyle = HAIR_COLORS[look.hairColor];
    c.beginPath();
    c.ellipse(fit.headX,crown+radius*.7,radius,radius*.76,0,Math.PI,2*Math.PI);
    c.fill();
    layer.clipToBody();
    const split = fringe+2;
    c.drawImage(dyed,row*48,0,48,split,x,y,48*unit,split*unit);
    const tail = art==="long-straight" || art==="braids" ? 1.6 : 1;
    c.drawImage(dyed,row*48,split,48,48-split,x,y+split*unit,48*unit,(48-split)*unit*tail);
    if (closeCuts.has(art!)) layer.clipToBody();
    if (face) uncoverFace(layer, fit, face, row);
  });
}

function paintFood(ctx: CanvasRenderingContext2D, look: Look, order: CafeOrder, elapsed: number, gesture: boolean) {
  const raised = elapsed >= 160 && elapsed < 1210 && Math.floor((elapsed - 160) / 290) % 2 === 0;
  const y = gesture ? -36 : raised ? -37 : -27;
  const food = cafeSprite(order.item);
  if (!gesture) {
    ctx.fillStyle = "#30212b";
    ctx.fillRect(2, y - 2, 9, 10);
    ctx.fillStyle = SKINS[look.skin];
    ctx.fillRect(3, y - 1, 7, 7);
  }
  const size = elapsed > 950 && order.item.sound !== "sip" ? 7 : 10;
  prop(ctx, food, gesture ? 0 : 4, y + 5, size, size);
  if (raised && order.item.sound !== "sip") {
    ctx.fillStyle = "#e5b878";
    ctx.fillRect(10, y - 5, 2, 2);
    ctx.fillRect(12, y - 2, 2, 1);
  }
}

/**
 * Personagens de arte própria (Brenno e Lorraine): um sprite de frente só, então o movimento é
 * um balanço de passos, e sentado mostra só o tronco. Com `detailed` usa a versão em dobro de resolução.
 */

/** Versão "de costas" do personagem de frente: o rosto vira cabelo e o logo da camisa some. */
const backs = new Map<string, { canvas: HTMLCanvasElement; skin: string }>();
function chibiBack(image: HTMLImageElement) {
  const cached = backs.get(image.src);
  if (cached) return cached;
  const W = image.naturalWidth, H = image.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.drawImage(image, 0, 0);
  const data = c.getImageData(0, 0, W, H), px = data.data;
  const isSkin = (i: number) => px[i + 3] > 200 && px[i] > 185 && px[i] - px[i + 1] > 30 && px[i + 1] > px[i + 2];
  const headRows = Math.floor(H * .4);
  let x0 = W, x1 = 0, y0 = H, y1 = 0, rs = 0, gs = 0, bs = 0, n = 0;
  for (let y = 0; y < headRows; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (!isSkin(i)) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    rs += px[i]; gs += px[i + 1]; bs += px[i + 2]; n++;
  }
  const skin = n ? `rgb(${Math.round(rs / n)},${Math.round(gs / n)},${Math.round(bs / n)})` : "#d89a6a";
  if (n) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2 + W * .03, ry = (y1 - y0) / 2 + H * .015;
    const hair: number[][] = [];
    for (let y = 0; y < headRows; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (px[i + 3] > 200 && px[i] < 150 && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1.15) hair.push([px[i], px[i + 1], px[i + 2]]);
    }
    if (hair.length) for (let y = 0; y < headRows; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (px[i + 3] < 200 || ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
      const h = hair[(x * 7 + y * 13 + ((x * y) % 5)) % hair.length];
      px[i] = h[0]; px[i + 1] = h[1]; px[i + 2] = h[2];
    }
  }
  // logo da camisa (azul-turquesa) some nas costas
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200 && px[i] < 110 && px[i + 1] > 120 && px[i + 2] > 120) { px[i] = 26; px[i + 1] = 26; px[i + 2] = 30; }
  c.putImageData(data, 0, 0);
  const out = { canvas, skin };
  backs.set(image.src, out);
  return out;
}

function paintChibi(ctx: CanvasRenderingContext2D, body: string, dir: Dir, moving: boolean, pose: string, time: number,
  x: number, y: number, scale: number, travel?: number, running = false, detailed = false) {
  const fine = sprite(body + "-detail");
  const front = fine ?? sprite(body);
  if (!front) return;
  const back = dir === "up" ? chibiBack(front) : undefined;
  const image: CanvasImageSource & { width: number; height: number } = back?.canvas ?? front;
  const k = fine ? 2 : 1;
  const w = image.width / k, h = image.height / k;
  const walking = moving && pose === "stand";
  const phase = Math.floor(travel === undefined ? time / (running ? 73 : 112) : travel / (running ? 16 : 13)) % 4;
  const bob = walking ? (phase % 2 ? -1 : 0) : 0;
  const lean = walking ? (phase === 1 ? -.5 : phase === 3 ? .5 : 0) : 0;
  const seated = pose === "sit";
  const keep = seated ? .76 : 1;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(dir === "left" ? -scale : scale, scale);
  // no jogo a versão grande é reduzida com suavização (guarda o rosto); no provador fica nítida
  ctx.imageSmoothingEnabled = !detailed;
  ctx.imageSmoothingQuality = "high";
  const sh = image.height * keep;
  ctx.drawImage(image, 0, 0, image.width, sh, -Math.round(w / 2) + lean, -Math.round(h * keep) + bob, w, sh / k);
  if (pose === "wave") {
    // braço levantado acenando (a arte só tem um desenho de frente)
    const up = Math.floor(time / 140) % 2;
    const arm = back?.skin ?? chibiBack(front).skin;
    const bx = Math.round(w / 2) - 8, by = -Math.round(h) + Math.round(h * .5);
    ctx.fillStyle = "#2a1a14";
    ctx.fillRect(bx - 1, by - 12 - up, 6, 14 + up);
    ctx.fillRect(bx - 2 + up, by - 17 - up, 8, 6);
    ctx.fillStyle = arm;
    ctx.fillRect(bx, by - 10 - up, 4, 12 + up);
    ctx.fillRect(bx - 1 + up, by - 16 - up, 6, 4);
  }
  ctx.restore();
}

export function paintCharacter(ctx: CanvasRenderingContext2D, look: Look, name: string, dir: Dir, moving: boolean,
  pose: "stand" | "sit" | "wave" | "hug", time: number, x: number, y: number, scale = 1, order?: CafeOrder,
  running = false, travel?: number, detailed = false) {
  const identity = name.trim().toLowerCase().split(/\s+/)[0];
  const body = avatarSprite(look);
  if (body.startsWith("chibi-")) return paintChibi(ctx, body, dir, moving, pose, time, x, y, scale, travel, running, detailed);
  const team = body.startsWith("body-") || body.startsWith("team-");
  const seated = pose === "sit";
  const elapsed = order ? time - order.started : Infinity;
  const eating = !!order && elapsed >= 0 && elapsed < CAFE_DURATION;
  const feeding = eating && elapsed >= 155 && elapsed < 1150 && Math.floor((elapsed - 155) / 300) % 2 === 0;
  const walking = moving && pose === "stand" && !eating;
  const side = dir === "right" || dir === "left";
  const facing = eating || pose === "wave" ? "down" : dir;
  const row = facing === "up" ? 2 : facing === "down" ? 0 : 1;
  const phase = Math.floor(travel === undefined ? time / (running ? 73 : 112) : travel / (running ? 16 : 13)) % 4;
  const gesture = !team && (seated || feeding || (pose === "hug" && side)) ? sprite(body + "-gestures") : undefined;
  const waving = !team && pose === "wave" && !eating ? sprite(body + "-actions") : undefined;
  const run = !team && walking && running ? sprite(body + "-run") : undefined;
  const detail = detailed && body.startsWith("body-") && sprite(body+"-detail") && sprite(body+"-motion-detail");
  const resolution = detail ? 3 : 1;
  const sheet = gesture ?? waving ?? run ?? sprite(detail ? body+"-detail" : body);
  if (!sheet) return;
  const isPreset = !!premadeSprite(look) || (!look.body && identity === body && look.skin === 1 && look.hairColor === (body === "lorraine" ? 1 : 0)
    && look.shirt === (body === "lorraine" ? 4 : 7) && look.pants === 1);
  const source = isPreset ? sheet : recolor(sheet, look.body ? "neutral" : team ? "cropped" : body, look,resolution);
  const motion = team ? sprite(body + (detail ? "-motion-detail" : "-motion")) : undefined;
  const variant = motion && (isPreset ? motion : recolor(motion, look.body ? "neutral" : "cropped", look,resolution));
  if (detail) {
    detailResolution.set(source,resolution);
    if (variant) detailResolution.set(variant,resolution);
  }

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing === "left" ? -scale : scale, scale);
  ctx.imageSmoothingEnabled = false;
  let frame: AvatarFrame;
  if (team) {
    if (variant && pose === "hug" && side) {
      frame = drawAvatarFrame(ctx, variant, 320, 0);
    } else if (variant && (feeding || (pose === "wave" && !eating))) {
      frame = drawAvatarFrame(ctx, variant, feeding ? 192 : 256, 0, -64 + (feeding ? 0 : Math.floor(time / 125) % 2));
    } else frame = paintTeam(ctx, source, row, phase, walking, running, seated, variant);
  } else if (gesture) {
    const index = seated ? dir === "down" ? 0 : dir === "up" ? 1 : 2 : pose === "hug" ? 5 : order?.item.sound === "sip" ? 4 : 3;
    frame = drawAvatarFrame(ctx, source, index * 64, 0);
  } else if (waving) {
    frame = drawAvatarFrame(ctx, source, 192, 0, -64 + Math.floor(time / 125) % 2);
  } else {
    const index = walking ? run ? phase : [1, 2, 3, 0][phase] : 0;
    frame = drawAvatarFrame(ctx, source, index * 64, row * 64);
  }
  const k = detailResolution.get(frame.source) ?? 1;
  const fit = avatarFit(frame,k);
  const face = look.body ? FACES[body] : undefined;
  if (look.body) {
    // corpos novos: cabeça de tamanho fixo e centrada no crânio, sem tremer entre quadros
    fit.headX = fit.skullX;
    fit.headWidth = 12.5;
    fit.chestY = fit.top+19;
  }
  if (!premadeSprite(look)) {
    if (face && look.hairLength) paintLayeredHair(ctx, { length: look.hairLength, texture: look.hairTexture ?? 0, bangs: look.bangs ?? 0 },
      HAIR_COLORS[look.hairColor], row, fit, frame, k, face);
    else paintHair(ctx, look, row, fit, frame, k, face);
    if (look.hair === 3 && !look.body) {
      ctx.fillStyle = HAIR_COLORS[look.hairColor];
      const width = Math.round(fit.headWidth * .33);
      ctx.fillRect(Math.round(fit.headX - width / 2), fit.top - 3, width, 5);
    }
    paintTop(ctx, look.top, SHIRTS[look.shirt], facing, fit, { ...frame, resolution: k });
    if (face) paintHeadGear(ctx, { hat: look.hat, glasses: look.glasses, beard: look.beard,
      color: ACC_COLORS[look.accColor], beardColor: HAIR_COLORS[look.hairColor] }, facing, fit, face, frame, k);
    paintAccessories(ctx, look, facing, fit, true, seated, !face);
  }
  if (eating && order) paintFood(ctx, look, order, elapsed, !!gesture || (team && !!variant && feeding));
  if (team && !variant && pose === "wave") {
    const wrist = -39 + Math.floor(time / 140) % 2 * 2;
    ctx.fillStyle = SKINS[look.skin];
    ctx.fillRect(13, wrist + 4, 4, 10);
    ctx.fillRect(14, wrist, 6, 6);
    ctx.fillRect(14, wrist - 2, 1, 3);
    ctx.fillRect(17, wrist - 3, 1, 4);
    ctx.fillRect(19, wrist - 2, 1, 3);
  }
  if (pose === "hug" && !gesture && !(team && variant && side)) {
    ctx.fillStyle = "#282431";
    ctx.fillRect(9, -34, 12, 7);
    if (!side) ctx.fillRect(-20, -34, 12, 7);
    ctx.fillStyle = SKINS[look.skin];
    ctx.fillRect(19, -33, 7, 5);
    if (!side) ctx.fillRect(-24, -33, 6, 5);
  }
  ctx.restore();
}

export function waitForSprites(ids: string[]) {
  return Promise.allSettled(ids.map(id => images.get(id)?.decode()));
}
