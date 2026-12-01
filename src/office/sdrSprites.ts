import atlasUrl from "../assets/pixel/vitoria-32.png?url";
import type {Dir} from "./types";
type Pose="stand"|"sit"|"wave"|"hug";
const atlas=new Image();atlas.src=atlasUrl;
// Eight native 32×32 frames extracted from the approved reference, with transparent background.
// Order: front, back, left, right, walk A, walk B, wave, hug.
export function paintSDR(ctx:CanvasRenderingContext2D,dir:Dir,moving:boolean,pose:Pose,time:number,x:number,y:number,scale:number,travel?:number,running=false){
 if(!atlas.complete||!atlas.naturalWidth)return;
 const phase=Math.floor((travel??time/(running?6:9))/10)%4;
 let frame=dir==="down"?0:dir==="up"?1:dir==="left"?2:3;
 let mirror=false,bob=0;
 if(pose==="wave")frame=6;else if(pose==="hug")frame=7;
 else if(moving&&pose==="stand"){
   if(dir==="left"||dir==="right"){frame=4+phase%2;mirror=dir==="left";}else bob=phase%2;
 }
 // Same physical on-screen height as existing game presets, nearest-neighbor integer-source pixels.
 const k=scale*1.9;
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(mirror?-k:k,k);ctx.imageSmoothingEnabled=false;
 if(pose==="sit"){
   // seated variant: retain head and torso; fold lower body into the seat.
   ctx.drawImage(atlas,frame*32,0,32,19,-16,-25,32,19);
   ctx.drawImage(atlas,frame*32,19,32,12,-16,-6,32,6);
 }else ctx.drawImage(atlas,frame*32,0,32,32,-16,-32-bob,32,32);
 ctx.restore();
}
