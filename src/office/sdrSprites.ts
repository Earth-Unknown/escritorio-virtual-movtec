import type {Dir} from "./types";
type Pose="stand"|"sit"|"wave"|"hug";
const cache=new Map<string,HTMLCanvasElement>();
// Original pixel artwork: tied dark hair, warm skin, blue-gray pinstripe collared shirt.
function frame(dir:Dir,pose:Pose,phase:number,moving:boolean){
 const key=[dir,pose,phase,moving].join("/");let image=cache.get(key);if(image)return image;
 image=document.createElement("canvas");image.width=48;image.height=64;
 const c=image.getContext("2d")!; const ink="#24242b",hair="#29242a",hairHi="#4c4144",skin="#ba8061",light="#e2a888",shadow="#945c49",cloth="#58667d",clothHi="#8391a6",clothDark="#39475e",pants="#303542";
 const r=(color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const shape=(color:string,points:number[][])=>{c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
 const side=dir==="left"||dir==="right",back=dir==="up",seated=pose==="sit";
 const bob=pose==="stand"&&phase%2?1:0;
 if(dir==="left"){c.translate(48,0);c.scale(-1,1);}
 c.translate(0,bob);
 if(seated)c.translate(0,7);
 const liftL=phase===1?2:0,liftR=phase===3?2:0;
 if(seated){r(ink,14,51,21,7);r(pants,15,51,9,6);r(pants,26,51,8,6);r(ink,15,57,9,3);r(ink,26,57,9,3);}
 else {r(ink,15,48,9,14-liftL);r(ink,25,48,9,14-liftR);r(pants,16,49,7,11-liftL);r(pants,26,49,7,11-liftR);r("#454b59",17,50,2,8-liftL);r("#454b59",27,50,2,8-liftR);r("#23252d",14,60-liftL,11,3);r("#23252d",25,60-liftR,11,3);}
 shape(ink,[[16,31],[32,31],[36,37],[35,47],[32,51],[16,51],[12,47],[12,37]]);
 shape(cloth,[[17,32],[31,32],[34,37],[33,47],[31,49],[17,49],[14,46],[14,37]]);
 for(let i=16;i<34;i+=3)r(i%2?clothHi:clothDark,i,36,1,12);
 r(shadow,21,28,7,7);r(light,22,29,5,5);
 if(!back){shape(clothDark,[[17,32],[22,34],[24,38],[19,36]]);shape(clothDark,[[30,32],[26,34],[24,38],[29,36]]);r("#d1b29a",23,35,2,3);r(ink,24,39,1,9);r("#b2b9c4",24,42,1,1);r("#b2b9c4",24,46,1,1);}
 // sleeves / separate arm gestures
 const arm=(right:boolean)=>{const x=right?33:9;const flip=right?1:-1;if(pose==="wave"&&right){const d=[-1,1,2,0][phase];r(ink,x,31,5,12);r(cloth,x+1,33,3,8);r(ink,x+3+d,24,5,11);r(light,x+4+d,25,3,8);r(light,x+3+d,20,5,7);r(shadow,x+4+d,20,1,3);return;}
 if(pose==="hug"){const yy=36; r(ink,x+(right?0:-5),yy,10,6);r(cloth,x+(right?1:-4),yy+1,7,4);r(light,x+flip*5,yy+1,5,4);return;}
 const y=35+(phase===1?(right?2:-1):phase===3?(right?-1:2):0);r(ink,x,y,6,14);r(cloth,x+1,y+1,4,9);r(clothHi,x+2,y+2,1,7);r(skin,x+1,y+10,4,4);};
 arm(false);arm(true);
 // head outline and low bun
 if(back){shape(hair,[[14,8],[19,4],[29,4],[34,8],[36,15],[35,25],[30,31],[18,31],[13,25],[12,15]]);r(hairHi,15,10,3,14);r(hairHi,19,6,8,2);r(ink,19,24,12,9);r(hair,20,25,10,7);r(hairHi,22,26,5,2);}
 else if(side){shape(ink,[[15,9],[21,5],[30,6],[35,11],[36,19],[34,24],[30,30],[21,31],[15,26],[13,19]]);r(hair,10,19,8,10);r(hairHi,11,20,5,2);shape(skin,[[24,10],[31,10],[34,14],[34,19],[37,21],[34,23],[32,28],[25,30],[20,26],[20,17]]);shape(light,[[25,12],[31,12],[33,16],[32,21],[34,22],[30,27],[25,28],[23,25],[23,16]]);shape(hair,[[14,11],[19,6],[29,6],[34,10],[31,13],[23,13],[19,22],[16,24]]);r(hairHi,18,9,9,2);r(ink,29,17,4,1);r("#332b2d",31,19,2,1);r("#803f45",30,25,4,2);r("#f7e2d8",31,25,2,1);r("#d4b875",21,23,2,2);}
 else {shape(ink,[[14,8],[19,4],[29,4],[34,8],[36,14],[35,24],[31,29],[27,32],[21,32],[16,28],[12,23],[12,14]]);r(hair,31,20,8,10);r(hairHi,34,21,3,2);shape(skin,[[15,11],[20,8],[28,8],[33,11],[34,22],[30,28],[26,30],[22,30],[17,26],[14,20]]);shape(light,[[18,12],[27,10],[31,13],[32,21],[28,27],[24,29],[19,26],[16,20]]);shape(hair,[[13,11],[17,6],[22,5],[29,5],[34,9],[35,15],[31,12],[27,9],[21,10],[16,15],[14,20]]);r(hairHi,18,8,7,1);r(hairHi,25,7,5,1);r("#66433e",17,16,6,1);r("#66433e",26,16,6,1);r(ink,17,19,5,1);r(ink,26,19,5,1);r(ink,19,20,2,1);r(ink,28,20,2,1);r("#c67d70",16,22,4,2);r("#c67d70",29,22,3,2);r(shadow,24,21,1,2);shape("#793f45",[[20,24],[29,24],[27,27],[23,27]]);r("#f5e5d5",22,24,5,1);r("#d4b875",14,24,2,2);r("#d4b875",33,24,2,2);}
 // Telefone claro na mão, como na fotografia. Apenas no repouso, para liberar as animações sociais.
 if(pose==="stand"&&!moving&&!back){const px=side?32:33,py=side?20:19;r(ink,px,py,6,12);r("#e4e1d9",px+1,py+1,4,10);r("#46515a",px+2,py+2,2,2);r(shadow,px-1,py+9,4,5);r(light,px,py+9,3,4);}
 cache.set(key,image);return image;
}
export function paintSDR(ctx:CanvasRenderingContext2D,dir:Dir,moving:boolean,pose:Pose,time:number,x:number,y:number,scale:number,travel?:number,running=false){
 const phase=pose==="wave"?Math.floor(time/160)%4:moving&&pose==="stand"?Math.floor((travel??time/9)/(running?13:10))%4:0;
 const img=frame(dir,pose,phase,moving);ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(img,Math.round(x-24*scale),Math.round(y-64*scale),48*scale,64*scale);ctx.restore();
}
