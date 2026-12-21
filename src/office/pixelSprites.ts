import { ACC_COLORS, HAIR_COLORS, PANTS, SHIRTS, SKINS } from "./look";
import { avatarModelSprite, premadeSprite } from "./avatarModels";
import { CAFE_DURATION, cafeSprite, type CafeOrder } from "./cafe";
import { avatarFit, type AvatarFrame } from "./avatarFit";
import { paintTop } from "./wardrobeLayers";
import { paintAccessories } from "./pixelAccessories";
import { paintLayeredHair } from "./layeredHair";
import { drawVerticalStep, paintSDR } from "./sdrSprites";
import { drawLayer, FACES, paintHeadGear, uncoverFace, type Face } from "./headLayers";
import type { Dir, Look } from "./types";

const actionSheets: Partial<Record<number, string>> = { 16: "perola-hd", 17: "liandra-hd" };
const files = import.meta.glob("../assets/pixel/*.png", { eager: true, import: "default", query: "?url&no-inline" });
const urls = new Map(Object.entries(files).map(([path, url]) => [path.split("/").pop()!.slice(0, -4), url as string]));
const images = new Map<string, HTMLImageElement>();
for (const [id, url] of urls) {
  if (id.endsWith("-hd") || id.endsWith("-portrait") || id === "wardrobe-room") continue;
  const image = new Image();
  image.src = url;
  images.set(id, image);
}

export const decorationSprite = (id: string) => id === "coffee" ? "mug" : id === "cake" ? "cafe-cake" : id;
export const chairSprite = (style: string | undefined) => style === "executiva" ? "armchair" : style === "bola" ? "beanbag" : "chair";
export const spriteUrl = (id: string) => urls.get(id);

function loadSprite(id:string){
  let image=images.get(id);
  const url=urls.get(id);
  if(!image && url && id.endsWith("-hd")){
    image=new Image();
    images.set(id,image);
    image.src=url;
  }
  return image;
}

export function sprite(id: string) {
  const image = loadSprite(id);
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
    return motion ? drawAvatarFrame(ctx, motion, stride ? 0 : 64, 0, -64 - rise)
      : drawAvatarFrame(ctx, sheet, 0, y, -64 - rise);
  }
  if (seated && row === 1 && motion) {
    // Use the standing profile as the source so a stride does not project through the chair.
    region(ctx, motion, 64, 0, 64, 40, -32, -56, 64, 40);
    ctx.save();
    ctx.translate(0, -16);
    ctx.transform(1, 0, 2, 1, 0, 0);
    region(ctx, motion, 64, 40, 64, 13, -32, 0, 64, 5);
    ctx.restore();
    region(ctx, motion, 64, 53, 64, 11, -22, -11, 64, 11);
    return { source: motion, sx: 64, sy: 0, y: -56 };
  }
  if (seated) {
    // Foreshorten the thighs seen head-on while retaining the full shins and shoes.
    region(ctx, sheet, 0, y, 64, 40, -32, -54, 64, 40);
    region(ctx, sheet, 0, y+40, 64, 14, -32, -14, 64, 4);
    region(ctx, sheet, 0, y+54, 64, 10, -32, -10, 64, 10);
    return {source:sheet, sx:0, sy:y, y:-54};
  }
  const hip = 43;
  const base = -64 - (running && phase % 2 ? 2 : 0);
  region(ctx, sheet, 0, y, 64, hip, -32, base, 64, hip);
  const leg = 64 - hip;
  const lift = running ? 5 : 3;
  const h = leg;
  const left = phase === 1 ? lift : 0;
  const right = phase === 3 ? lift : 0;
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
  const actionSheet = actionSheets[look.model ?? 0];
  if (actionSheet) return [actionSheet];
  if(look.model===15)return ["vitoria-256"];
  if(look.model===13)return ["brenno-256"];
  const body = avatarSprite(look);
  if(look.model===14)return ["lorraine-hd","lorraine-actions-hd","lorraine-run-hd","lorraine-gestures-hd"];
  if(look.model && look.model<=12)return [body+"-hd",body+"-motion-hd"];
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

/** Motion fallback for custom front-only art. Retains the original face and clothing. */
function paintChibi(ctx: CanvasRenderingContext2D, body: string, dir: Dir, moving: boolean, pose: string, time: number,
  x: number, y: number, scale: number, travel?: number, running = false, detailed = false) {
  const fine=sprite(body+"-detail"), image=fine??sprite(body);
  if(!image) return;
  const k=fine?2:1, w=image.width/k, h=image.height/k;
  const walking=moving&&pose==="stand", phase=Math.floor((travel??time/(running?6:9))/10)%4;
  const seated=pose==="sit", bob=walking&&phase%2?-1:0;
  const keep=seated?.78:1;
  const legStart=Math.floor(image.height*.76), legH=image.height-legStart;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(dir==="left"?-scale:scale,scale);
  ctx.imageSmoothingEnabled=false;
  if(detailed) ctx.imageSmoothingEnabled=false;
  if(walking){
    const half=Math.floor(image.width/2), dh=legH/k;
    const left=phase===1?-2:0,right=phase===3?-2:0;
    ctx.drawImage(image,0,legStart,half,legH,-w/2,-dh+left,half/k,dh);
    ctx.drawImage(image,half,legStart,image.width-half,legH,-w/2+half/k,-dh+right,(image.width-half)/k,dh);
    ctx.drawImage(image,0,0,image.width,legStart,-w/2,-h+bob,w,legStart/k);
  } else {
    ctx.drawImage(image,0,0,image.width,image.height*keep,-w/2,-h*keep,w,h*keep);
  }
  if(pose==="wave"||pose==="hug"){
    const skin=body.includes("lorraine")?"#c98a76":"#d5a17e", sleeve=body.includes("lorraine")?"#303443":"#344150";
    const arm=(side:number, wave:boolean)=>{
      ctx.save();ctx.translate(side*w*.23,-h*.40);
      ctx.rotate(side*(wave?(-1.95+Math.sin(time/105)*.28):-1.15));
      ctx.fillStyle="#282431";ctx.fillRect(-3,-2,7,15);
      ctx.fillStyle=sleeve;ctx.fillRect(-2,-1,5,9);
      ctx.fillStyle=skin;ctx.fillRect(-2,8,5,5);ctx.restore();
    };
    arm(1,pose==="wave");if(pose==="hug")arm(-1,false);
  }
  ctx.restore();
}

export function paintCharacter(ctx: CanvasRenderingContext2D, look: Look, name: string, dir: Dir, moving: boolean,
  pose: "stand" | "sit" | "wave" | "hug" | "dance", time: number, x: number, y: number, scale = 1, order?: CafeOrder,
  running = false, travel?: number, detailed = false, gardening?: import("./types").Avatar["gardening"]) {
  if (pose === "dance") {
    const dance = look.model && sprite(`dance-${look.model}-hd`);
    const beat = Math.floor(time / 145) % 8;
    if (dance) {
      const step = [0,1,2,1,0,3,2,3][beat];
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(beat === 6 ? -scale : scale, scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(dance, step*256, 0, 256, 256, -30.4, -60.8, 60.8, 60.8);
      ctx.restore();
      return;
    }
    dir = "down";
    pose = beat % 2 ? "wave" : "stand";
    y -= beat % 2 * 2 * scale;
  }
  if (pose === "sit" && (look.model === 13 || look.model === 15)) {
    const seats = sprite("duo-seats-hd");
    if (seats) {
      const col = dir === "down" ? 0 : dir === "up" ? 1 : 2;
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(dir === "left" ? -scale : scale, scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(seats, col*256, look.model === 13 ? 256 : 0, 256, 256, -30.4, -60.8, 60.8, 60.8);
      ctx.restore();
      return;
    }
  }
  const actionSheet = actionSheets[look.model ?? 0];
  if (actionSheet) {
    const atlas = sprite(actionSheet);
    if (!atlas) return;
    const direction = {down:0, up:1, left:2, right:3}[dir];
    const phase = Math.floor((travel ?? time/8)/11) % 4;
    let frame = direction, mirror = false, lift = 0;
    if (pose === "sit") frame = [8,9,11,10][direction];
    else if (pose === "wave") frame = 7;
    else if (pose === "hug") frame = 12;
    else if (gardening && time >= gardening.started && time-gardening.started < 950)
      frame = {plantar:13, regar:14, colher:15}[gardening.action];
    else if (moving) {
      if (direction >= 2) {
        frame = (running ? [6,5,6,4] : [4,3,5,3])[phase];
        mirror = dir === "left";
      }
      lift = phase % 2 * (running ? 1.5 : .75);
    }
    ctx.save();
    ctx.translate(Math.round(x),Math.round(y));
    ctx.scale(mirror ? -scale : scale,scale);
    ctx.imageSmoothingEnabled = false;
    if (moving && frame < 2 && pose === "stand") {
      drawVerticalStep(ctx, atlas, frame, phase, running);
    } else {
      ctx.drawImage(atlas,frame%4*256,Math.floor(frame/4)*256,256,256,-30.4,-60.8-lift,60.8,60.8);
    }
    if (order && time >= order.started && time-order.started < CAFE_DURATION)
      prop(ctx,cafeSprite(order.item),8,-30,10,10);
    ctx.restore();
    return;
  }
  if(look.model===13){
    const eating=order && time>=order.started && time-order.started<CAFE_DURATION;
    paintSDR(ctx,eating?"down":dir,moving,pose,time,x,y,scale,travel,running,undefined,sprite("brenno-256"));
    if(eating && order){
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
      prop(ctx,cafeSprite(order.item),7,-26+Math.sin((time-order.started)/220)*4,10,10);
      ctx.restore();
    }
    return;
  }
  if(look.model===15) return paintSDR(ctx,dir,moving,pose,time,x,y,scale,travel,running,gardening,sprite("vitoria-256"));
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
  const facing = eating || pose === "wave" ? "down" : pose==="hug"&&!team&&!side ? "right" : dir;
  const row = facing === "up" ? 2 : facing === "down" ? 0 : 1;
  const phase = Math.floor(travel === undefined ? time / (running ? 73 : 112) : travel / (running ? 16 : 13)) % 4;
  const hdPreset = !!look.model && (look.model<=12 || look.model===14);
  const suffix = hdPreset ? "-hd" : "";
  const gesture = !team && (seated || feeding || pose === "hug") ? sprite(body + "-gestures"+suffix) : undefined;
  const waving = !team && pose === "wave" && !eating ? sprite(body + "-actions"+suffix) : undefined;
  const run = !team && walking && running ? sprite(body + "-run"+suffix) : undefined;
  const detail = detailed && body.startsWith("body-") && sprite(body+"-detail") && sprite(body+"-motion-detail");
  const resolution = (hdPreset || detail) ? 4 : 1;
  const sheet = gesture ?? waving ?? run ?? sprite(detail ? body+"-detail" : body+suffix);
  if (!sheet) return;
  const isPreset = !!premadeSprite(look) || (!look.body && identity === body && look.skin === 1 && look.hairColor === (body === "lorraine" ? 1 : 0)
    && look.shirt === (body === "lorraine" ? 4 : 7) && look.pants === 1);
  const source = isPreset ? sheet : recolor(sheet, look.body ? "neutral" : team ? "cropped" : body, look,resolution);
  const motion = team ? sprite(body + (detail ? "-motion-detail" : "-motion"+suffix)) : undefined;
  const variant = motion && (isPreset ? motion : recolor(motion, look.body ? "neutral" : "cropped", look,resolution));
  if (detail || hdPreset) {
    detailResolution.set(source,resolution);
    if (variant) detailResolution.set(variant,resolution);
  }

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  // The Vitória renderer draws a 32-unit frame at 1.9×. Match its 60.8-unit footprint.
  const presetScale = hdPreset ? scale * 60.8 / 64 : scale;
  ctx.scale(facing === "left" ? -presetScale : presetScale, presetScale);
  ctx.imageSmoothingEnabled = false;
  let frame: AvatarFrame;
  if (team) {
    const seatArt = seated && side && body === "team-6" ? sprite("team-6-seat-hd") : undefined;
    if (seatArt) {
      detailResolution.set(seatArt, 4);
      frame = drawAvatarFrame(ctx, seatArt, 0, 0);
    } else if (variant && pose === "hug" && side) {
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
  return Promise.allSettled(ids.map(id => loadSprite(id)?.decode()));
}
