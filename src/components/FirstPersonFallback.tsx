import {useEffect,useRef} from "react";
import type {OfficeEngine} from "../office/engine";
import {FLOOR,TILE,FURNITURE,COLS,ROWS,zoneAt,waterAt} from "../office/world";
import {gardenSprites} from "../office/garden";
import {paintCharacter} from "../office/pixelSprites";
const W=640,H=360,FOV=Math.PI/3;
export function FirstPersonFallback({office}:{office:OfficeEngine}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext("2d");if(!canvas||!ctx)return;
  let yaw=0,lastX=0,drag=false,raf=0;office.setViewMode("first",yaw);
  const down=(e:PointerEvent)=>{drag=true;lastX=e.clientX;canvas.setPointerCapture(e.pointerId);};
  const move=(e:PointerEvent)=>{if(!drag)return;yaw+=(e.clientX-lastX)*.006;lastX=e.clientX;office.setViewMode("first",yaw);};
  const up=()=>{drag=false;};
  canvas.addEventListener("pointerdown",down);canvas.addEventListener("pointermove",move);canvas.addEventListener("pointerup",up);canvas.addEventListener("pointercancel",up);
  const draw=(t:number)=>{
   raf=requestAnimationFrame(draw);
   const avatars=office.getViewAvatars(),me=avatars.find(a=>a.isMe);if(!me)return;
   const outside=["jardim","rua","resort","praia","orla"].includes(zoneAt(me).id)||me.x>65*TILE,horizon=H*.47,eye=waterAt(me)?.79:me.sitting?1.05:1.48,focus=W/(2*Math.tan(FOV/2));
   const sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,outside?"#7dabc4":"#a7a39b");sky.addColorStop(1,outside?"#f3d5ae":"#eee3ce");ctx.fillStyle=sky;ctx.fillRect(0,0,W,horizon);
   const land=ctx.createLinearGradient(0,horizon,0,H);land.addColorStop(0,outside?"#a5ad7e":"#c5b9a4");land.addColorStop(1,waterAt(me)?"#428f9c":outside?"#637b4c":"#97836f");ctx.fillStyle=land;ctx.fillRect(0,horizon,W,H-horizon);
   const depth=new Float32Array(W),px=me.x/TILE,py=me.y/TILE;
   for(let col=0;col<W;col++){
    const a=yaw+Math.atan((col-W/2)/focus),dx=Math.sin(a),dy=-Math.cos(a),correction=Math.cos(a-yaw);
    for(let d=.03;d<38;d+=.075){const x=px+dx*d,y=py+dy*d,tx=Math.floor(x),ty=Math.floor(y);
      if(tx<0||tx>=COLS||ty<0||ty>=ROWS){depth[col]=d*correction;break;}
      if(FLOOR[ty][tx]==="wall"){const dist=Math.max(.04,d*correction),h=focus*2.3/dist,base=horizon+focus*eye/dist,shade=Math.max(.45,1-dist*.027),tone=Math.round(215*shade);ctx.fillStyle=`rgb(${tone},${tone-5},${tone-12})`;ctx.fillRect(col,base-h,1,h);ctx.fillStyle="#52606b";ctx.fillRect(col,base-3,1,3);depth[col]=dist;break;}
    }if(!depth[col])depth[col]=38;
   }
   const project=(x:number,y:number)=>{const dx=x/TILE-px,dy=y/TILE-py,z=dx*Math.sin(yaw)-dy*Math.cos(yaw),side=dx*Math.cos(yaw)+dy*Math.sin(yaw);return {z,sx:W/2+side*focus/z,scale:focus/z};};
   const visible=(p:ReturnType<typeof project>)=>p.z>.12&&p.sx>=0&&p.sx<W&&p.z<=depth[Math.floor(p.sx)];
   const items=FURNITURE.filter(f=>f.kind!=="rug").map(f=>({x:(f.x+f.w/2)*TILE,y:(f.y+f.h/2)*TILE,w:f.w*28,h:f.kind==="chair"?35:f.kind==="desk"?43:f.kind==="bigPlant"?60:48,color:f.color??"#7d7367"}));
   const billboards=[...items.map(item=>({z:project(item.x,item.y).z,paint:()=>{const p=project(item.x,item.y);if(!visible(p))return;const s=p.scale/32,base=horizon+eye*p.scale;ctx.fillStyle=item.color;ctx.fillRect(p.sx-item.w*s/2,base-item.h*s,item.w*s,item.h*s);ctx.fillStyle="#29344044";ctx.fillRect(p.sx-item.w*s/2,base-item.h*s,item.w*s,3*s);}})),...gardenSprites(t).map(item=>({z:project(item.x,item.y).z,paint:()=>{const p=project(item.x,item.y);if(!visible(p))return;ctx.save();ctx.translate(p.sx,horizon+eye*p.scale);ctx.scale(p.scale/32,p.scale/32);ctx.translate(-item.x,-item.y);item.paint(ctx);ctx.restore();}})),...avatars.filter(a=>!a.isMe).map(a=>({z:project(a.x,a.y).z,paint:()=>{const p=project(a.x,a.y);if(!visible(p))return;paintCharacter(ctx,a.look,a.name,a.dir,a.moving,a.sitting?"sit":(a.hugUntil??0)>t?"hug":a.waveUntil>t?"wave":"stand",t,p.sx,horizon+eye*p.scale,p.scale/32,a.order,a.running,a.travel);}}))].sort((a,b)=>b.z-a.z);
   for(const item of billboards)if(item.z>0)item.paint();
   ctx.strokeStyle="#ffffffa0";ctx.beginPath();ctx.moveTo(W/2-4,H/2);ctx.lineTo(W/2+4,H/2);ctx.moveTo(W/2,H/2-4);ctx.lineTo(W/2,H/2+4);ctx.stroke();
  };raf=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(raf);canvas.removeEventListener("pointerdown",down);canvas.removeEventListener("pointermove",move);canvas.removeEventListener("pointerup",up);canvas.removeEventListener("pointercancel",up);};
 },[office]);
 return <canvas ref={ref} className="babylon-canvas first-light" width={W} height={H} aria-label="Primeira pessoa leve; arraste para olhar e use WASD para caminhar"/>;
}
