import gardenUrl from "../assets/pixel/vitoria-jardim.png?url";
import type {Avatar,Dir} from "./types";
type Pose="stand"|"sit"|"wave"|"hug";
const gardenAtlas=new Image();gardenAtlas.src=gardenUrl;

// Each frame is 256px square. Destination dimensions use the office’s logical units.
// Order: front, back, left, right, walk A, walk B, wave, hug.
export function paintSDR(ctx:CanvasRenderingContext2D,dir:Dir,moving:boolean,pose:Pose,time:number,x:number,y:number,scale:number,travel?:number,running=false,gardening?:Avatar["gardening"],atlas?:HTMLImageElement){

 const elapsed = gardening ? time-gardening.started : Infinity;
 if (gardening && elapsed>=0 && elapsed<950 && !moving && pose==="stand" && gardenAtlas.complete && gardenAtlas.naturalWidth) {
   const cell={plantar:0,regar:1,colher:2}[gardening.action];
   const reach=Math.sin(Math.PI*elapsed/950);
   ctx.save();ctx.translate(x,y);ctx.scale(dir==="left"?-scale:scale,scale);
   ctx.imageSmoothingEnabled=false;
   ctx.rotate(reach*(gardening.action==="regar"?.055:.035));
   ctx.drawImage(gardenAtlas,cell*64,0,64,64,-32,-63+2*reach,64,64);
   ctx.restore();return;
 }
 if(!atlas?.complete || !atlas.naturalWidth)return;
 const phase=Math.floor((travel??time/(running?6:9))/10)%4;
 let frame=dir==="down"?0:dir==="up"?1:dir==="left"?2:3;
 let mirror=false,bob=0;
 if(pose==="wave")frame=6;else if(pose==="hug")frame=7;
 else if(moving&&pose==="stand"){
   if(dir==="left"||dir==="right"){frame=[4,3,5,3][phase];mirror=dir==="left";}else bob=phase%2;
 }
 // Same physical on-screen height as existing game presets, nearest-neighbor integer-source pixels.
 const k=scale*1.9;
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(mirror?-k:k,k);ctx.imageSmoothingEnabled=false;
 if(pose==="sit"){
   const bend=dir==="left"?-5:dir==="right"?5:0;
   const sx=frame*256;
   ctx.drawImage(atlas,sx,0,256,160,-16,-27,32,20);
   ctx.save();
   ctx.translate(0,-7);
   ctx.transform(1,0,bend/2,1,0,0);
   ctx.drawImage(atlas,sx,160,256,56,-16,0,32,2);
   ctx.restore();
   ctx.drawImage(atlas,sx,216,256,40,-16+bend,-5,32,5);
 } else if (moving && frame < 2) {
   ctx.scale(1/1.9,1/1.9);
   drawVerticalStep(ctx, atlas, frame, phase, running);
 } else {
   if(frame===7){
     // Exclude corner debris outside the outstretched arms.
     ctx.beginPath();ctx.rect(-10,-32,20,32);ctx.rect(-16,-24,32,13);ctx.clip();
   }
   ctx.drawImage(atlas,frame*256,0,256,256,-16,-32-bob,32,32);
 }
 ctx.restore();
}

// Front/back sheets have no stride cells. Keep one foot planted per step.
export function drawVerticalStep(ctx:CanvasRenderingContext2D, atlas:HTMLImageElement,
  frame:number, phase:number, running:boolean) {
  const k = 60.8/256;
  const rise = phase%2 ? (running ? 5 : 2) : 0;
  ctx.save();
  ctx.scale(k,k);
  ctx.drawImage(atlas,frame*256,0,256,184,-128,-256-rise,256,184);
  for (let leg=0;leg<2;leg++) {
    const lift = phase===leg*2 ? (running ? 18 : 10) : 0;
    ctx.drawImage(atlas,frame*256+leg*128,184,128,72,leg*128-128,-72-rise,128,72+rise-lift);
  }
  ctx.restore();
}
