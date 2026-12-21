import { block } from "./officeProjection";
import cropsUrl from "../assets/garden/cultivo.png?url";
import cherryUrl from "../assets/pixel/garden-cherry.png?url";
import pondUrl from "../assets/garden/lago-cascatas.png?url";
import peasUrl from "../assets/pixel/garden-trellis.png?url";

import fernUrl from "../assets/garden/samambaia.png?url";
import orchidUrl from "../assets/garden/orquidea.png?url";
import bromeliadUrl from "../assets/garden/bromelia.png?url";
import heliconiaUrl from "../assets/garden/heliconia.png?url";
import ipeUrl from "../assets/garden/ipe-amarelo.png?url";
import cocoaUrl from "../assets/garden/cacaueiro.png?url";

import palmUrl from "../assets/garden/buriti.png?url";
import purpleUrl from "../assets/garden/ipe-roxo.png?url";
import chestnutUrl from "../assets/garden/castanheira.png?url";
import {paintDuck} from "./petSprites";

import bordoUrl from "../assets/garden/bordo.png?url";
import laranjeiraUrl from "../assets/garden/laranjeira.png?url";
import macieiraUrl from "../assets/garden/macieira.png?url";
import pinheiroUrl from "../assets/garden/pinheiro.png?url";
import fonteUrl from "../assets/garden/fonte.png?url";
import lanternaUrl from "../assets/garden/lanterna.png?url";
import bancoUrl from "../assets/garden/banco.png?url";
import trelicaUrl from "../assets/garden/trelica.png?url";

const crops = new Image();
crops.src=cropsUrl;
const cropRow:Partial<Record<Seed,number>>={horta:0,flor:1,ervilha:2,orquidea:3,trigo:4,abobora:5,milho:6};
const cropHeights=[
 [7,14,22,28],[6,16,26,33],[7,20,32,42],[6,13,19,25],[8,16,28,35],[8,16,24,34],[8,19,34,45],
];
const animalScale:Record<PetKind,number>={gato:.39,cachorro:.53,coelho:.32,capivara:.66};

const gardenArt = [cherryUrl, pondUrl, peasUrl, fernUrl, orchidUrl, bromeliadUrl, heliconiaUrl, ipeUrl, cocoaUrl, palmUrl, purpleUrl, chestnutUrl, bordoUrl, laranjeiraUrl, macieiraUrl, pinheiroUrl, fonteUrl, lanternaUrl, bancoUrl, trelicaUrl].map(url => {
  const image = new Image();
  image.src = url;
  return image;
});
const [cherry, pond, peas, fern, orchid, bromeliad, heliconia, ipe, cocoa, palm, purple, chestnut, maple, orange, apple, pine, fountainArt, lantern, bench, trellis] = gardenArt;
import { FARM_RAILS, FLOOR, TILE, zoneAt, OUTDOOR_TREES, OUTDOOR_BENCHES, GARDEN_LANTERNS, GARDEN_TRELLISES, FOUNTAIN, LOTUS_POND, isBlocked } from "./world";
import type { Point } from "./types";
import { paintPet, petPose, type PetKind } from "./petSprites";
export type { PetKind } from "./petSprites";
const KEY="movtec-garden-v2";
export type Seed="flor"|"horta"|"arvore"|"ervilha"|"orquidea"|"bromelia"|"macieira"|"laranjeira"|"trigo"|"abobora"|"milho";
export type GardenAction="plantar"|"regar"|"colher";
export type FarmTool = GardenAction | "cavar" | "flores" | "pedras" | "retirar";
type Surface = "terra" | "flores" | "pedras" | "grama";
type Plant={surface?:Surface;x:number;y:number;ts:number;updated:number;watered:number;kind:Seed;removed:boolean;harvests:number};
const plants=new Map<string,Plant>(),key=(x:number,y:number)=>x+":"+y;
const seeds:Seed[]=["flor","horta","arvore","ervilha","orquidea","bromelia","macieira","laranjeira","trigo","abobora","milho"];
function freeGrass(x:number,y:number) {
 const center={x:(x+.5)*TILE,y:(y+.5)*TILE};
 return FLOOR[y]?.[x]==="grass" && ["jardim","pomar","jardim-sul"].includes(zoneAt(center).id) && !isBlocked(center.x,center.y);
}
function soilAt(x:number,y:number){
 return FLOOR[y]?.[x]==="soil" || plants.get(key(x,y))?.surface==="terra";
}
export function landscapeTool(action:FarmTool): action is Exclude<FarmTool,GardenAction>{
 return action==="cavar" || action==="flores" || action==="pedras" || action==="retirar";
}
export function landscapeAction(p:Point,action:Exclude<FarmTool,GardenAction>,target:Point){
 const x=Math.floor(target.x/TILE),y=Math.floor(target.y/TILE),k=key(x,y),old=plants.get(k);
 const fail=(message:string)=>({message,changed:false});
 if(!freeGrass(x,y))return fail("Escolha um espaço livre no gramado da fazenda.");
 if(Math.hypot(p.x-target.x,p.y-target.y)>TILE*1.3)return fail("Aproxime-se do terreno.");
 if(old && !old.removed)return fail("Colha a plantação antes de alterar o terreno.");
 const surface=action==="cavar"?"terra":action==="retirar"?"grama":action;
 if((old?.surface??"grama")===surface)return fail("Este terreno já está assim.");
 const updated=Math.max(Date.now(),(old?.updated??0)+1);
 plants.set(k,{x,y,kind:"flor",surface,removed:true,ts:updated,updated,watered:0,harvests:old?.harvests??0});
 persist();
 return {changed:true,message:action==="cavar"?"Terra preparada! Escolha Plantar.":action==="retirar"?"Gramado restaurado.":"Decoração colocada!"};
}
function persist(){try{localStorage.setItem(KEY,JSON.stringify([...plants.values()]));}catch{/* storage unavailable */}}
export function mergeGarden(raw:unknown){
 if(!Array.isArray(raw))return;
 let changed=false;
 for(let p of raw.slice(0,FLOOR.length*FLOOR[0].length)){
  if(p && Number.isInteger(p.x) && p.x>=105 && p.x<=112 && p.y>=16 && p.y<=19) p={...p,x:p.x-12};
  if(!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||!(FLOOR[p.y]?.[p.x]==="soil" ? p.surface===undefined : freeGrass(p.x,p.y) && ["terra","flores","pedras","grama"].includes(p.surface) && (p.surface==="terra" || p.removed))||!seeds.includes(p.kind)||![p.ts,p.updated,p.watered].every(Number.isFinite)||p.ts<0||p.updated<p.ts||p.updated>Date.now()+300000||p.watered<0||typeof p.removed!=="boolean")continue;
  const k=key(p.x,p.y),prior=plants.get(k);
  if(!prior||p.updated>prior.updated||(p.updated===prior.updated&&JSON.stringify(p)>JSON.stringify(prior))){plants.set(k,{x:p.x,y:p.y,ts:p.ts,updated:p.updated,watered:p.watered,kind:p.kind,surface:p.surface,removed:p.removed,harvests:Number.isSafeInteger(p.harvests)&&p.harvests>0?p.harvests:0});changed=true;}
 }
 if(changed)persist();
}
// All clients start with the same harvestable rows. Saved edits supersede them.
for (const [row, kind] of (["trigo","abobora","milho"] as const).entries()) {
  for (let x=93; x<=99; x++) {
    if (x===96) continue;
    const y=8+row;
    plants.set(key(x,y),{x,y,kind,ts:1,updated:1,watered:0,removed:false,harvests:0});
  }
}
try{mergeGarden(JSON.parse(localStorage.getItem(KEY)??"[]"));}catch{/* invalid old storage */}
export const gardenState=()=>[...plants.values()];
export const gardenPlants=()=>gardenState().filter(p=>!p.removed);
export const growth=(p:Plant,now=Date.now())=>Math.min(3,Math.floor((Math.max(0,now-p.ts)+(p.watered?20000:0))/25000));
const beds = FLOOR.flatMap((row,y)=>row.flatMap((tile,x)=>tile==="soil"?[{x,y}]:[]));
function acceptsAction(x:number,y:number,action:GardenAction){
 const crop=plants.get(key(x,y));
 if(action==="plantar")return !crop || crop.removed;
 return !!crop && !crop.removed && (action==="regar" ? !crop.watered : growth(crop)>=3);
}
export function gardenBedAt(p:Point){
 const x=Math.floor(p.x/TILE),y=Math.floor(p.y/TILE);
 return soilAt(x,y) ? {x:(x+.5)*TILE,y:(y+.5)*TILE} : undefined;
}
export function nextGardenBed(p:Point,action:GardenAction){
 return beds.concat([...plants.values()].filter(p=>p.surface==="terra")).filter(b=>acceptsAction(b.x,b.y,action))
   .map(b=>({x:(b.x+.5)*TILE,y:(b.y+.5)*TILE}))
   .sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
}
export function gardenAction(p:Point,action:GardenAction,kind:Seed,target?:Point){
 const x=Math.floor(p.x/TILE),y=Math.floor(p.y/TILE);
 const nearby:{x:number;y:number;d:number}[]=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const a=x+dx,b=y+dy;if(!soilAt(a,b))continue;
  const d=Math.hypot(p.x-(a+.5)*TILE,p.y-(b+.5)*TILE);
  if(target && (a!==Math.floor(target.x/TILE)||b!==Math.floor(target.y/TILE)))continue;
  if(d<=TILE*1.3)nearby.push({x:a,y:b,d});
 }
 if(!["jardim","pomar","jardim-sul"].includes(zoneAt(p).id)||!nearby.length)return {message:"Aproxime-se de um canteiro de terra.",changed:false};
 nearby.sort((a,b)=>a.d-b.d);
 const spot=nearby.find(q=>acceptsAction(q.x,q.y,action));
 if (!spot) {
   const growing = nearby.map(q=>plants.get(key(q.x,q.y))).find(v=>v && !v.removed);
   if (action==="colher" && growing) {
     const seconds = Math.max(1,Math.ceil((growing.ts + 75000 - (growing.watered?20000:0) - Date.now())/1000));
     return {message:`Crescendo. Colha em ${seconds}s.${growing.watered?"":" Regar acelera o crescimento."}`,changed:false};
   }
   return {message:action==="plantar"?"Canteiro ocupado.":action==="regar"?"Nenhuma planta próxima precisa de água.":"Plante uma semente neste canteiro.",changed:false};
 }
 const k=key(spot.x,spot.y),old=plants.get(k),now=Math.max(Date.now(),(old?.updated??0)+1);
 if(action==="plantar"){plants.set(k,{x:spot.x,y:spot.y,ts:now,updated:now,watered:0,kind,surface:old?.surface,removed:false,harvests:old?.harvests??0});}
 else if(old){if(action==="regar"){if(old.watered)return {message:"Já foi regada.",changed:false};plants.set(k,{...old,watered:now,updated:now});}else{if(growth(old)<3)return {message:"Ainda está crescendo.",changed:false};plants.set(k,{...old,removed:true,updated:now,harvests:old.harvests+1});}}
 persist();return {message:action==="plantar"?"Semente plantada!":action==="regar"?"Planta regada!":`Colheita concluída! Total do jardim: ${gardenState().reduce((n,p)=>n+p.harvests,0)}.`,changed:true};
}
export const PETS:{kind:PetKind;color:string;x:number;y:number;phase:number}[]=[
 {kind:"capivara",color:"#9b7048",x:80.5,y:13.5,phase:0},{kind:"gato",color:"#a7a3a0",x:71.5,y:17.5,phase:1},
 {kind:"cachorro",color:"#c49760",x:88.5,y:23.5,phase:2},{kind:"coelho",color:"#e2d7ca",x:84.5,y:27.5,phase:3}
];
export function petPosition(p:typeof PETS[number],time:number){const t=time/2200+p.phase,walk=petPose(time,p.phase)==="walk";const q={x:(p.x+(walk?Math.sin(t)*.65:0))*TILE,y:(p.y+(walk?Math.cos(t)*.5:0))*TILE};return isBlocked(q.x,q.y)?{x:p.x*TILE,y:p.y*TILE}:q;}
export const TREES=OUTDOOR_TREES;
type Sprite={x:number;y:number;canopy?:boolean;paint:(ctx:CanvasRenderingContext2D)=>void};
const rect=(c:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
function foliage(ctx:CanvasRenderingContext2D, image:HTMLImageElement, x:number, y:number, height:number) {
 if (!image.complete || !image.naturalWidth) return false;
 const width = Math.round(height * image.naturalWidth / image.naturalHeight);
 ctx.fillStyle = "#29453240";
 ctx.beginPath();
 ctx.ellipse(x, y, width * .23, Math.max(2, width * .07), 0, 0, Math.PI * 2);
 ctx.fill();
 ctx.drawImage(image, Math.round(x-width/2), Math.round(y-height), width, height);
 return true;
}
/** Wet soil belongs to the projected ground plane, underneath the upright crop. */
export function paintWateredSoil(ctx:CanvasRenderingContext2D){
 for(const plant of plants.values()){
   const x=plant.x*TILE,y=plant.y*TILE;
   if(plant.surface==="terra"){
     rect(ctx,"#865a3d",x+1,y+1,30,30);
     for(const dy of [4,12,20,27]){
       rect(ctx,"#b27d51",x+3,y+dy,26,3);
       rect(ctx,"#68462f",x+5,y+dy+3,22,1);
     }
   } else if(plant.surface==="pedras"){
     for(const [dx,dy] of [[2,4],[16,1],[8,17],[22,14]]){
       rect(ctx,"#686c60",x+dx,y+dy+2,9,8);
       rect(ctx,"#c4c3a9",x+dx+1,y+dy,8,8);
     }
   }
   if(plant.removed || !plant.watered)continue;
   ctx.fillStyle="#452b27a8";
   ctx.fillRect(x+2,y+2,TILE-4,TILE-4);
   for(const offset of [6,15,24]){
     rect(ctx,"#5c392d",x+5,y+offset,TILE-10,2);
     rect(ctx,"#998069",x+7+(offset%4),y+offset+1,4,1);
   }
 }
}
export function gardenSprites(time:number):Sprite[]{
 const result:Sprite[]=[];
 for(const tile of plants.values()){
   if(tile.surface!=="flores")continue;
   const x=(tile.x+.5)*TILE,y=(tile.y+.5)*TILE;
   result.push({x,y,paint:c=>{foliage(c,orchid,x-5,y,18);foliage(c,bromeliad,x+5,y+3,16);}});
 }
 for(const p of gardenPlants()){
  const x=p.x*TILE+16,y=p.y*TILE+16,stage=growth(p),h=stage===0?3:stage===1?9:stage===2?16:p.kind==="arvore"?26:19;
  result.push({x,y,paint:c=>{
   const row=cropRow[p.kind];
   if(row!==undefined && crops.complete && crops.naturalWidth){
     const size=cropHeights[row][stage];
     c.drawImage(crops,stage*96,row*96,96,96,Math.round(x-size/2),y-size,size,size);
     return;
   }
   if (stage >= 2) {
     const art = p.kind==="orquidea" ? orchid : p.kind==="bromelia" ? bromeliad : p.kind==="arvore" ? cocoa : p.kind==="macieira" ? apple : p.kind==="laranjeira" ? orange : undefined;
     if (art && foliage(c,art,x,y, (["arvore","macieira","laranjeira"].includes(p.kind)?72:30)*(stage===2?.62:1))) return;
   }
   if (p.kind==="ervilha" && stage>=2 && peas.complete && peas.naturalWidth) {
     const size=stage===3?34:22;
     c.drawImage(peas,x-size/2,y-size,size,size);return;
   }
   if(!stage){rect(c,"#cbb177",x-2,y-5,4,3);return;}
   rect(c,"#34533b",x-1,y-h,3,h);rect(c,"#54824b",x-6,y-h+4,6,4);rect(c,"#7fa85d",x+2,y-h+1,6,4);
   if(stage>=2){rect(c,"#4e7b4b",x-8,y-h+6,7,5);rect(c,"#96ba6a",x+1,y-h+7,8,5);}
   if(stage===3){if(p.kind==="arvore"){rect(c,"#34583c",x-10,y-h-6,21,16);rect(c,"#527f49",x-9,y-h-8,18,12);rect(c,"#83a65e",x-5,y-h-11,10,8);}else if(p.kind==="horta"){rect(c,"#c56d46",x-5,y-10,5,6);rect(c,"#c56d46",x+2,y-12,5,6);}else{rect(c,"#e1a2a6",x-5,y-h-5,11,7);rect(c,"#eed4a1",x-2,y-h-3,5,4);}}
  }});
 }
 for(const p of PETS){const {x,y}=petPosition(p,time);result.push({x,y,paint:c=>paintPet(c,p.kind,petPose(time,p.phase),time,x,y,animalScale[p.kind],Math.cos(time/2200+p.phase)<0)});}
 for(const t of TREES){const x=(t.x+.5)*TILE,y=(t.y+.5)*TILE;result.push({x,y,canopy:true,paint:c=>{
  const variants=[cherry,ipe,cocoa,palm,cherry,purple,chestnut,maple,orange,apple,pine];
  const species=variants[(t.x*3+t.y)%variants.length];
  foliage(c,species,x,y,[180,154,142,175,180,160,195,168,137,141,188][(t.x*3+t.y)%variants.length]);
 }});}
 for(const [tx,ty] of GARDEN_LANTERNS){const x=(tx+.5)*TILE,y=(ty+.5)*TILE;result.push({x,y,paint:c=>{if(foliage(c,lantern,x,y,77))return;rect(c,"#40505a",x-2,y-44,4,44);rect(c,"#70818a",x-1,y-43,1,40);rect(c,"#3c4a54",x-8,y-49,16,6);rect(c,"#e8d5a7",x-6,y-43,12,4);const halo=c.createRadialGradient(x,y-43,2,x,y-43,22);halo.addColorStop(0,"#ffd58a55");halo.addColorStop(1,"#ffd58a00");c.fillStyle=halo;c.fillRect(x-22,y-65,44,44);rect(c,"#ffe9b7",x-3,y-43,6,4);}});}
 for(const t of OUTDOOR_BENCHES){const x=(t.x+.5)*TILE,y=(t.y+.5)*TILE;result.push({x,y,paint:c=>{if(foliage(c,bench,x,y,32))return;rect(c,"#484843",x-19,y-4,4,7);rect(c,"#484843",x+15,y-4,4,7);rect(c,"#99775a",x-20,y-15,40,6);rect(c,"#b38d68",x-20,y-8,40,6);rect(c,"#b38d68",x-20,y-21,40,5);}});}
 // Layered flowers and potted shrubs around the edges, never on crop tiles.
 for(const [tx,ty] of [[5,30],[7,35],[12,35],[18,36],[23,30],[29,31],[35,32],[41,31],[45,35],[53,35],[60,35],[63,32],[70,32],[80,31],[86,35],[70,6],[73,6],[76,6],[77,2],[87,6],[89,8],[79,11],[87,11],[81,14],[87,15],[73,15],[70,19],[88,19],[82,22],[87,24],[92,7],[100,7],[104,8],[112,9],[92,16],[94,15],[100,16],[110,15],[93,28],[105,27],[112,27],[100,31],[106,31]]){
  if(FLOOR[ty]?.[tx]!=="grass")continue;
  const x=(tx+.5)*TILE,y=(ty+.5)*TILE;
  // Offset understory plants have their own feet so avatars can pass between the layers.
  for(const [dx,dy,art,height] of [[-13,-8,fern,16],[12,5,bromeliad,13]] as const){
   result.push({x:x+dx,y:y+dy,paint:c=>{foliage(c,art,x+dx,y+dy,height);}});
  }
  result.push({x,y,paint:c=>{
   const varieties=[fern,orchid,bromeliad,heliconia];
   const variant=(tx*3+ty)%varieties.length;
   if(foliage(c,varieties[variant],x,y,17+(ty%4)*2)) return;
   const colors=["#345b3c","#537c48","#79a056","#b0c277"];
   for(let j=0;j<12;j++){const dx=(j*13%23)-11,dy=(j*17%12);rect(c,colors[j%4],x+dx,y-8-dy,6+(j%3),5+(j%4));}
   for(let j=0;j<5;j++){const dx=(j*19%21)-10,dy=(j*11%13);const color=(tx+ty)%2?"#e8a0b3":"#f1dfaa";rect(c,color,x+dx,y-17-dy,3,5);rect(c,color,x+dx-1,y-16-dy,5,3);rect(c,"#f4cb73",x+dx+1,y-16-dy,1,1);}
  }});
 }
 for(const [tx,ty] of GARDEN_TRELLISES){
   const x=(tx+.5)*TILE,y=(ty+.5)*TILE;
   result.push({x,y,paint:c=>{foliage(c,trellis,x,y,37);}});
 }
 for(const tile of FARM_RAILS){
   const x=tile*TILE,y=8*TILE;
   result.push({x:x+TILE/2,y,paint:c=>{
     c.save();c.translate(x+TILE/2,y);
     for(const height of [4,10]) block(c,-TILE/2,-1,TILE,2,height,3,"#c18b58","#995d3c","#64402c");
     block(c,-TILE/2,-2,4,4,0,16,"#ddb07b","#aa7048","#73472f");
     if(!FARM_RAILS.includes(tile+1))block(c,TILE/2-3,-2,4,4,0,16,"#ddb07b","#aa7048","#73472f");
     c.restore();
   }});
 }
 const px=LOTUS_POND.x*TILE,py=LOTUS_POND.y*TILE;
 result.push({x:px,y:py,paint:c=>{
   if(pond.complete && pond.naturalWidth)c.drawImage(pond,px-82,py-75,164,108);
   for(const dx of [-14,26]){
     const drop=(time/95)%9;
     rect(c,"#b9fcf5bb",px+dx,py-51+drop,1,4);
     rect(c,"#e7ffffaa",px+dx-2,py-24,4+Math.floor(drop/3),1);
   }
   for(let i=0;i<4;i++){
     const shimmer=(time/1300+i*.27)%1;
     c.globalAlpha=Math.sin(shimmer*Math.PI)*.65;
     rect(c,"#ffe4a3",px-23+13*i,py+2+Math.sin(i)*5,2+shimmer*5,1);
   }
   c.globalAlpha=1;
   for(const phase of [0,Math.PI]){
     const t=time/4900+phase;
     paintDuck(c,time,px+Math.cos(t)*30,py+Math.sin(t)*7-2,Math.sin(t)>0);
   }
 }});
 const fx=FOUNTAIN.x*TILE,fy=FOUNTAIN.y*TILE;
 result.push({x:fx,y:fy,paint:c=>{
  if(foliage(c,fountainArt,fx,fy+14,91)){
   for(let i=0;i<6;i++){
     const t=(time/640+i*.31)%1, dx=i%2===0?-23:23;
     rect(c,"#d0f7e4a8",fx+dx+(i%3),fy-47+t*38,1,2);
   }
   return;
  }
  const oval=(color:string,x:number,y:number,rx:number,ry:number)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
  oval("#30463a55",fx+4,fy+5,46,20);oval("#766d60",fx,fy,43,19);oval("#ccb99a",fx,fy-7,43,18);oval("#8b8778",fx,fy-7,36,14);oval("#5babae",fx,fy-8,33,12);oval("#84cfca",fx,fy-10,27,9);
  rect(c,"#95816a",fx-7,fy-37,14,28);rect(c,"#e5cdae",fx-4,fy-37,5,27);oval("#b9a58a",fx,fy-35,24,9);oval("#6caeb1",fx,fy-38,19,6);
  rect(c,"#e3c9a4",fx-4,fy-52,8,14);oval("#d9bf9b",fx,fy-53,9,4);
  c.strokeStyle="#d8fcf0aa";c.lineWidth=1;for(let i=0;i<7;i++){const dx=(i-3)*5;c.beginPath();c.moveTo(fx+dx,fy-38);c.quadraticCurveTo(fx+dx*1.35,fy-22,fx+dx*1.4,fy-9);c.stroke();const t=(time/520+i*.19)%1;rect(c,"#f4f9da",fx+dx*1.3,fy-38+t*29,2,3);}
 }});
 for(let i=0;i<48;i++){const x=(69+(i*17%31))*TILE+Math.sin(i*13+time/3600)*18,y=(2+(i*11%27))*TILE;result.push({x,y,paint:c=>{const a=(Math.sin(time/500+i)+1)/2;if(a>.4){rect(c,"#eacb7c55",x-3,y-18,7,7);rect(c,"#fff0b5",x,y-15,2,2);}}});}
 // Falling petals: deterministic positions around each cherry tree, not screen-space confetti.
 for(const [i,t] of TREES.entries()){if(![0,4].includes((t.x*3+t.y)%11))continue;for(let n=0;n<4;n++){
  const phase=(time/3800+n*.26+i*.11)%1,x=(t.x+.5)*TILE+Math.sin(phase*5+i+n)*26,y=(t.y+.5)*TILE+Math.sin(i+n)*8;
  result.push({x,y,paint:c=>{const h=149*(1-phase);rect(c,"#f6bdc9",x,y-h,3,2);rect(c,"#ffe3d6",x+1,y-h-1,1,2);}});
 }}
 return result;
}
export function paintGarden(ctx:CanvasRenderingContext2D,time:number){for(const item of gardenSprites(time).sort((a,b)=>a.y-b.y))item.paint(ctx);}
