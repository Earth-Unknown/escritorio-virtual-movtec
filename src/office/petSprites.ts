import animalsUrl from "../assets/garden/animais.png?url";

export type PetKind="capivara"|"gato"|"cachorro"|"coelho";
export type PetPose="idle"|"walk"|"rest"|"sleep";
const animals = new Image();
animals.src = animalsUrl;
const rows = {capivara:0,gato:1,cachorro:2,coelho:3,pato:4};

function draw(ctx:CanvasRenderingContext2D,kind:keyof typeof rows,frame:number,x:number,y:number,scale:number,flip:boolean){
 if(!animals.complete || !animals.naturalWidth)return;
 ctx.save();
 ctx.translate(Math.round(x),Math.round(y));
 ctx.scale(flip?-scale:scale,scale);
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(animals,frame*96,rows[kind]*80,96,80,-24,-39,48,40);
 ctx.restore();
}
export function petPose(time:number,phase:number):PetPose{
 const t=(time/1000+phase*7)%24;
 return t<12?"walk":t<17?"idle":t<21?"rest":"sleep";
}
export function paintPet(ctx:CanvasRenderingContext2D,kind:PetKind,pose:PetPose,time:number,x:number,y:number,scale=1,flip=false){
 const frame=pose==="walk"? Math.floor(time/220)%2 : pose==="rest"?2:pose==="sleep"?3:0;
 draw(ctx,kind,frame,x,y,scale,flip);
}
export function paintDuck(ctx:CanvasRenderingContext2D,time:number,x:number,y:number,flip:boolean){
 draw(ctx,"pato",Math.floor(time/650)%2,x,y,.62,flip);
}
