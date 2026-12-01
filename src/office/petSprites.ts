// Reusable, hand-authored pixel atlas. One 48x40 cell for every pose and species.
export type PetKind="capivara"|"gato"|"cachorro"|"coelho";
export type PetPose="idle"|"walk"|"rest"|"sleep";
const cache=new Map<string,HTMLCanvasElement>();
const palettes:Record<PetKind,string[]>={capivara:["#50392e","#825b42","#ac8055","#cda16b","#eed1a1"],gato:["#353239","#67656a","#a4a2a3","#d4d0c8","#f0e6d8"],cachorro:["#624333","#a27448","#cfa266","#edc78a","#f8e4b9"],coelho:["#655b59","#a79b96","#d4c9be","#e9ded4","#fff3e4"]};
function frame(kind:PetKind,pose:PetPose,step:number){
 const key=kind+pose+step;const prev=cache.get(key);if(prev)return prev;
 const image=document.createElement("canvas");image.width=48;image.height=40;
 const c=image.getContext("2d")!,[ink,dark,base,lit,shine]=palettes[kind];
 const rabbit=kind==="coelho",cat=kind==="gato",capy=kind==="capivara";
 const rest=pose==="rest",sleep=pose==="sleep",walk=pose==="walk";
 const r=(color:string,x:number,y:number,w:number,h:number)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);};
 // Stair-stepped ellipses preserve a crisp pixel silhouette instead of soft vector edges.
 const oval=(color:string,x:number,y:number,rx:number,ry:number)=>{for(let row=-ry;row<=ry;row++){const w=Math.floor(Math.sqrt(Math.max(0,1-row*row/(ry*ry)))*rx);r(color,x-w,y+row,w*2+1,1);}};
 const line=(color:string,x:number,y:number,x2:number,y2:number,w=1)=>{const n=Math.max(Math.abs(x2-x),Math.abs(y2-y));for(let i=0;i<=n;i++)r(color,x+(x2-x)*i/Math.max(1,n),y+(y2-y)*i/Math.max(1,n),w,w);};
 oval("#263d3445",24,36,20,3);
 const by=sleep?30:rest?26:capy?23:24,hy=sleep?30:rest?16:capy?18:16;
 if(!capy&&!rabbit){line(ink,9,by,3,by-10,4);line(base,10,by-1,4,by-9,2);line(lit,4,by-10,5,by-13,2);}
 oval(ink,20,by,capy?17:14,sleep?6:9);oval(dark,20,by-1,capy?16:13,sleep?5:8);oval(base,19,by-3,capy?14:11,sleep?4:6);oval(lit,16,by-5,capy?9:7,3);
 if(rabbit)oval(shine,7,by-3,5,4);
 if(!sleep){
  for(let i=0;i<4;i++){const x=10+i*7+(walk?((i+step)%2?2:-1):0),h=rest?4:7+(walk&&(i+step)%2===0?2:0);r(ink,x,by+4,5,h);r(i%2?base:dark,x+1,by+4,3,h-1);r(lit,x+1,by+h+2,4,1);}
 }else{oval(dark,20,34,12,3);oval(lit,19,33,10,2);}
 const hx=capy?34:32;
 oval(ink,hx,hy,capy?10:8,capy?8:8);oval(base,hx,hy-1,capy?9:7,7);oval(lit,hx-2,hy-3,5,4);
 oval(dark,hx+6,hy+3,capy?5:4,4);oval(lit,hx+5,hy+2,capy?4:3,3);
 if(rabbit){for(const ex of [hx-5,hx+1]){oval(ink,ex,hy-11,3,10);oval(lit,ex,hy-12,2,8);r("#d5a2a6",ex,hy-17,1,9);}}
 else if(cat){for(const ex of [hx-5,hx+3]){for(let i=0;i<6;i++){r(ink,ex-i/2,hy-13+i,i+1,1);if(i>1)r("#c99d9e",ex,hy-12+i,1,1);}}}
 else if(capy){oval(ink,hx-5,hy-7,3,3);oval(base,hx-5,hy-7,2,2);oval(dark,hx+2,hy-7,2,3);}
 else{oval(ink,hx-5,hy+1,4,8);oval(dark,hx-5,hy,3,7);oval(base,hx-6,hy-3,2,3);}
 if(sleep)line(ink,hx+1,hy-1,hx+4,hy,1);else{r(ink,hx+2,hy-3,2,3);r("#fdf0d1",hx+2,hy-3,1,1);}
 r(ink,hx+8,hy+1,3,2);
 if(cat){oval(shine,hx+4,hy+4,4,3);r(ink,hx+8,hy+1,2,2);for(let i=0;i<4;i++){line(dark,12+i*4,by-8,13+i*4,by-4,2);}line(dark,hx-1,hy-7,hx,hy-4,2);r("#a55d50",26,hy+7,8,2);r("#e6b567",30,hy+8,3,3);}
 if(kind==="cachorro"&&!sleep){r("#a95b54",hx+5,hy+5,4,3);r("#eda8a3",hx+6,hy+6,2,2);}
 if(capy&&!sleep){for(let i=0;i<5;i++){const a=i*2*Math.PI/5;oval("#df9db1",hx-6+Math.cos(a)*2,hy-9+Math.sin(a)*2,1,1);}r("#f5d38d",hx-6,hy-9,2,2);}
 // Fur clusters are fixed per species; animation never changes the palette.
 for(let i=0;i<21;i++){const x=8+(i*13)%23,y=by-7+(i*7)%11;if((x-20)**2/140+(y-by)**2/60<.8){r(i%3?lit:dark,x,y,1+(i%2),1);}}
 cache.set(key,image);return image;
}
export function petPose(time:number,phase:number):PetPose{const t=(time/1000+phase*7)%24;return t<12?"walk":t<17?"idle":t<21?"rest":"sleep";}
export function paintPet(ctx:CanvasRenderingContext2D,kind:PetKind,pose:PetPose,time:number,x:number,y:number,scale=1,flip=false){
 const img=frame(kind,pose,pose==="walk"?Math.floor(time/170)%2:0);ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(y));ctx.scale(flip?-scale:scale,scale);ctx.drawImage(img,-24,-40);ctx.restore();
}
