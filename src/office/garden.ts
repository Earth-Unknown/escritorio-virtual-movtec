import { FLOOR, TILE, isBlocked, zoneAt } from "./world";
import type { Point } from "./types";
const KEY="movtec-local-garden-v1";
type Plant={x:number;y:number;ts:number};
let plants:Plant[]=[];
try{const raw:unknown=JSON.parse(localStorage.getItem(KEY)??"[]");if(Array.isArray(raw))plants=raw.filter(p=>Number.isInteger(p?.x)&&Number.isInteger(p?.y)&&Number.isFinite(p?.ts)&&FLOOR[p.y]?.[p.x]==="grass").slice(0,100);}catch{/* storage unavailable */}
export const gardenPlants=()=>plants;
export function plantAt(p:Point){
  const x=Math.floor(p.x/TILE),y=Math.floor(p.y/TILE);
  if(zoneAt(p).id!=="jardim"||FLOOR[y]?.[x]!=="grass"||isBlocked((x+.5)*TILE,(y+.5)*TILE))return "Procure um espaço livre de grama.";
  if(plants.some(q=>q.x===x&&q.y===y))return "Já existe uma muda aqui.";
  if(plants.length>=100)return "Limite de mudas atingido.";
  plants=[...plants,{x,y,ts:Date.now()}];
  try{localStorage.setItem(KEY,JSON.stringify(plants));}catch{/* session-only */}
  return "Muda plantada!";
}
export type PetKind="capivara"|"gato"|"cachorro"|"coelho";
export const PETS:{kind:PetKind;color:string;x:number;y:number;phase:number}[]=[
  {kind:"capivara",color:"#986c43",x:64.5,y:16.5,phase:0},
  {kind:"gato",color:"#a7a3a0",x:57.5,y:18.5,phase:1},
  {kind:"cachorro",color:"#c49760",x:65.5,y:21.5,phase:2},
  {kind:"coelho",color:"#e2d7ca",x:57.5,y:23.5,phase:3},
];
export function petPosition(p:typeof PETS[number],time:number){const t=time/2200+p.phase;return{x:(p.x+Math.sin(t)*.65)*TILE,y:(p.y+Math.cos(t)*.5)*TILE};}
export function paintGarden(ctx:CanvasRenderingContext2D,time:number){
  ctx.save();
  for(const p of plants){const x=p.x*TILE+16,y=p.y*TILE+16;const grown=Date.now()-p.ts>60000;ctx.fillStyle="#805e3f";ctx.fillRect(x-8,y-6,16,12);ctx.fillStyle="#346941";ctx.fillRect(x-1,y-8,3,10);ctx.fillRect(x-5,y-7,6,4);ctx.fillRect(x+2,y-10,6,4);if(grown){ctx.fillStyle="#f4c46f";ctx.fillRect(x-3,y-14,7,6);}}
  for(const p of PETS){const q=petPosition(p,time),x=Math.round(q.x),y=Math.round(q.y),large=p.kind==="capivara",rabbit=p.kind==="coelho";ctx.fillStyle="#26372e55";ctx.fillRect(x-10,y-3,20,7);ctx.fillStyle=p.color;ctx.fillRect(x-(large?10:7),y-5,large?18:13,9);ctx.fillRect(x+3,y-8,8,8);ctx.fillRect(x-6,y+3,3,4);ctx.fillRect(x+3,y+3,3,4);if(rabbit){ctx.fillRect(x+3,y-15,2,8);ctx.fillRect(x+7,y-15,2,8);}else{ctx.fillRect(x+3,y-10,3,3);if(p.kind!=="capivara")ctx.fillRect(x-10,y-8,3,7);}ctx.fillStyle="#312b27";ctx.fillRect(x+8,y-6,2,2);}
  ctx.restore();
}
