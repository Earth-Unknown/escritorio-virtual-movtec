import { FLOOR, TILE, zoneAt, OUTDOOR_TREES, OUTDOOR_BENCHES, FOUNTAIN } from "./world";
import type { Point } from "./types";
const KEY="movtec-garden-v2";
export type Seed="flor"|"horta"|"arvore";
export type GardenAction="plantar"|"regar"|"colher";
type Plant={x:number;y:number;ts:number;updated:number;watered:number;kind:Seed;removed:boolean};
const plants=new Map<string,Plant>(),key=(x:number,y:number)=>x+":"+y;
const seeds:Seed[]=["flor","horta","arvore"];
function persist(){try{localStorage.setItem(KEY,JSON.stringify([...plants.values()]));}catch{/* storage unavailable */}}
export function mergeGarden(raw:unknown){
 if(!Array.isArray(raw))return;
 let changed=false;
 for(const p of raw.slice(0,300)){
  if(!p||!Number.isInteger(p.x)||!Number.isInteger(p.y)||FLOOR[p.y]?.[p.x]!=="soil"||!seeds.includes(p.kind)||![p.ts,p.updated,p.watered].every(Number.isFinite)||p.ts<0||p.updated<p.ts||p.updated>Date.now()+300000||p.watered<0||typeof p.removed!=="boolean")continue;
  const k=key(p.x,p.y),prior=plants.get(k);
  if(!prior||p.updated>prior.updated||(p.updated===prior.updated&&JSON.stringify(p)>JSON.stringify(prior))){plants.set(k,{x:p.x,y:p.y,ts:p.ts,updated:p.updated,watered:p.watered,kind:p.kind,removed:p.removed});changed=true;}
 }
 if(changed)persist();
}
try{mergeGarden(JSON.parse(localStorage.getItem(KEY)??"[]"));}catch{/* invalid old storage */}
export const gardenState=()=>[...plants.values()];
export const gardenPlants=()=>gardenState().filter(p=>!p.removed);
export const growth=(p:Plant,now=Date.now())=>Math.min(3,Math.floor((Math.max(0,now-p.ts)+(p.watered?20000:0))/25000));
export function gardenAction(p:Point,action:GardenAction,kind:Seed){
 const x=Math.floor(p.x/TILE),y=Math.floor(p.y/TILE);
 const nearby:{x:number;y:number;d:number}[]=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const a=x+dx,b=y+dy;if(FLOOR[b]?.[a]!=="soil")continue;
  const d=Math.hypot(p.x-(a+.5)*TILE,p.y-(b+.5)*TILE);
  if(d<=TILE*1.3)nearby.push({x:a,y:b,d});
 }
 if(zoneAt(p).id!=="jardim"||!nearby.length)return {message:"Aproxime-se de um canteiro de terra.",changed:false};
 nearby.sort((a,b)=>a.d-b.d);
 const spot=nearby.find(q=>{const v=plants.get(key(q.x,q.y));return action==="plantar"?(!v||v.removed):!!v&&!v.removed&&(action==="regar"?!v.watered:growth(v)>=3);});
 if(!spot)return {message:action==="plantar"?"Canteiro ocupado.":action==="regar"?"Nenhuma planta próxima precisa de água.":"Nenhuma planta próxima está pronta para colher.",changed:false};
 const k=key(spot.x,spot.y),old=plants.get(k),now=Math.max(Date.now(),(old?.updated??0)+1);
 if(action==="plantar"){plants.set(k,{x:spot.x,y:spot.y,ts:now,updated:now,watered:0,kind,removed:false});}
 else if(old){if(action==="regar"){if(old.watered)return {message:"Já foi regada.",changed:false};plants.set(k,{...old,watered:now,updated:now});}else{if(growth(old)<3)return {message:"Ainda está crescendo.",changed:false};plants.set(k,{...old,removed:true,updated:now});}}
 persist();return {message:action==="plantar"?"Semente plantada!":action==="regar"?"Planta regada!":"Colheita concluída!",changed:true};
}
export type PetKind="capivara"|"gato"|"cachorro"|"coelho";
export const PETS:{kind:PetKind;color:string;x:number;y:number;phase:number}[]=[
 {kind:"capivara",color:"#9b7048",x:83.5,y:11.5,phase:0},{kind:"gato",color:"#a7a3a0",x:71.5,y:17.5,phase:1},
 {kind:"cachorro",color:"#c49760",x:88.5,y:23.5,phase:2},{kind:"coelho",color:"#e2d7ca",x:84.5,y:27.5,phase:3}
];
export function petPosition(p:typeof PETS[number],time:number){const t=time/2200+p.phase;return{x:(p.x+Math.sin(t)*.65)*TILE,y:(p.y+Math.cos(t)*.5)*TILE};}
export const carPositions=(t:number)=>Array.from({length:6},(_,i)=>({x:((i*15+(i%2?-1:1)*t/900)%90+90)%90*TILE+TILE,y:(i%2?34.9:32.9)*TILE,color:["#b95649","#678b9d","#d0c5ab","#52695e","#9282a3","#d1a35b"][i],reverse:!!(i%2)}));
export const TREES=OUTDOOR_TREES;
type Sprite={x:number;y:number;paint:(ctx:CanvasRenderingContext2D)=>void};
const rect=(c:CanvasRenderingContext2D,color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
export function gardenSprites(time:number):Sprite[]{
 const result:Sprite[]=[];
 for(const p of gardenPlants()){
  const x=p.x*TILE+16,y=p.y*TILE+16,stage=growth(p),h=stage===0?3:stage===1?9:stage===2?16:p.kind==="arvore"?26:19;
  result.push({x,y,paint:c=>{
   rect(c,"#684d3b",x-8,y-3,16,5);
   if(!stage){rect(c,"#cbb177",x-2,y-5,4,3);return;}
   rect(c,"#34533b",x-1,y-h,3,h);rect(c,"#54824b",x-6,y-h+4,6,4);rect(c,"#7fa85d",x+2,y-h+1,6,4);
   if(stage>=2){rect(c,"#4e7b4b",x-8,y-h+6,7,5);rect(c,"#96ba6a",x+1,y-h+7,8,5);}
   if(stage===3){if(p.kind==="arvore"){rect(c,"#34583c",x-10,y-h-6,21,16);rect(c,"#527f49",x-9,y-h-8,18,12);rect(c,"#83a65e",x-5,y-h-11,10,8);}else if(p.kind==="horta"){rect(c,"#c56d46",x-5,y-10,5,6);rect(c,"#c56d46",x+2,y-12,5,6);}else{rect(c,"#e1a2a6",x-5,y-h-5,11,7);rect(c,"#eed4a1",x-2,y-h-3,5,4);}}
  }});
 }
 for(const p of PETS){const {x,y}=petPosition(p,time);result.push({x,y,paint:c=>{
  const rabbit=p.kind==="coelho",cat=p.kind==="gato",large=p.kind==="capivara",w=large?21:15,step=Math.floor(time/180+p.phase)%2;
  rect(c,"#34443544",x-w/2,y-2,w+8,5);rect(c,"#514338",x-w/2,y-12,w,10);rect(c,p.color,x-w/2+1,y-12,w-2,8);rect(c,"#e1c09844",x-w/2+2,y-12,w-4,2);
  rect(c,p.color,x+4,y-15,9,10);rect(c,"#3b302b",x+11,y-12,3,2);
  rect(c,p.color,x-6,y-4,4,4+step);rect(c,p.color,x+3,y-4,4,5-step);
  if(rabbit){rect(c,"#e2d7ca",x+4,y-23,3,10);rect(c,"#e2d7ca",x+9,y-23,3,10);rect(c,"#d5a9a7",x+5,y-22,1,6);rect(c,"#d5a9a7",x+10,y-22,1,6);}
  else{rect(c,p.color,x+4,y-18,3,5);if(!large){rect(c,p.color,x-w/2-3,y-15,4,6);if(cat)rect(c,p.color,x-w/2-4,y-19,3,7);}}
  rect(c,"#27262b",x+9,y-13,2,2);rect(c,"#ece1c7",x+10,y-13,1,1);
 }});}
 for(const t of TREES){const x=(t.x+.5)*TILE,y=(t.y+.5)*TILE;result.push({x,y,paint:c=>{
  const pink=(t.x+t.y)%3!==1,colors=pink?["#925570","#c37191","#e69cb2","#f7ccd0"]:["#31573c","#52764b","#7a9953","#b3c276"];
  rect(c,"#34443544",x-24,y-2,48,9);rect(c,"#664837",x-5,y-40,10,40);rect(c,"#ad7e53",x-3,y-38,3,35);
  const clump=(cx:number,cy:number,rad:number,col:string)=>{for(let yy=-rad;yy<=rad;yy+=2){const width=Math.floor(Math.sqrt(Math.max(0,rad*rad-yy*yy)));rect(c,col,cx-width,cy+yy,width*2,2);}};
  for(let i=0;i<17;i++){const a=i*2.399,r=8+i%4*5,cx=x+Math.cos(a)*r,cy=y-58+Math.sin(a)*r*.75;clump(cx,cy,12+i%5,colors[i%4]);}
  for(let i=0;i<45;i++){const dx=(i*37%58)-29,dy=(i*23%42)-21;if(dx*dx/900+dy*dy/490<1){rect(c,colors[3],x+dx,y-60+dy,2,2);if(pink&&i%4===0)rect(c,"#ffe6d5",x+dx+2,y-60+dy,1,1);}}
 }});}
 for(const car of carPositions(time)){const {x,y,color}=car;result.push({x,y,paint:c=>{
  c.save();c.translate(x,y);if(car.reverse)c.scale(-1,1);
  rect(c,"#252e3655",-31,-3,66,12);rect(c,"#24282d",-21,-6,12,9);rect(c,"#24282d",15,-6,12,9);rect(c,"#33363b",-32,-19,64,16);rect(c,color,-31,-18,62,13);
  rect(c,color,-18,-29,36,13);rect(c,"#abc2ca",-12,-27,24,10);rect(c,"#354c5b",-1,-27,2,10);rect(c,"#e3d7aa",27,-16,5,4);rect(c,"#8b3e3a",-32,-16,5,4);rect(c,"#cbd1d0",-28,-6,56,2);c.restore();
 }});}
 for(const t of [{x:69,y:13},{x:89,y:13},{x:73,y:30},{x:64,y:30}]){const x=(t.x+.5)*TILE,y=(t.y+.5)*TILE;result.push({x,y,paint:c=>{rect(c,"#40505a",x-2,y-44,4,44);rect(c,"#70818a",x-1,y-43,1,40);rect(c,"#3c4a54",x-8,y-49,16,6);rect(c,"#e8d5a7",x-6,y-43,12,4);}});}
 for(const t of OUTDOOR_BENCHES){const x=(t.x+.5)*TILE,y=(t.y+.5)*TILE;result.push({x,y,paint:c=>{rect(c,"#484843",x-19,y-4,4,7);rect(c,"#484843",x+15,y-4,4,7);rect(c,"#99775a",x-20,y-15,40,6);rect(c,"#b38d68",x-20,y-8,40,6);rect(c,"#b38d68",x-20,y-21,40,5);}});}
 const fx=FOUNTAIN.x*TILE,fy=FOUNTAIN.y*TILE;
 result.push({x:fx,y:fy,paint:c=>{
  const oval=(color:string,x:number,y:number,rx:number,ry:number)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
  oval("#30463a55",fx+4,fy+5,46,20);oval("#766d60",fx,fy,43,19);oval("#ccb99a",fx,fy-7,43,18);oval("#8b8778",fx,fy-7,36,14);oval("#5babae",fx,fy-8,33,12);oval("#84cfca",fx,fy-10,27,9);
  rect(c,"#95816a",fx-7,fy-37,14,28);rect(c,"#e5cdae",fx-4,fy-37,5,27);oval("#b9a58a",fx,fy-35,24,9);oval("#6caeb1",fx,fy-38,19,6);
  rect(c,"#e3c9a4",fx-4,fy-52,8,14);oval("#d9bf9b",fx,fy-53,9,4);
  c.strokeStyle="#d8fcf0aa";c.lineWidth=1;for(let i=0;i<7;i++){const dx=(i-3)*5;c.beginPath();c.moveTo(fx+dx,fy-38);c.quadraticCurveTo(fx+dx*1.35,fy-22,fx+dx*1.4,fy-9);c.stroke();const t=(time/520+i*.19)%1;rect(c,"#f4f9da",fx+dx*1.3,fy-38+t*29,2,3);}
 }});
 for(const [tx,ty] of [[96,8],[109,8],[96,18],[109,18],[100,32],[106,34],[97,37]]){
  const x=(tx+.5)*TILE,y=(ty+.5)*TILE;result.push({x,y,paint:c=>{rect(c,"#3b483b55",x-18,y-3,36,7);rect(c,"#745c48",x-1,y-31,3,31);const colors=["#f2d7b4","#b97570","#f2d7b4"];for(let i=0;i<3;i++)rect(c,colors[i],x-21+i*14,y-35+Math.abs(i-1)*3,14,11);rect(c,"#9b635c",x-22,y-24,44,3);}});
 }
 for(let i=0;i<48;i++){const x=(69+(i*17%45))*TILE+Math.sin(i*13+time/3600)*18,y=(2+(i*11%27))*TILE;result.push({x,y,paint:c=>{const a=(Math.sin(time/500+i)+1)/2;if(a>.4){rect(c,"#eacb7c55",x-3,y-18,7,7);rect(c,"#fff0b5",x,y-15,2,2);}}});}
 return result;
}
export function paintGarden(ctx:CanvasRenderingContext2D,time:number){for(const item of gardenSprites(time).sort((a,b)=>a.y-b.y))item.paint(ctx);}
