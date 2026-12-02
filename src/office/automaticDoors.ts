import { BUILDING_RIGHT, FLOOR, TILE, ZONES, type Zone } from "./world";
import type { Point } from "./types";

type Door = {x:number;y:number;width:number;side:boolean;zone?:Zone};
const doors:Door[]=[];
for(const zone of ZONES){
 if(!zone.door)continue;
 const {inside,outside}=zone.door;
 const row=Math.floor((inside.y+outside.y)/(2*TILE));
 let start=Math.floor(inside.x/TILE),end=start;
 while(start>zone.x0 && FLOOR[row][start-1]!=="wall")start--;
 while(end<zone.x1 && FLOOR[row][end+1]!=="wall")end++;
 doors.push({x:start*TILE,y:(row+1)*TILE,width:(end-start+1)*TILE,side:false,zone});
}
doors.push({x:47*TILE,y:12*TILE,width:2*TILE,side:false},
 {x:(BUILDING_RIGHT+1)*TILE,y:12*TILE,width:3*TILE,side:true});

export class AutomaticDoors {
 private amounts=doors.map(()=>0);
 private last:number|undefined;
 update(time:number,people:(Point & {isMe:boolean})[],canEnter:(zone:Zone)=>boolean){
  const step=Math.min(1,Math.max(0,(time-(this.last??time-16))/180));
  this.last=time;
  return doors.map((door,i)=>{
   const nearby=people.some(p=>{
    const along=door.side?p.y-door.y:p.x-door.x;
    const across=door.side?p.x-door.x:p.y-door.y;
    if(Math.abs(across)>TILE*2.1 || along < -TILE*.55 || along>door.width+TILE*.55)return false;
    return !p.isMe || !door.zone || canEnter(door.zone);
   });
   const open=this.amounts[i]=Math.max(0,Math.min(1,this.amounts[i]+(nearby?step:-step)));
   return {...door,open};
  });
 }
}

export function drawDoor(ctx:CanvasRenderingContext2D,x:number,y:number,width:number,open:number){
 const leaf=(width/2)*(1-open);
 for(const left of [true,false]){
  const edge=left?x:x+width-leaf;
  ctx.save();ctx.beginPath();ctx.rect(edge,y-52,leaf,52);ctx.clip();
  const panel=left?x+leaf-width/2:x+width-leaf;
  ctx.fillStyle="#455758";ctx.fillRect(panel,y-52,width/2,52);
  ctx.fillStyle="#99c4c4dc";ctx.fillRect(panel+2,y-49,width/2-4,39);
  ctx.fillStyle="#e3f0e5aa";ctx.fillRect(panel+4,y-46,width/2-8,2);
  ctx.fillStyle="#aa8965";ctx.fillRect(panel+2,y-8,width/2-4,5);
  ctx.fillStyle="#445454";ctx.fillRect(panel+(left?width/2-6:4),y-30,2,12);
  ctx.restore();
 }
 ctx.fillStyle="#344646";ctx.fillRect(x,y-54,width,3);
 ctx.fillStyle=open>.5?"#abe3ae":"#e5c580";ctx.fillRect(x+width/2-2,y-54,4,2);
}
