import { paintRide } from "./mobility";
import { AutomaticDoors, drawDoor } from "./automaticDoors";
import { chairModel, solidFurniture } from "./furnitureModels";
import { block, COS, FLOOR_PITCH, projected, SIN, viewDepth } from "./officeProjection";
import { defaultDecor, type DeskDecor } from "./decor";
import { STATUS_COLORS } from "./look";
import { makeRoomFloor, makeRoomLight, makeWallFaces, rectangle } from "./pixelRoom";
import { paintCharacter, prop, sprite } from "./pixelSprites";
import { paintCleanProp } from "./npc";
import { dirt } from "./dirt";
import { power } from "./power";

// pontos de sujeira no chão (em tiles) e de onde saem as moscas
const DIRT_SPOTS = {
  banheiro: [[62.6,9.2],[63.7,8.7],[62.3,8.3],[63.2,10.1],[64,9.4]] as const,
  copa: [[37,19.6],[36,24.4],[40.6,19],[38.6,24.8],[41,22.3],[35.6,20.6],[39.5,20.2]] as const,
};
const FLY_SPOTS = { banheiro: [[62.5,10.4],[64.5,7.5]] as const, copa: [[42.5,20.5],[39.5,22.5],[36,19.8]] as const };
import { paintDesk } from "./deskSprite";
import { gardenSprites, paintWateredSoil, paintGarden } from "./garden";
import { xmasActive, xmasSnow, xmasDrawables } from "./christmas";
import type { Avatar, Point, RoomLights } from "./types";
import { paintFrameArt } from "./onboardingArt";
import { layoutVersion, BOARDS, FRAMES, DESKS, FURNITURE, HUG_DURATION, MURALS, SCREENS, SEATS, SPACES, TILE, WORLD_H, WORLD_W, ZONES, zoneOfTile,
  type DeskInfo, type Furn, type Seat } from "./world";

export type AvatarState = Pick<Avatar, "id" | "x" | "y" | "dir" | "sitting" | "moving" | "look" | "name" |
  "mood" | "status" | "muted" | "speaking" | "link" | "bubble" | "danceUntil" | "waveUntil" | "gardening" | "order" | "running" | "ride" | "travel" | "hugUntil" | "hugWith"> & { isMe: boolean; prop?: "mop" | "broom" | "vacuum"; working?: boolean };
type ScenePick =
  | { kind: "avatar"; id: string }
  | { kind: "screen"; id: string }
  | { kind: "board"; id: string }
  | { kind: "mural"; id: string }
  | { kind: "seat"; seat: Seat }
  | ({ kind: "floor" } & Point);
type Bounds = { x: number; y: number; w: number; h: number };
type SceneScreen = Bounds & { id: string; kind: "screen" | "board" | "mural" | "frame"; texture: HTMLCanvasElement };
const inside = (p: Point, b: Bounds) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
const depth = (f: Furn) => (f.y + f.h) * TILE;
const hexA = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
const sliced = (f: Furn) => f.kind === "meetingTable" || f.kind === "cafeTable" || f.kind === "onbTable";
type Plane = "front" | "east" | "south";
const CHAIR_HEIGHT = 35;
const SOFA_HEIGHT = 48;
let furniture = FURNITURE.filter(f => f.kind !== "rug").sort((a, b) => depth(a) - depth(b));
let furnitureSize=FURNITURE.length, furnitureVer=layoutVersion.n;
function refreshFurniture(){if(furnitureSize!==FURNITURE.length||furnitureVer!==layoutVersion.n){furnitureSize=FURNITURE.length;furnitureVer=layoutVersion.n;furniture=FURNITURE.filter(f=>f.kind!=="rug").sort((a,b)=>depth(a)-depth(b));}}
const rugs = [...FURNITURE.filter(f => f.kind === "rug"),
  { x: 45.5, y: 15.35, w: 5, h: 3.65, color: "#536783" },
  { x: 45, y: 21, w: 6, h: 4, color: "#85729b" }];
function makeScreen(id: string, kind: SceneScreen["kind"], x: number, w: number, bottom: number, h: number): SceneScreen {
  const texture = document.createElement("canvas");
  texture.width = 384;
  texture.height = Math.round(texture.width * h / w);
  return { id, kind, x, w, y: bottom - h, h, texture };
}

export class OfficeScene {
  private ctx: CanvasRenderingContext2D;
  private floor = makeRoomFloor();
  private walls = makeWallFaces(ZONES, [...SCREENS, ...BOARDS, ...FRAMES]);
  private light = makeRoomLight(this.walls);
  private decors = new Map(DESKS.map(d => [d.id, defaultDecor(d)]));
  private screens = [
    ...SCREENS.map(s => makeScreen(s.id, "screen", s.x * TILE, s.w * TILE, (s.wallRow + 1) * TILE + 1, s.id === "lazer" ? 64 : s.w > 4 ? 43 : 32)),
    ...BOARDS.map(b => makeScreen("board:" + b.id, "board", b.x * TILE, b.w * TILE, (b.wallRow + 1) * TILE + 1, 42)),
    ...MURALS.map(m => makeScreen("mural:" + m.id, "mural", m.x * TILE, m.w * TILE, m.z * TILE, 59)),
    ...FRAMES.map(fr => { const s = makeScreen("frame:" + fr.id, "frame", fr.x * TILE, fr.w * TILE, (fr.wallRow + 1) * TILE + 1, fr.wallRow === 0 ? 30 : 30); paintFrameArt(s.texture, fr.art); return s; }),
  ];
  private lights: RoomLights = { mode: "on", color: "#a855f7", updatedAt: 0 };
  setLights(l: RoomLights) { this.lights = l; }
  private avatars: AvatarState[] = [];
  private seatTransitions = new Map<string,{seat: Seat; started: number}>();
  private tableImages = new Map<Furn,HTMLCanvasElement>();
  private xmas = xmasActive();
  private labels: { element: HTMLDivElement; point: Point; space: boolean }[] = [];
  private avatarLabels = new Map<string, HTMLDivElement>();
  private center: Point = { x: WORLD_W / 2, y: WORLD_H / 2 };
  private width = 1;
  private height = 1;
  private scale = 1;
  private floorScale = FLOOR_PITCH;
  private doors=new AutomaticDoors();
  private topDown=false;
  setTopDown(on:boolean){if(on!==this.topDown){this.topDown=on;this.first=true;}}
  private density = 1;
  private overview = false;
  private outdoorFraming = 1;
  private first = true;

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLDivElement, private canEnter:(zone:typeof ZONES[number])=>boolean=()=>true) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    for (const zone of [...ZONES, ...SPACES]) {
      const space = zone.id.startsWith("m-");
      const element = document.createElement("div");
      element.className = space ? "space-label" : "zone-label";
      element.textContent = zone.name;
      this.overlay.append(element);
      this.labels.push({ element, space, point: { x: (zone.x0 + zone.x1 + 1) * TILE / 2,
        y: (space ? (zone as { labelY?: number }).labelY ?? zone.y1 + 1.45 : zone.id === "daily" ? 2.12 : zone.y0 + .8) * TILE } });
    }
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, bounds.width);
    this.height = Math.max(1, bounds.height);
    this.density = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.density);
    this.canvas.height = Math.round(this.height * this.density);
  }

  setCamera(target: Point, zoom: number, overview: boolean, snap: boolean) {
    // A câmera acompanha os pés do avatar no plano do escritório.
    this.floorScale = this.topDown?1:FLOOR_PITCH;
    const fit = this.topDown ? Math.min(this.width/(WORLD_W+40),this.height/(WORLD_H+40)) : Math.min(this.width / (WORLD_W*COS + WORLD_H*SIN + 40), this.height / ((WORLD_W*SIN + WORLD_H*COS)*FLOOR_PITCH + 145));
    const roomScale = Math.min(this.width / 530, this.height / 475, 1.65);
    const zone = zoneOfTile(Math.floor(target.x / TILE), Math.floor(target.y / TILE)).id;
    const framing = ["jardim","jardim-sul","pomar","trilha"].includes(zone) ? .80 : 1;
    this.outdoorFraming += (framing-this.outdoorFraming) * (this.first || snap ? 1 : .10);
    this.scale = overview ? fit : Math.max(fit, roomScale * zoom * this.outdoorFraming);
    const desired = overview ? { x: WORLD_W / 2, y: WORLD_H / 2 } : target;
    const ease = this.first || snap || overview || this.overview ? 1 : 0.17;
    this.center.x += (desired.x - this.center.x) * ease;
    this.center.y += (desired.y - this.center.y) * ease;
    this.first = false;
    this.overview = overview;
  }
  dragScale() { return { x: 1 / this.scale, y: 1 / (this.scale * this.floorScale) }; }
  floorDelta(dx: number, dy: number) {
    const k = this.dragScale();
    return this.topDown?{x:dx*k.x,y:dy*k.y}:{ x: COS * dx*k.x + SIN * dy*k.y, y: -SIN * dx*k.x + COS * dy*k.y };
  }
  lookingAt() { return { ...this.center }; }
  setDeskKit(desk: DeskInfo, decor: DeskDecor) { this.decors.set(desk.id, decor); }

  drawScreen(id: string, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
    const texture = this.screens.find(s => s.id === id)?.texture;
    if (texture) draw(texture.getContext("2d")!, texture.width, texture.height);
  }

  private project(p: Point, elevation = 0) {
    const dx = p.x-this.center.x, dy = p.y-this.center.y;
    if(this.topDown)return {x:this.width/2+dx*this.scale,y:this.height/2+dy*this.scale-elevation*this.scale};
    return { x: this.width/2 + (COS*dx-SIN*dy)*this.scale,
      y: this.height/2 + (FLOOR_PITCH*viewDepth(dx,dy)-elevation)*this.scale };
  }

  private hits(cursor: Point, x: number, bottom: number, width: number, height: number, plane: Plane) {
    const center = this.project({x, y:bottom});
    const horizontal = plane === "east" ? COS : 1;
    const offset = (cursor.x-center.x)/(this.scale*horizontal);
    const rise = (center.y-cursor.y)/this.scale + (plane === "east" ? SIN*FLOOR_PITCH*offset : 0);
    return Math.abs(offset) <= width/2 && rise >= 0 && rise <= height;
  }

  /** Qual item (lista de peças + altura do desenho) está sob o toque? O mais à frente ganha. */
  pickItems(sx: number, sy: number, items: { key: string; parts: Furn[]; h: number }[]): string | null {
    let best: string | null = null, bestDepth = -1;
    for (const it of items) for (const f of it.parts) {
      if (this.hits({ x: sx, y: sy }, (f.x + f.w / 2) * TILE, depth(f), f.w * TILE, it.h, "east") && depth(f) > bestDepth) { best = it.key; bestDepth = depth(f); }
    }
    return best;
  }

  pick(sx: number, sy: number): ScenePick | null {
    refreshFurniture();
    for (const a of [...this.avatars].reverse()) {
      const label = this.avatarLabels.get(a.id)?.getBoundingClientRect();
      const bounds = this.canvas.getBoundingClientRect();
      if (label && inside({ x: sx + bounds.left, y: sy + bounds.top }, { x: label.left, y: label.top, w: label.width, h: label.height })) return { kind: "avatar", id: a.id };
    }
    const cursor = { x: sx, y: sy };
    const delta = this.floorDelta(sx - this.width / 2, sy - this.height / 2);
    const p = { x: this.center.x + delta.x, y: this.center.y + delta.y };
    if(this.topDown){
      const person=[...this.avatars].reverse().find(a=>Math.hypot(a.x-p.x,a.y-p.y)<18);if(person)return {kind:"avatar",id:person.id};
      const seat=SEATS.find(s=>Math.hypot(s.cx-p.x,s.cy-p.y)<15);if(seat)return {kind:"seat",seat};
      const screen=this.screens.find(s=>s.kind!=="frame"&&Math.abs(s.x+s.w/2-p.x)<s.w/2&&Math.abs(s.y+s.h-p.y)<12);if(screen&&screen.kind!=="frame")return {kind:screen.kind,id:screen.id.split(":").pop()!};
      return inside(p,{x:0,y:0,w:WORLD_W,h:WORLD_H})?{kind:"floor",...p}:null;
    }
    for (const a of [...this.avatars].reverse()) {
      if (this.hits(cursor, a.x, a.y + 2, 34, a.sitting ? 44 : 52,"front"))
        return { kind: "avatar", id: a.id };
    }
    for (const s of this.screens) {
      if (s.kind === "frame") continue;
      if (this.hits({x:sx,y:sy+(s.kind==="mural" ? 0 : 13*this.scale)},s.x+s.w/2,s.y+s.h,s.w,s.h,"east")) return { kind: s.kind, id: s.id.split(":").pop()! };
    }
    for (const f of [...furniture].reverse()) {
      const chair = f.kind === "chair";
      const sofa = f.kind === "sofa" || f.kind === "beanbag" || f.kind === "toilet";
      const counter = f.kind === "counter";
      const pong = f.kind === "pingpong" || f.kind === "pool" || f.kind === "gameTable";
      if (!chair && !sofa && !counter && !pong) continue;
      const w = chair ? 30 : f.w * TILE;
      const x = (f.x + f.w / 2) * TILE;
      const h = chair ? CHAIR_HEIGHT : sofa ? SOFA_HEIGHT : counter ? 57 : 72;
      if (counter || pong || sofa) {
        const surfaceHeight=sofa ? 14 : 30;
        const surface=this.floorDelta(sx-this.width/2,sy-this.height/2+surfaceHeight*this.scale);
        const wx=this.center.x+surface.x, wy=this.center.y+surface.y;
        if (wx>=f.x*TILE && wx<(f.x+f.w)*TILE && wy>=f.y*TILE && wy<depth(f))
        {
          if (sofa) {
            const seat=SEATS.filter(s=>s.furniture===f).sort((a,b)=>Math.abs(a.cx-wx)-Math.abs(b.cx-wx))[0];
            if(seat) return {kind:"seat",seat};
          }
          return {kind:"floor",x:wx,y:wy};
        }
      }
      if ((chair && Math.hypot(p.x-x,p.y-(depth(f)-f.h*TILE/2))<=10) || this.hits(cursor,x,depth(f)-(chair ? f.h*TILE/2 : 0),w,h,chair ? "front":"east")) {
        if (chair || sofa) {
          const seat = SEATS.filter(s => s.furniture === f).reduce<Seat | null>((best, s) =>
            !best || Math.abs(s.cx - p.x) < Math.abs(best.cx - p.x) ? s : best, null);
          if (seat) return { kind: "seat", seat };
        }
        return { kind: "floor", x, y: (f.y + f.h / 2) * TILE };
      }
    }
    return inside(p, { x: 0, y: 0, w: WORLD_W, h: WORLD_H }) ? { kind: "floor", ...p } : null;
  }

  private paintCounter(f: Furn) {
    const ctx=this.ctx, scale=this.scale*this.density;
    const x=f.x*TILE, y=f.y*TILE, w=f.w*TILE, d=f.h*TILE, h=30;
    const plane = (wx:number,wy:number,z:number,ax:number,ay:number,bx:number,by:number) => {
      const p=this.project({x:wx,y:wy},z);
      ctx.setTransform(scale*ax,scale*ay,scale*bx,scale*by,p.x*this.density,p.y*this.density);
    };
    const cabinets = (length:number, dark:boolean) => {
      rectangle(ctx,dark ? "#805738" : "#ad7851",0,0,length,h);
      for(let offset=0;offset<length;offset+=16) {
        rectangle(ctx,"#684a35",offset+1,3,14,17);
        rectangle(ctx,dark ? "#926448" : "#bc8960",offset+2,4,12,15);
        rectangle(ctx,"#e3bb86",offset+4,6,7,1);
        rectangle(ctx,"#59493e",offset+5,7,6,1);
      }
      rectangle(ctx,"#594836",0,h-3,length,3);
      rectangle(ctx,"#e0c9ae",0,0,length,2);
    };
    ctx.save();
    plane(x,y+d,h,COS,SIN*FLOOR_PITCH,0,1); cabinets(w,false);
    plane(x+w,y,h,-SIN,COS*FLOOR_PITCH,0,1); cabinets(d,true);
    plane(x,y,h,COS,SIN*FLOOR_PITCH,-SIN,COS*FLOOR_PITCH);
    rectangle(ctx,"#e8d8c2",0,0,w,d);
    rectangle(ctx,"#f5e7ce",0,0,w,2);
    for(let i=5;i<w*d/15;i+=5) rectangle(ctx,"#b9aa963e",(i*13)%w,(i*17)%d,2,1);
    if(w>d) {
      rectangle(ctx,"#aa9680",55,6,28,18);
      rectangle(ctx,"#d3dad5",56,6,26,16);
      rectangle(ctx,"#687b78",58,8,22,12);
      rectangle(ctx,"#8eaaa6",60,11,19,9);
      rectangle(ctx,"#536463",67,15,3,2);
      plane(x+68,y+6,h,1,0,0,1);
      rectangle(ctx,"#596866",-1,-8,3,9);
      rectangle(ctx,"#c6d3c9",0,-9,7,2);
      rectangle(ctx,"#a8b8b0",5,-8,2,4);
      plane(x+20,y+18,h,1,0,0,1); prop(ctx,"espresso",0,0,29,30);
    } else {
      plane(x+15,y+d-15,h,1,0,0,1); prop(ctx,"cafe-cheesebread",0,0,19,12);
      plane(x+16,y+14,h,1,0,0,1); prop(ctx,"cafe-latte",0,0,10,12);
    }
    ctx.restore();
  }

  private paintShelf(f: Furn) {
    const ctx=this.ctx, side=f.facing==="right", art=sprite("shelf");
    const length=(side ? f.h : f.w)*TILE-6;
    const width=side ? 12 : length, span=side ? length : 12;
    const left=-f.w*TILE/2+3, back=-f.h*TILE+3, h=39;
    block(ctx,left,back,width,span,0,h,"#ac8868","#684b39","#795740");
    if (!art) return;
    const [x,y]=projected(side ? left+width : left,side ? back : back+span,h);
    ctx.save();
    ctx.translate(x,y);
    ctx.transform(side ? -SIN : COS,(side ? COS : SIN)*FLOOR_PITCH,0,1,0,0);
    ctx.drawImage(art,0,1,length,h-1);
    ctx.restore();
  }

  private paintFurniture(f: Furn, backOnly = false) {
    const ctx = this.ctx;
    const x = (f.x + f.w / 2) * TILE;
    const w = f.w * TILE;
    const y = depth(f) - 3;
    const executive = zoneOfTile(Math.floor(f.x), Math.floor(f.y)).id === "chefes";
    const deskId=f.id||f.deskId, desk=deskId?DESKS.find(d=>d.id===deskId):undefined;
    const decor=deskId?(this.decors.get(deskId)??(desk?defaultDecor(desk):undefined)):undefined;
    if (f.kind === "shelf") {
      ctx.save();
      ctx.translate(x,depth(f));
      this.paintShelf(f);
      ctx.restore();
      return;
    }
    if (f.kind === "counter") { this.paintCounter(f); return; }
    if (f.kind === "poster") return; // o mural interativo usa uma textura dinâmica
    if (f.kind === "desk" && decor) {
      paintDesk(ctx, decor, x, depth(f), executive);
      const plate = decor.plate ?? decor.ownerName;
      if (plate) {
        const [px,py]=projected(15,-1,19);
        ctx.save();
        ctx.translate(x+px,depth(f)+py);
        ctx.transform(COS,SIN*FLOOR_PITCH,0,1,0,0);
        rectangle(ctx,"#55473e",-10,-2,20,5);
        ctx.font="4px sans-serif";
        ctx.textAlign="center";
        ctx.fillStyle="#fff3df";
        ctx.fillText(plate,0,2,18);
        ctx.restore();
      }
      return;
    }
    if (f.kind==="chair") {
      ctx.save();
      ctx.translate(x,depth(f));
      ctx.translate(...projected(0,-f.h*TILE/2,0));
      const style=f.seatStyle==="conference" ? "conference" : f.seatStyle==="cafe" ? "cafe" : decor?.chair ?? "padrao";
      const color=style==="cafe" ? "#a68359" : style==="conference" || executive || style==="executiva" ? "#476253"
        : style==="gamer" || style==="bola" ? decor?.color ?? "#577488" : "#535c6c";
      chairModel(ctx,f.facing ?? "up",style,color,backOnly);
      ctx.restore();
      return;
    }
    if (["plant","bigPlant","beanbag","lamp"].includes(f.kind)) {
      const key=f.kind==="bigPlant" ? "plant" : f.kind;
      prop(ctx,key,x,y,f.kind==="bigPlant" ? 40 : w-1,f.kind==="plant" ? 37 : 55);
      return;
    }
    ctx.save();
    ctx.translate(x,depth(f));
    ctx.translate(...projected(0,-f.h*TILE/2,0));
    solidFurniture(ctx,f,w,f.h*TILE,executive,backOnly);
    ctx.restore();

  }

  // Each vertical strip has its own ground depth. A long table can pass
  // behind the near chairs and in front of the far chairs in the same frame.
  private tableSlices(f: Furn) {
    const w = f.w*TILE, d = f.h*TILE;
    const cx = (f.x+f.w/2)*TILE, cy = (f.y+f.h/2)*TILE;
    const halfWidth = Math.ceil((COS*w+SIN*d)/2)+2;
    const halfDepth = Math.ceil(FLOOR_PITCH*(SIN*w+COS*d)/2)+2;
    const top = halfDepth + 40;
    let art = this.tableImages.get(f);
    if (!art) {
      art = document.createElement("canvas");
      art.width = 4*halfWidth;
      art.height = 2*(top+halfDepth);
      const brush = art.getContext("2d")!;
      brush.imageSmoothingEnabled = false;
      brush.setTransform(2,0,0,2,2*halfWidth,2*top);
      solidFurniture(brush,f,w,d,zoneOfTile(Math.floor(f.x),Math.floor(f.y)).id === "chefes");
      if (f.kind !== "meetingTable" || sprite(zoneOfTile(Math.floor(f.x),Math.floor(f.y)).id === "chefes" ? "executive-conference-table" : "conference-table")) this.tableImages.set(f,art);
    }
    const image = art;
    const slices = [];
    for (let u = -halfWidth; u < halfWidth; u += 12) {
      const width = Math.min(12,halfWidth-u);
      const localX = Math.max(-w/2,Math.min(w/2,(u+width/2)/COS));
      slices.push({ x:cx, anchor:cy, plane:"front", order:viewDepth(cx+localX,cy),
        paint:()=>this.ctx.drawImage(image,2*(halfWidth+u),0,width*2,image.height,
          cx+u,cy-top,width,image.height/2) });
    }
    return slices;
  }

  /** Onde a área da tela de uma TV está na tela do celular/PC (para colocar o vídeo do YouTube por cima, no mesmo ângulo da parede). */
  tvPlacement(id: string) {
    if (this.topDown) return null;
    const s = this.screens.find((k) => k.id === id);
    if (!s) return null;
    const ax = COS, ay = SIN * FLOOR_PITCH, sc = this.scale;
    const base = this.project({ x: s.x, y: s.y + s.h });
    const w = s.w - 6, h = s.h - 6;
    return { x: base.x + sc * ax * 3, y: base.y + sc * (ay * 3 + (s.y + 3 - 13 - (s.y + s.h))), ax: sc * ax, ay: sc * ay, sc, w, h };
  }

  /** Luzes da Sala de Música: escurece o chão da sala e joga poças de cor nele (sem cobrir paredes nem móveis). */
  private paintMusicLights(time: number) {
    const L = this.lights;
    if (L.mode === "on") return;
    const z = ZONES.find(k => k.id === "musica");
    if (!z) return;
    const { ctx } = this;
    const x0 = z.x0 * TILE, y0 = z.y0 * TILE, w = (z.x1 - z.x0 + 1) * TILE, h = (z.y1 - z.y0 + 1) * TILE;
    ctx.save();
    ctx.fillStyle = L.mode === "off" ? "rgba(8,10,34,.5)" : "rgba(8,10,34,.38)";
    ctx.fillRect(x0, y0, w, h);
    if (L.mode !== "off") {
      ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const beat = Math.floor(time / 380);
      const spots: [number, number][] = [[.2, .25], [.8, .25], [.5, .5], [.2, .75], [.8, .75], [.5, .92]];
      spots.forEach(([fx, fy], i) => {
        const party = L.mode === "party";
        const blink = party ? ((beat + i) % 2 ? 1.3 : 0.25) : 1;
        const cx = x0 + w * fx, cy = y0 + h * fy, r = party ? 70 : 85;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        if (party) {
          const col = `hsla(${((beat + i) * 60) % 360},100%,58%,`;
          g.addColorStop(0, col + (0.5 * blink).toFixed(2) + ")"); g.addColorStop(1, col + "0)");
        } else { g.addColorStop(0, hexA(L.color, .45)); g.addColorStop(1, hexA(L.color, 0)); }
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      });
    }
    ctx.restore();
  }

  private paintScreen(s: SceneScreen) {
    const { ctx } = this;
    if (s.kind !== "mural") ctx.translate(0,-13);
    if (s.kind === "frame") {
      if (s.y + s.h < 40) ctx.translate(0, -16); // quadros da parede de cima ficam mais altos, acima de piano e prateleiras
      rectangle(ctx, "#00000030", s.x - 1, s.y - 1, s.w + 5, s.h + 5);
      rectangle(ctx, "#3a2e26", s.x - 3, s.y - 3, s.w + 6, s.h + 6);
      rectangle(ctx, "#8d6e55", s.x - 3, s.y - 3, s.w + 6, 1);
      ctx.drawImage(s.texture, s.x, s.y, s.w, s.h);
      return;
    }
    const frame = s.kind === "board" ? "whiteboard" : s.kind === "mural" ? "mural" : "tv";
    const image = sprite(frame);
    if (image) ctx.drawImage(image, s.x - 3, s.y - 3, s.w + 6, s.h + (s.kind === "mural" ? 12 : 6));
    const ink = s.kind === "mural" ? "#6a4736" : s.kind === "board" ? "#52606e" : "#141f2d";
    rectangle(ctx, ink, s.x, s.y, s.w, s.h);
    ctx.drawImage(s.texture, s.x + 3, s.y + 3, s.w - 6, s.h - 6);
    if (power.out && s.kind === "screen") rectangle(ctx, "#05060b", s.x, s.y, s.w, s.h); // TV apagada
  }

  render(avatars: AvatarState[], time: number, selectedBed?:Point) {
    refreshFurniture();
    this.avatars = avatars.sort((a, b) => a.y - b.y);
    if(this.topDown){this.renderTop(time);return;}
    const ctx = this.ctx;
    const origin = this.project({ x: 0, y: 0 });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    rectangle(ctx, "#262d3d", 0, 0, this.canvas.width, this.canvas.height);
    const zoom = this.scale * this.density;
    const ox = Math.round(origin.x * this.density);
    const oy = Math.round(origin.y * this.density);
    ctx.setTransform(zoom*COS, zoom*SIN*FLOOR_PITCH, -zoom*SIN, zoom*COS*FLOOR_PITCH, ox, oy);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.floor, 0, 0);
    paintWateredSoil(ctx);
    if(selectedBed){
      ctx.strokeStyle="#ffe4a1";ctx.lineWidth=1.8;
      ctx.strokeRect(selectedBed.x-TILE/2+2,selectedBed.y-TILE/2+2,TILE-4,TILE-4);
    }
    for (const zone of ["banheiro","copa"] as const) if (dirt[zone]) DIRT_SPOTS[zone].forEach(([sx,sy],i)=>{
      const x=sx*TILE, y=sy*TILE;
      ctx.fillStyle=i%2?"#6b4a2499":"#4a3a2a88";
      ctx.beginPath(); ctx.ellipse(x,y,7+(i%3)*2,3.5+(i%2),0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle="#3a2c1e88"; ctx.fillRect(x-2+(i%3),y-1,2,1); ctx.fillRect(x+3,y+1+(i%2),1,1);
    });
    // Exterior sprites are depth-sorted with the furniture and avatars.
    for (const r of rugs) {
      const x = r.x * TILE, y = r.y * TILE, w = r.w * TILE, h = r.h * TILE;
      if (r.color === "disco") {
        // pista de dança: ladrilhos coloridos (piscam quando as luzes estão em "várias cores")
        const pal = ["#e0463b", "#f4b82e", "#2f9c5a", "#3d6fe0", "#a855f7", "#ec4899"];
        const party = this.lights.mode === "party", off = this.lights.mode === "off";
        const step = Math.floor(time / 450);
        rectangle(ctx, "#12121c", x - 2, y - 2, w + 4, h + 4);
        for (let i = 0; i < r.w; i++) for (let j = 0; j < r.h; j++) {
          const c = pal[(i + j + (party ? step : 0)) % pal.length];
          rectangle(ctx, off ? "#4a4a68" : c, x + i * TILE + 1, y + j * TILE + 1, TILE - 2, TILE - 2);
          if (!off) rectangle(ctx, party ? "#ffffff55" : "#ffffff30", x + i * TILE + 3, y + j * TILE + 3, TILE - 10, 3);
        }
        continue;
      }
      rectangle(ctx, "#222c405f", x + 2, y + 3, w, h);
      rectangle(ctx, r.color ?? "#776691", x, y, w, h);
      rectangle(ctx, "#24314355", x + 3, y + 3, w - 6, h - 6);
      const trimmed = r.color === "#365766" || r.color === "#425e5c";
      const line = trimmed ? "#e8bc795c" : "#fff2dc13";
      if (trimmed) {
        const inset = 7;
        rectangle(ctx, line, x + inset, y + inset, w - inset * 2, 1);
        rectangle(ctx, line, x + inset, y + h - inset, w - inset * 2, 1);
        rectangle(ctx, line, x + inset, y + inset, 1, h - inset * 2);
        rectangle(ctx, line, x + w - inset, y + inset, 1, h - inset * 2);
      }
      for (let row = 10; row < h - 10; row += 6)
        rectangle(ctx, "#fff2dc0e", x + 10, y + row, w - 20, 1);
    }
    ctx.drawImage(this.light, 0, 0);
    this.paintMusicLights(time);
    if (this.xmas) xmasSnow(ctx);
    const shadow = (x: number, y: number, rx: number, ry: number, tall = false) => {
      ctx.fillStyle = "#15233227";
      ctx.beginPath();
      ctx.ellipse(x + (tall ? 2 : 1), y + 1, rx + 2, ry + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111c2b40";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    const occupied = new Map<Furn, AvatarState>();
    const seated = new Map<string, Seat>();
    for (const avatar of this.avatars) {
      if (!avatar.sitting) continue;
      const seat = SEATS.find(s => Math.hypot(avatar.x - s.x, avatar.y - s.y) < 8)
        ?? SEATS.reduce<Seat | undefined>((best, s) => Math.hypot(avatar.x - s.x, avatar.y - s.y) < 44
          && (!best || Math.hypot(avatar.x - s.x, avatar.y - s.y) < Math.hypot(avatar.x - best.x, avatar.y - best.y)) ? s : best, undefined);
      if (!seat) continue;
      seated.set(avatar.id, seat);
      if (this.seatTransitions.get(avatar.id)?.seat !== seat) {
        this.seatTransitions.set(avatar.id,{seat, started:time});
      }
      if (seat.facing === "up") {
        const previous = occupied.get(seat.furniture);
        if (!previous || viewDepth(avatar.x, avatar.y) > viewDepth(previous.x, previous.y)) {
          occupied.set(seat.furniture, avatar);
        }
      }
    }
    for (const id of this.seatTransitions.keys()) if (!seated.has(id)) this.seatTransitions.delete(id);
    const svw = this.canvas.width / this.density, svh = this.canvas.height / this.density;
    for (const f of furniture) {
      const sp = this.project({ x: (f.x + f.w / 2) * TILE, y: (f.y + f.h / 2) * TILE });
      const sr = (f.w + f.h) * TILE * this.scale + 120;
      if (sp.x < -sr || sp.x > svw + sr || sp.y < -sr || sp.y > svh + sr) continue; // fora da tela: sem sombra
      const small = ["chair", "plant", "bigPlant", "lamp", "cone"].includes(f.kind);
      if (f.kind==="shelf") {
        const side=f.facing==="right";
        shadow(f.x*TILE+(side ? 10 : f.w*TILE/2), f.y*TILE+(side ? f.h*TILE/2 : 11),
          side ? 6 : f.w*TILE*.43, side ? f.h*TILE*.45 : 6);
        continue;
      }
      if (["desk","sofa","meetingTable","cafeTable","onbTable","coffeeTable","gameTable","pool","pingpong","fridge","server","cabinet","arcade","speaker"].includes(f.kind)) {
        const x=f.x*TILE+3, y=f.y*TILE+3, width=f.w*TILE-6, span=f.h*TILE-6;
        ctx.fillStyle="#27304225";
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x+width,y);
        ctx.lineTo(x+width+7,y+span+4);
        ctx.lineTo(x+5,y+span+4);
        ctx.lineTo(x,y+span);
        ctx.closePath(); ctx.fill();
        continue;
      }
      if (f.kind !== "poster" && f.kind !== "tape" && f.kind !== "trophy") shadow((f.x + f.w / 2) * TILE, depth(f) - (f.kind==="chair" ? f.h*TILE/2 : 8),
        small ? 10 : f.w * TILE * .38, small ? 5 : 9, f.solid);
    }
    const positions = new Map(this.avatars.map(a => {
      const seat = seated.get(a.id);
      if (seat) return [a.id, {x:seat.cx, y:seat.cy}] as const;
      const partner = this.avatars.find(o => o.id === a.hugWith);
      const left = (a.hugUntil ?? 0) - time;
      if (!partner || left <= 0) return [a.id, { x: a.x, y: a.y }] as const;
      const dx = partner.x - a.x, dy = partner.y - a.y;
      const distance = Math.hypot(dx, dy);
      const blend = Math.max(0, Math.min(1, left / 220, (HUG_DURATION - left) / 220));
      const fraction = distance > 18 ? Math.min(.32, (distance - 18) / (2 * distance)) * blend : 0;
      return [a.id, { x: a.x + dx * fraction, y: a.y + dy * fraction }] as const;
    }));
    for (const a of this.avatars) if (!a.sitting) {
      const p = positions.get(a.id)!;
      shadow(p.x, p.y, 11, 5);
    }
    // A divisória e o que estiver montado nela se tornam translúcidos no
    // trecho entre a câmera e o jogador. A distância é medida no plano da face.
    const player = this.avatars.find(a => a.isMe);
    const wallOpacity = (x: number, y: number, length: number, height: number, side = false) => {
      if (!player || this.overview) return 1;
      const [px] = projected(player.x-x, player.y-y);
      const offset = Math.max(0, Math.min(length, px / (side ? -SIN : COS)));
      const dx = x + (side ? 0 : offset) - player.x;
      const dy = y + (side ? offset : 0) - player.y;
      const [horizontal, vertical] = projected(dx,dy);
      if (vertical < 0 || vertical > height + 2) return 1;
      return .18 + .82 * Math.min(1, Math.max(0, (Math.abs(horizontal)-12)/16));
    };
    const flies = (["banheiro","copa"] as const).flatMap(zone => !dirt[zone] ? [] : FLY_SPOTS[zone].map(([fx,fy],k)=>({
      x:fx*TILE, anchor:fy*TILE, order:viewDepth(fx*TILE,fy*TILE)+6, plane:"front" as const,
      paint:()=>{
        ctx.fillStyle="#15151a";
        for(let i=0;i<4;i++){
          const a=time/(160+i*45)+i*1.9+k, r=7+i*3;
          ctx.fillRect(fx*TILE+Math.cos(a)*r, fy*TILE-16+Math.sin(a*1.3)*r*.5, 1.6, 1.6);
        }
      },
    })));
    const drawables = [
      ...flies,
      ...this.doors.update(time,this.avatars,this.canEnter).map(d=>({
        x:d.x,anchor:d.y,plane:d.side?"south":"east",order:viewDepth(d.x,d.y)+.1,
        paint:()=>drawDoor(ctx,d.x,d.y,d.width,d.open),
      })),
      ...gardenSprites(time).map(s=>({x:s.x,anchor:s.y,order:viewDepth(s.x,s.y),plane:"front",paint:()=>{
        ctx.save();
        if(s.canopy && player){
          const [dx,dy]=projected(s.x-player.x,s.y-player.y);
          if(dy>0 && dy<198 && Math.abs(dx)<90)ctx.globalAlpha=.32+.68*Math.min(1,Math.max(0,(Math.abs(dx)-52)/38,(dy-155)/43));
        }
        s.paint(ctx);ctx.restore();
      }})),
      ...this.walls.map(({ x, bottom, art, side, elevation, glass }) => ({
        x, anchor:bottom, order:viewDepth(x,bottom), plane:"front",
        paint: () => {
          ctx.save();
          ctx.globalAlpha = wallOpacity(x,bottom,TILE,art.height+elevation,side);
          ctx.translate(x,bottom-elevation);
          if (!glass) block(ctx,side ? -6 : 0,side ? 0 : -6,side ? 6 : TILE,side ? TILE : 6,
            0,art.height,"#ab704e","#794537","#60382f");
          ctx.transform(side ? -SIN : COS,(side ? COS : SIN)*FLOOR_PITCH,0,1,0,0);
          ctx.drawImage(art,0,-art.height);
          ctx.restore();
        },
      })),
      ...furniture.filter(f=>sliced(f)).flatMap(f=>this.tableSlices(f)),
      ...furniture.filter(f=>!sliced(f)).map(f => {
        const x=(f.x+f.w/2)*TILE, y=depth(f);
        return { x, anchor:y, plane:"front",
          order:f.kind==="chair" || f.kind==="sofa" ? viewDepth(x,y-f.h*TILE/2)-1 : viewDepth(x,y-f.h*TILE/2),
          paint:()=>this.paintFurniture(f) };
      }),
      // sofá ocupado: o encosto passa na frente. Cadeira ocupada: o boneco fica por cima, com a cadeira aparecendo em volta
      ...[...occupied].map(([f,a])=>({
        x:(f.x+f.w/2)*TILE, anchor:depth(f), plane:"front", order:viewDepth(a.x,a.y)+.5,
        paint:()=>this.paintFurniture(f,true),
      })),
      ...(this.xmas ? xmasDrawables(ctx, time) : []),
      ...this.screens.flatMap(s => {
        const bottom = s.y + s.h;
        // Each strip shares the depth of the wall directly behind it.
        const strips = Math.ceil((s.w + 6) / 8);
        return Array.from({length: strips}, (_, i) => {
          const left = s.x - 3 + 8*i;
          const width = Math.min(8, s.x + s.w + 3 - left);
          const x = left + width/2;
          return {x, anchor:bottom, order:viewDepth(x,bottom)+1, plane:"east", paint:()=>{
            ctx.save();
            ctx.beginPath();
            ctx.rect(left, s.y-18, width + (i+1 < strips ? 1 : 0), s.h+32);
            ctx.clip();
            ctx.globalAlpha = wallOpacity(s.x,bottom,s.w,s.h+13);
            this.paintScreen(s);
            ctx.restore();
          }};
        });
      }),
      ...this.avatars.map(a => ({ x:positions.get(a.id)!.x, anchor: positions.get(a.id)!.y,
        order:viewDepth(a.x,a.y), plane:"front", paint: () => {
        // círculo verde/amarelo nos pés: verde = dá pra conversar, amarelo = voz ainda conectando
        if (a.link && !(a.isMe && a.muted)) {
          ctx.strokeStyle = a.link === 1 ? "#22c55e" : "#f59e0b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, 13, 5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (a.speaking) {
          ctx.fillStyle = "#63e3c852";
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, 12, 4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        const seat = seated.get(a.id);
        const pose = a.sitting ? "sit" : (a.hugUntil ?? 0) > time ? "hug" : a.waveUntil > time ? "wave" : (a.danceUntil ?? 0) > time ? "dance" : "stand";
        const p = positions.get(a.id)!;
        ctx.save();
        const transition = this.seatTransitions.get(a.id);
        const progress = transition ? Math.min(1,Math.max(0,(time-transition.started)/180)) : 1;
        const seatedOffset = (seat?.furniture.kind === "sofa" || seat?.furniture.kind === "beanbag" || seat?.furniture.kind === "toilet" ? 5 : 2) + 6*(1-progress)**2;
        const riding=a.ride && pose==="stand" ? a.ride : undefined;
        if(riding)paintRide(ctx,riding,a.dir,p.x,p.y,.91,a.travel??0);
        const glide=riding && a.moving ? Math.sin((a.travel??0)/13)*.8 : 0;
        paintCharacter(ctx, a.look, a.name, seat?.facing ?? a.dir, a.moving && !riding, pose, time, p.x, p.y - (seat ? seatedOffset : riding ? 3+glide : 0), .91,
          a.order, a.running, a.travel,true,a.gardening);
        if(a.prop)paintCleanProp(ctx,a.prop,p.x,p.y,a.dir,time,!!a.working);
        ctx.restore();
      } })),
    ].sort((a, b) => a.order - b.order);
    // só desenha o que está (ou pode estar) na tela: o escritório é grande e antes tudo era desenhado a cada quadro
    const vw = this.canvas.width / this.density, vh = this.canvas.height / this.density;
    const reachX = 320 * this.scale + 40, reachUp = 340 * this.scale + 40;
    for (const d of drawables) {
      const base = this.project({x:d.x, y:d.anchor});
      if (base.x < -reachX || base.x > vw + reachX || base.y < -60 || base.y - reachUp > vh) continue;
      const ax = d.plane === "east" ? COS : d.plane === "south" ? -SIN : 1;
      const ay = d.plane === "east" ? SIN*FLOOR_PITCH : d.plane === "south" ? COS*FLOOR_PITCH : 0;
      ctx.setTransform(zoom*ax,zoom*ay,0,zoom,
        base.x*this.density-zoom*ax*d.x, base.y*this.density-zoom*(ay*d.x+d.anchor));
      d.paint();
    }

    if (power.out) {
      // apagão: escuro em tudo, só uma luz de emergência em volta de mim
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const me = this.avatars.find(a => a.isMe);
      const W = this.canvas.width, H = this.canvas.height;
      if (me) {
        const p = this.project({ x: me.x, y: me.y }), r = 190 * zoom;
        const g = ctx.createRadialGradient(p.x * this.density, p.y * this.density - 30 * zoom, 14 * zoom, p.x * this.density, p.y * this.density - 30 * zoom, r);
        g.addColorStop(0, "rgba(5,8,20,.12)"); g.addColorStop(1, "rgba(5,8,20,.86)");
        ctx.fillStyle = g;
      } else ctx.fillStyle = "rgba(5,8,20,.86)";
      ctx.fillRect(0, 0, W, H);
    }
    for (const { element, point, space } of this.labels) {
      const p = this.project(point);
      element.hidden = space && (this.overview || this.scale < 0.85);
      element.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
    }
    const ids = new Set(this.avatars.map(a => a.id));
    for (const [id, el] of this.avatarLabels) if (!ids.has(id)) { el.remove(); this.avatarLabels.delete(id); }
    for (const a of this.avatars) {
      let el = this.avatarLabels.get(a.id);
      if (!el) {
        el = document.createElement("div");
        this.overlay.append(el);
        this.avatarLabels.set(a.id, el);
      }
      el.className = `av-label${a.isMe ? " me" : ""}${a.speaking ? " speaking" : ""}`;
      el.style.setProperty("--avatar-status", STATUS_COLORS[a.status]);
      const bubble = a.bubble && a.bubble.until > time ? a.bubble.text.slice(0, 80) : null;
      const label = a.name + (a.mood ? " "+a.mood : "") + (a.muted ? " · 🔇" : "");
      const text = bubble ? label + " · " + bubble : label;
      if (el.textContent !== text) el.textContent = text;
      const p = this.project(positions.get(a.id)!, a.sitting ? (seated.get(a.id)?.facing === "up" ? 55 : 45) : 55);
      el.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
    }
  }

  private renderTop(time:number){
    const ctx=this.ctx,z=this.scale*this.density,o=this.project({x:0,y:0});
    ctx.setTransform(1,0,0,1,0,0);rectangle(ctx,"#26343d",0,0,this.canvas.width,this.canvas.height);
    ctx.setTransform(z,0,0,z,o.x*this.density,o.y*this.density);ctx.imageSmoothingEnabled=false;ctx.drawImage(this.floor,0,0);paintWateredSoil(ctx);
    for(const f of FURNITURE){
      const x=f.x*TILE,y=f.y*TILE,w=f.w*TILE,h=f.h*TILE;
      if(f.kind==="rug"){rectangle(ctx,f.color??"#a6aba8",x,y,w,h);continue;}
      if(f.kind==="chair"){rectangle(ctx,"#344957",x+w/2-11,y+h/2-10,22,20);rectangle(ctx,"#6e7e8c",x+w/2-8,y+h/2-7,16,14);continue;}
      const color=f.color??(f.kind==="desk"||f.kind.includes("Table")?"#b69b80":f.kind==="plant"||f.kind==="bigPlant"?"#527b4c":"#6d7984");
      rectangle(ctx,"#434b4d44",x+2,y+3,w-1,h-1);rectangle(ctx,color,x+2,y+2,w-4,h-4);
      if(f.kind==="desk"){rectangle(ctx,"#263b4a",x+w/2-10,y+5,20,9);rectangle(ctx,"#9dc3d2",x+w/2-8,y+6,16,5);}
    }
    paintGarden(ctx,time);
    for(const a of this.avatars){ctx.fillStyle=a.isMe?"#d8e7bd":"#eee5d1";ctx.beginPath();ctx.arc(a.x,a.y,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle=STATUS_COLORS[a.status];ctx.lineWidth=2;ctx.stroke();
      if(a.ride && !a.sitting)paintRide(ctx,a.ride,a.dir,a.x,a.y+7,.56,a.travel??0);
      paintCharacter(ctx,a.look,a.name,a.dir,a.moving && !a.ride,a.sitting?"sit":(a.hugUntil??0)>time?"hug":a.waveUntil>time?"wave":(a.danceUntil??0)>time?"dance":"stand",time,a.x,a.y+(a.ride?5:7),.56,a.order,a.running,a.travel,false,a.gardening);
    }
    for(const {element,point,space} of this.labels){const p=this.project(point);element.hidden=space&&(this.overview||this.scale<.85);element.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;}
    const ids=new Set(this.avatars.map(a=>a.id));for(const [id,el] of this.avatarLabels)if(!ids.has(id)){el.remove();this.avatarLabels.delete(id);}
    for(const a of this.avatars){let el=this.avatarLabels.get(a.id);if(!el){el=document.createElement("div");this.overlay.append(el);this.avatarLabels.set(a.id,el);}el.className="av-label"+(a.isMe?" me":"");el.style.setProperty("--avatar-status",STATUS_COLORS[a.status]);el.textContent=a.name+(a.mood?" "+a.mood:"");const p=this.project(a,28);el.style.transform=`translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;}
  }
  /** Murais mudaram de lugar (editor de layout). */
  syncLayout() {
    refreshFurniture();
    for (const m of MURALS) {
      const sc = this.screens.find(k => k.id === "mural:" + m.id);
      if (sc) { sc.x = m.x * TILE; sc.y = m.z * TILE - sc.h; }
    }
  }

  dispose() {
    for (const l of this.labels) l.element.remove();
    for (const el of this.avatarLabels.values()) el.remove();
  }
}
