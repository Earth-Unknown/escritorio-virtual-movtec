import { dirt } from "./dirt";
import { power } from "./power";
import { block, COS, FLOOR_PITCH, projected, SIN } from "./officeProjection";
import { sprite } from "./pixelSprites";
import { shade } from "./look";
import type { ChairKind } from "./decor";
import type { Dir } from "./types";
import type { Furn } from "./world";

type Ctx = CanvasRenderingContext2D;
type Finish = [string,string,string];

function finish(color: string): Finish {
  return [shade(color,17), color, shade(color,-28)];
}

export function topDetail(ctx: Ctx, x: number, y: number, z: number, draw: () => void) {
  ctx.save();
  ctx.translate(...projected(x,y,z));
  ctx.transform(COS,SIN*FLOOR_PITCH,-SIN,COS*FLOOR_PITCH,0,0);
  draw();
  ctx.restore();
}

function mark(ctx: Ctx, color: string, x:number,y:number,w:number,h:number) {
  ctx.fillStyle=color;
  ctx.fillRect(x,y,w,h);
}

// Every model is drawn around its ground centre, with dimensions in world pixels.
export function chairModel(ctx: Ctx, facing: Dir, style: ChairKind | "cafe" | "conference", color: string, backOnly=false) {
  const padding=finish(color);
  const steel=finish("#535961");
  const side=facing==="left" || facing==="right";
  const positive=facing==="up" || facing==="left";
  const high=style==="executiva" || style==="gamer";
  const w=high ? 23 : 21, d=18;
  const backHeight=high ? 22 : 18;
  const bx=side ? (positive ? w/2-2 : -w/2) : -w/2;
  const by=side ? -d/2 : (positive ? d/2-2 : -d/2);
  const back=()=> {
    block(ctx,bx,by,side?3:w,side?d:3,11,backHeight,...padding);
    const seam = finish(shade(color,12));
    block(ctx,bx+.8,by+.6,side?2: w-1.6,side?d-1.2:2,11+backHeight-2,1,...seam);
    if (style === "conference" || high) {
      block(ctx,bx+(side?-.4:2),by+(side?2:-.4),side?3.8:w-4,side?d-4:3.8,14,4,...padding);
    }
    if (style==="gamer") {
      for (const t of [-5,4]) block(ctx,side?bx:t,side?t:by,side?3.4:2,side?2:3.4,15,10,...finish("#ac6753"));
    }
  };
  if (backOnly) {
    if (style !== "bola") back();
    return;
  }
  if(style==="bola") {
    const grad=ctx.createRadialGradient(-4,-15,1,0,-11,12);
    grad.addColorStop(0,shade(color,60)); grad.addColorStop(.6,color); grad.addColorStop(1,shade(color,-42));
    ctx.fillStyle=grad; ctx.beginPath(); ctx.ellipse(0,-10,11,10,0,0,2*Math.PI); ctx.fill(); return;
  }
  if(style==="cafe") {
    for(const y of [-5,4]) for(const x of [-6,5]) block(ctx,x,y,2,2,0,10,...finish("#78593e"));
  } else {
    for(const [x,y] of [[0,-7],[-7,0],[7,0],[0,7]]) {
      block(ctx,Math.min(0,x)-1,Math.min(0,y)-1,Math.abs(x)+2,Math.abs(y)+2,2,1,...steel);
      block(ctx,x-1,y-1,3,2,0,3,...finish("#373941"));
    }
    block(ctx,-2,-2,4,4,3,8,...steel);
  }
  if(!positive) back();
  block(ctx,-w/2,-d/2,w,d,9,4,...padding);
  if(high || style==="conference") {
    for(const s of [-1,1]){
      const x=side ? -3 : s*(w/2+1), y=side ? s*(d/2+1) : -3;
      block(ctx,x,y,2,2,11,5,...steel);
      block(ctx,x-1,y-1,side?8:3,side?3:8,16,2,...padding);
    }
  }
  if(positive) back();
}

/** Mesa fixa do Onboarding: faixa com o nome do treinamento e 4 estações prontas (monitor + teclado). */
function onboardingTop(ctx: Ctx, f:Furn, hw:number, _hd:number, h:number) {
  const accent=f.color||"#4d7cf6";
  const label=(f.id||"").includes("-gem-") ? "GEMINI ENTERPRISE" : "WORKSPACE";
  const spots=[-1,1].flatMap(side=>[-hw*.5,hw*.5].map(lx=>({side,lx})));
  topDetail(ctx,0,0,h+3,()=>{
    mark(ctx,"#00000026",-hw*.66,-2.2,hw*1.32,5);
    mark(ctx,accent,-hw*.66,-2.9,hw*1.32,5);
    mark(ctx,"#ffffff55",-hw*.66,-2.9,hw*1.32,.8);
    ctx.fillStyle="#ffffff"; ctx.font="bold 3.8px sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    ctx.fillText(label,0,-.4,hw*1.26);
    // teclados azuis, como nas mesas de trabalho
    for(const {side,lx} of spots) {
      const ky=side*10.2;
      mark(ctx,"#00000022",lx-8.8,ky-2.6,17.6,5.6);
      mark(ctx,"#79a8d6",lx-8.5,ky-2.8,17,5.2);
      ctx.fillStyle="#3a4048";
      for(let row=0;row<2;row++) for(let key=0;key<7;key++) ctx.fillRect(lx-6.6+key*1.9,ky-1.7+row*1.7,1.4,1.1);
    }
  });
  for(const {side,lx} of spots) {
    const my=side*5.6, bottom=h+7;
    block(ctx,lx-4,my-2,8,4,h+3,1,"#626b72","#444b52","#393d44");
    block(ctx,lx-1,my-1,2,2,h+4,bottom-h-4,"#6b7278","#484e54","#313943");
    block(ctx,lx-9,my-.8,18,1.6,bottom,11,"#667078","#26343f","#404b52");
    if(side>0) {
      // lado de quem senta embaixo: a tela com código aparece pra cadeira de baixo
      ctx.save();
      ctx.translate(...projected(lx-8,my+.9,bottom+10));
      ctx.transform(COS,SIN*FLOOR_PITCH,0,1,0,0);
      ctx.fillStyle="#34485c"; ctx.fillRect(0,0,16,9);
      for(let line=0;line<4;line++) {
        ctx.fillStyle=["#87c7c1","#c9a9c1","#d6b782","#9cbed6"][line];
        ctx.fillRect(2+(line%2),1+line*2,5+(line*3+lx)%7,.8);
      }
      ctx.restore();
    } else {
      // costas do monitor: plaquinha da cor do treinamento
      block(ctx,lx-2.5,my-1,5,.6,bottom+4,3,...finish(accent));
    }
  }
}

function trophy(ctx: Ctx, f:Furn) {
  const gold=finish("#f0bd48"), steel=finish("#c7ccd4"), dark=finish("#2c313b");
  const z=39;
  ctx.save();
  ctx.translate(-7,0); // fica em cima da prateleira, não no meio do tile
  if(f.id==="cup") {
    block(ctx,-3.5,-3.5,7,7,z,2,...dark);
    block(ctx,-1,-1,2,2,z+2,4,...gold);
    block(ctx,-3.5,-3.5,7,7,z+6,5,...gold);
    block(ctx,-4.5,-1,1,2,z+7,3,...gold); block(ctx,3.5,-1,1,2,z+7,3,...gold);
  } else if(f.id==="totem") {
    // pilha de blocos coloridos (peça de mesa), nas cores da parceria
    const cols=["#3d6fe0","#e0463b","#f4b82e","#2f9c5a"];
    block(ctx,-4,-4,8,8,z,1.5,...steel);
    cols.forEach((c,i)=>block(ctx,-3+(i%2)*.8,-3,6,6,z+1.5+i*3.2,3,...finish(c)));
  } else {
    // placa "Partner Premier": painel escuro com aro colorido
    block(ctx,-5.5,-3,11,5,z,1.6,...steel);
    block(ctx,-5,-.8,10,1.6,z+1.6,11,...dark);
    const cols=["#3d6fe0","#e0463b","#f4b82e","#2f9c5a"];
    cols.forEach((c,i)=>block(ctx,-3.6+i*1.9,.9,1.6,.5,z+6.5,1.6,...finish(c)));
    block(ctx,-3.8,.9,7.6,.5,z+3,1.4,...finish("#9fd8ff"));
  }
  ctx.restore();
}

function pool(ctx: Ctx, w:number, d:number) {
  const hw=w/2-1, hd=d/2-1, h=26;
  for(const [x,y] of [[-hw+4,-hd+4],[hw-8,-hd+4],[-hw+4,hd-8],[hw-8,hd-8]] as const) block(ctx,x,y,4,4,0,h,...finish("#3a2a1e"));
  block(ctx,-hw,-hd,2*hw,2*hd,h,5,...finish("#5a3a24"));
  topDetail(ctx,0,0,h+5,()=>{
    mark(ctx,"#1d7a4a",-hw+4,-hd+4,2*hw-8,2*hd-8);
    mark(ctx,"#25915a",-hw+5,-hd+5,2*hw-10,1);
    for(const [x,y] of [[-hw+2,-hd+2],[-2,-hd+1.5],[hw-6,-hd+2],[-hw+2,hd-6],[-2,hd-5.5],[hw-6,hd-6]] as const) mark(ctx,"#0b0b10",x,y,4,4);
    const cols=["#f5c518","#2b59d1","#d63a2f","#6b3fa0","#f07b1a","#1e9b4a","#8c2b2b","#111111"];
    let k=0; const bx=hw*.35;
    for(let c=0;c<4;c++) for(let r=0;r<=c;r++) mark(ctx,cols[k++%cols.length],bx+c*2.6,-c*1.3+r*2.6,2,2);
    mark(ctx,"#ffffff",-hw*.45,0,2,2);
  });
}

function table(ctx: Ctx, f:Furn,w:number,d:number,executive:boolean) {
  const pong=f.kind==="pingpong", meeting=f.kind==="meetingTable", coffee=f.kind==="coffeeTable"||f.kind==="gameTable", onb=f.kind==="onbTable";
  const h=coffee ? 16 : 27;
  const wood=executive ? "#a07050" : "#be936d";
  const top=finish(pong ? "#388880" : wood);
  const hw=w/2-2, hd=d/2-2;
  for(const y of [-hd+3,hd-5]) for(const x of [-hw+5,hw-8])
    block(ctx,x,y,3,3,0,h,...finish(pong ? "#435361" : "#76624e"));
  const original = meeting && sprite(executive ? "executive-conference-table" : "conference-table");
  if (original) {
    const surface = executive ? 59 : 86;
    for (const z of [h, h+3]) topDetail(ctx,0,0,z,()=>{
      ctx.drawImage(original,0,0,original.width,surface,-hw,-hd,2*hw,2*hd);
    });
    return;
  }
  block(ctx,-hw,-hd,2*hw,2*hd,h,3,...top);
  if(onb) { onboardingTop(ctx,f,hw,hd,h); return; }
  topDetail(ctx,0,0,h+3,()=>{
    if(pong) {
      for(const y of [-hd+1,0,hd-2]) mark(ctx,"#eee7cb",-hw+1,y,2*hw-2,1);
      for(const x of [-hw+1,hw-2]) mark(ctx,"#eee7cb",x,-hd+1,1,2*hd-2);
    } else if(f.kind==="gameTable") {
      if(f.game==="chess") {
        const n=8, cell=Math.floor((2*hw-4)/n), o=-cell*n/2;
        for(let r=0;r<n;r++) for(let c=0;c<n;c++) mark(ctx,(r+c)%2?"#5b3a29":"#ecd9b0",o+c*cell,o+r*cell,cell,cell);
      } else {
        const a=2*hw-8, o=-a/2;
        mark(ctx,"#f4ead0",o,o,a,a);
        for(const t of [1,2]) { mark(ctx,"#4a3426",o+a*t/3-.5,o,1,a); mark(ctx,"#4a3426",o,o+a*t/3-.5,a,1); }
        mark(ctx,"#d9534f",o+1,o+1,3,3); mark(ctx,"#3b82f6",o+a/3+3,o+a/3+3,3,3);
      }
    } else {
      for(let y=-hd+2;y<hd-1;y+=5) mark(ctx,"#62452922",-hw+2,y,2*hw-4,.6);
      if(meeting) {
        mark(ctx,"#6d5246",-14,-3,28,6);
        mark(ctx,"#403f43",-12,-2,24,4);
        for (let slot=-10;slot<9;slot+=3) mark(ctx,"#76777b",slot,-1,1,2);
        mark(ctx,"#8dc6b6",9,0,2,1);
        for(const x of [-hw*.25, hw*.25]) {
          mark(ctx,"#78664f",x,hd*.38,8,6);
          mark(ctx,"#e4d9be",x+1,hd*.38,7,5);
          mark(ctx,"#b6ae9c",x+2,hd*.38+2,4,.6);
          mark(ctx,"#494d55",x+9,hd*.38,1,5);
        }
        for(const x of [-hw*.6,hw*.6]) for(const y of [-hd*.55,hd*.55]) {
          mark(ctx,"#525661",x-5,y-3,10,6);
          mark(ctx,"#8faab5",x-4,y-2,8,4);
          mark(ctx,"#bcd1d6",x-3,y-1,4,.7);
        }
      } else {
        mark(ctx,"#e9d6ad",-5,-3,10,6);
        mark(ctx,"#b68b62",-3,-2,6,1);
      }
    }
  });
  if(pong) {
    block(ctx,-.6,-hd-1,1.2,2*hd+2,h+3,6,...finish("#54716f"));
    block(ctx,-.7,-hd-1,1.4,2*hd+2,h+9,.8,...finish("#edeada"));
  }
}

export function solidFurniture(ctx:Ctx,f:Furn,w:number,d:number,executive:boolean,backOnly=false) {
  if(f.kind==="cone") {
    block(ctx,-6,-6,12,12,0,2,...finish("#2d2f33"));
    block(ctx,-4.5,-4.5,9,9,2,4,...finish("#f2661d"));
    block(ctx,-3.5,-3.5,7,7,6,3,...finish("#f4f4ee"));
    block(ctx,-2.5,-2.5,5,5,9,4,...finish("#f2661d"));
    block(ctx,-1.5,-1.5,3,3,13,2,...finish("#f2661d"));
    return;
  }
  if(f.kind==="tape") {
    // faixa zebrada esticada entre dois postes
    const horiz=f.w>=f.h, len=(horiz?w:d)-8, start=-len/2;
    const pole=[finish("#44474f")] as const;
    for(const e of [-len/2,len/2]) {
      if(horiz) block(ctx,e-1.5,-1.5,3,3,0,27,...pole[0]); else block(ctx,-1.5,e-1.5,3,3,0,27,...pole[0]);
    }
    const seg=5;
    for(const z of [15,22]) {
      for(let i=0,pos=0;pos<len;i++,pos+=seg) {
        const l=Math.min(seg,len-pos);
        const col=finish(i%2?"#1c1c1c":"#f7c600");
        if(horiz) block(ctx,start+pos,-.6,l,1.2,z,3.2,...col); else block(ctx,-.6,start+pos,1.2,l,z,3.2,...col);
      }
    }
    return;
  }
  if(f.kind==="trophy") { trophy(ctx,f); return; }
  if(f.kind==="piano") {
    // piano de cauda, teclado virado pra baixo (pra quem toca de frente pro piano)
    // piano vertical (cabe sem atrapalhar a TV), teclado virado pra baixo
    const hw=w/2-2, hd=d/2-2, black=finish("#1d1d26"), gloss=finish("#2c2c3a");
    block(ctx,-hw,-hd,2*hw,hd+3,0,38,...gloss);
    block(ctx,-hw+3,hd-5,3,3,0,17,...black); block(ctx,hw-6,hd-5,3,3,0,17,...black);
    block(ctx,-hw+1,hd-7,2*hw-2,8,17,4,...black);
    topDetail(ctx,0,0,21.1,()=>{
      const n=14, kw=(2*hw-6)/n;
      mark(ctx,"#f4f1e8",-hw+3,hd-6.5,2*hw-6,5.5);
      for(let k=1;k<n;k++) mark(ctx,"#c9c5b8",-hw+3+k*kw,hd-6.5,.4,5.5);
      for(let k=0;k<n-1;k++) if(k%7!==2&&k%7!==6) mark(ctx,"#16161c",-hw+3+(k+.65)*kw,hd-6.5,kw*.7,3.4);
    });
    return;
  }
  if(f.kind==="guitar") {
    // violão no suporte
    block(ctx,-5,-4,10,8,0,1.5,...finish("#2b2f38"));
    block(ctx,-4.5,-.5,1,1,1.5,10,...finish("#2b2f38")); block(ctx,3.5,-.5,1,1,1.5,10,...finish("#2b2f38"));
    block(ctx,-5.5,-2.2,11,4.4,5,9,...finish("#d08a3e"));
    block(ctx,-4,-2.2,8,4.4,14,6,...finish("#d08a3e"));
    block(ctx,-1.1,-1,2.2,2,20,22,...finish("#3b2a1e"));
    block(ctx,-2,-1.3,4,2.6,42,6,...finish("#2b2f38"));
    block(ctx,-2,2.3,4,.6,11,.1,...finish("#1a1208"));
    return;
  }
  if(f.kind==="petBed") {
    const dog=f.id==="dog", fur=dog?"#8b5a3c":"#e08a3c", dark=dog?"#5e3a24":"#b86a22";
    block(ctx,-12,-12,24,24,0,5,...finish(dog?"#5b7fb8":"#c46a8c"));
    block(ctx,-9.5,-9.5,19,19,5,1.2,...finish("#f1e6d4"));
    if(dog) {
      block(ctx,-6,-3,12,8,6,6,...finish(fur));
      block(ctx,-3,-8,7,6,7,6,...finish(fur));
      block(ctx,-5,-7,2.5,4,8,5,...finish(dark)); block(ctx,3,-7,2.5,4,8,5,...finish(dark));
      block(ctx,-1,-10,3,2,8,2,...finish("#1d1d26"));
    } else {
      block(ctx,-5,-2,10,7,6,5,...finish(fur));
      block(ctx,-3,-6,6,5,7,5,...finish(fur));
      block(ctx,-3,-6.5,2,1.5,12,2.5,...finish(dark)); block(ctx,1,-6.5,2,1.5,12,2.5,...finish(dark));
      block(ctx,4,2,6,2,6,2,...finish(dark));
    }
    return;
  }
  if(f.kind==="petBowl") {
    block(ctx,-6,-4,12,8,0,3,...finish(f.color||"#4d7cf6"));
    block(ctx,-4.5,-2.8,9,5.6,3,.6,...finish("#d9dde3"));
    block(ctx,-3.5,-1.8,7,3.6,3.4,.5,...finish("#b98a55"));
    return;
  }
  if(f.kind==="cloudConsole") {
    // Central Cloud: painel com nuvem azul (vira alerta vermelho na queda de energia)
    const hw=Math.min(w*.44,28), hd=11, h=50, out=power.out;
    block(ctx,-hw+1,-hd+1,hw*2-2,hd*2-2,0,2,...finish("#54565a"));
    block(ctx,-hw,-hd,hw*2,hd*2,2,h,...finish("#1b2a4a"));
    ctx.save();
    ctx.translate(...projected(-hw,hd,h+2));
    ctx.transform(COS,SIN*FLOOR_PITCH,0,1,0,0);
    const W=2*hw;
    mark(ctx,out?"#2b0e12":"#0c2a55",3,3,W-6,30);
    ctx.fillStyle=out?"#ef4444":"#8fd0ff";
    for(const [cx,cy,r] of [[W/2-7,20,5],[W/2,16,7],[W/2+8,20,5]] as const){ ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill(); }
    ctx.fillRect(W/2-12,20,24,5);
    if(out){ ctx.fillStyle="#2b0e12"; ctx.fillRect(W/2-1,12,2,8); ctx.fillRect(W/2-1,22,2,2); }
    const blink=Math.floor(performance.now()/(out?350:900))%2===0;
    for(let i=0;i<4;i++) mark(ctx,i===0&&out&&!blink?"#3b0d10":(out&&i<2?"#ef4444":"#3ddc84"),4+i*5,38,3,2);
    mark(ctx,"#273a63",W-14,37,10,4);
    ctx.restore();
    return;
  }
  if(f.kind==="bin") {
    const full=dirt[f.id==="bin-copa"?"copa":"banheiro"];
    block(ctx,-6,-6,12,12,0,15,...finish("#6b7280"));
    block(ctx,-5,-5,10,10,15,1,...finish("#4b5563"));
    if(full) {
      block(ctx,-4.5,-4,5,5,15,6,...finish("#e5dccb"));
      block(ctx,-.5,-1,5,5,15,9,...finish("#b8c48a"));
      block(ctx,-3,0,4,4,15,12,...finish("#d9d2c0"));
      block(ctx,1,-4,3,3,15,5,...finish("#c9a46a"));
    }
    return;
  }
  if(f.kind==="toilet") {
    // vaso: caixa acoplada atrás (parede ao norte), bacia e tampa
    const white=finish("#f3f4f6"), shade=finish("#d9dde3"), lid=finish("#e8ebf0");
    block(ctx,-5,-w/2+1.5,10,4,0,14,...shade);
    block(ctx,-6.5,-w/2+1,13,5,14,12,...white);
    block(ctx,-1,-w/2+.5,2,1.5,26,2,...finish("#9aa3ad"));
    block(ctx,-6,-3.5,12,10,0,10,...white);
    block(ctx,-7,-3,14,11,10,5,...white);
    block(ctx,-5,-1.5,10,8,15,1.5,...lid);
    if(dirt.banheiro) {
      block(ctx,-3.5,.5,3,3,16.5,.3,...finish("#8a5a1f")); block(ctx,1,2.5,2.5,2,16.5,.3,...finish("#b88a1c"));
      block(ctx,-6,3,2,2,10,.3,...finish("#7a5a28")); block(ctx,4,5,2,2,14.8,.3,...finish("#8a5a1f"));
    }
    return;
  }
  if(f.kind==="sink") {
    // pia com pedestal e espelho na parede
    const white=finish("#f3f4f6"), shade=finish("#d9dde3");
    block(ctx,-3,-w/2+3,6,6,0,18,...shade);
    block(ctx,-7,-w/2+1.5,14,12,18,5,...white);
    block(ctx,-5,-w/2+3,10,9,23,.8,...finish("#aebfce"));
    block(ctx,-1,-w/2+1.5,2,2,23,6,...finish("#8d97a3"));
    block(ctx,-7,-w/2+.2,14,.8,36,26,...finish("#b8c0c8"));
    block(ctx,-6,-w/2+1,12,.5,38,22,...finish("#bfe3f2"));
    return;
  }
  if(f.kind==="mic") {
    // pedestal de karaokê: base redonda, haste e microfone
    block(ctx,-7,-7,14,14,0,2,...finish("#2b2f38"));
    block(ctx,-1,-1,2,2,2,36,...finish("#aeb4bd"));
    block(ctx,-2.5,-2.5,5,5,38,3,...finish("#2b2f38"));
    block(ctx,-2.2,-2.2,4.4,4.4,41,5,...finish("#d9534f"));
    block(ctx,-4,-1.5,8,3,32,1.5,...finish("#aeb4bd"));
    return;
  }
  if(f.kind==="sofa") {
    const hw=w/2-2, hd=d/2-2, cloth=finish(f.color || "#aa7361");
    const back=()=>block(ctx,-hw,f.facing==="up"?hd-4:-hd,hw*2,5,9,17,...cloth);
    if (backOnly) { back(); return; }
    block(ctx,-hw+3,-hd+3,2*hw-6,2*hd-6,0,4,...finish("#56473d"));
    block(ctx,-hw,-hd,hw*2,hd*2,4,7,...cloth);
    if(f.facing!=="up") back();
    const cw=(hw*2-8)/3;
    for(let i=0;i<3;i++) block(ctx,-hw+4+i*cw,-hd+3,cw-1,hd*2-6,10,4,...finish(shade(cloth[1],12)));
    for(const x of [-hw,hw-5]) block(ctx,x,-hd,5,hd*2,9,9,...cloth);
    if(f.facing==="up") back();
    return;
  }
  if(f.kind==="pool") { pool(ctx,w,d); return; }
  if(["meetingTable","coffeeTable","cafeTable","pingpong","gameTable","onbTable"].includes(f.kind)) {
    table(ctx,f,w,d,executive); return;
  }
  const server=f.kind==="server", fridge=f.kind==="fridge", arcade=f.kind==="arcade", cooler=f.kind==="cooler", speaker=f.kind==="speaker";
  const hw=Math.min(w*.44,server?18:fridge?15:arcade?14:cooler?9:speaker?11:w/2), hd=Math.min(d*.43,12);
  const h=server?62:fridge?67:arcade?39:cooler?29:speaker?72:24;
  const shell=finish(speaker?"#1d1a38":server||arcade?"#3c4856":fridge||cooler?"#c1c4c1":"#a07c59");
  block(ctx,-hw+1,-hd+1,hw*2-2,hd*2-2,0,2,...finish("#54565a"));
  block(ctx,-hw,-hd,hw*2,hd*2,2,h,...shell);
  ctx.save();
  ctx.translate(...projected(-hw,hd,h+2));
  ctx.transform(COS,SIN*FLOOR_PITCH,0,1,0,0);
  const facade = sprite(f.kind);
  if (facade && fridge) {
    ctx.drawImage(facade,2,6,43,67,0,0,2*hw,h);
  } else if (facade && (server || f.kind === "cabinet")) {
    // Rectify the illustrated front before projecting it onto the cabinet.
    const [left, upper, width, span, drop] = server ? [2,15,33,52,4] : [3,19,74,40,10];
    ctx.save();
    ctx.beginPath(); ctx.rect(0,0,2*hw,h); ctx.clip();
    ctx.scale(2*hw/width,h/span);
    ctx.transform(1,-drop/width,0,1,0,0);
    ctx.drawImage(facade,-left,-upper);
    ctx.restore();
  } else if(speaker) {
    const cx=hw, rw=2*hw;
    for(const [cy,r] of [[h*.2,rw*.2],[h*.52,rw*.36],[h*.84,rw*.24]] as const) {
      ctx.fillStyle="#0a0818"; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle="#7c5cff"; ctx.lineWidth=1.2; ctx.stroke();
      ctx.fillStyle="#4b3a9e"; ctx.beginPath(); ctx.arc(cx,cy,r*.4,0,Math.PI*2); ctx.fill();
    }
  } else if(server) {
    for(let y=3;y<h-4;y+=6) {
      mark(ctx,"#262e37",2,y,2*hw-4,5);
      for(let vent=4;vent<hw;vent+=2) mark(ctx,"#72818a",vent,y+1,1,3);
      mark(ctx,"#131e29",hw+1,y+1,6,2);
      mark(ctx,"#c89054",2*hw-9,y+2,1,1);
      mark(ctx,"#70cbb8",2*hw-6,y+2,2,1);
    }
  } else if(fridge){
    mark(ctx,"#e2e5de",1,1,1,h-3);
    mark(ctx,"#737e82",0,17,2*hw,1);
    mark(ctx,"#354851",2*hw-11,4,8,5);
    mark(ctx,"#83c5bc",2*hw-10,5,4,1);
    for(let x=3;x<2*hw-3;x+=3) mark(ctx,"#929d9d",x,h-3,2,1);
    for(const y of [7,20]) mark(ctx,"#60696d",3,y,2,7);
  } else if(arcade || cooler){
    mark(ctx,"#273640",2,5,hw*2-4,h*.48);
    mark(ctx,arcade?"#779bb7":"#96b7c2",4,7,hw*2-8,h*.28);
    mark(ctx,arcade?"#d0ae73":"#c8d5dc",5,h*.66,hw*1.2,2);
  } else {
    for(let y=2;y<h-2;y+=8){
      mark(ctx,"#806146",1,y,2*hw-2,1);
      mark(ctx,"#debf96",hw-3,y+3,6,1);
    }
  }
  ctx.restore();
  if(cooler) block(ctx,-6,-6,12,12,h+2,12,...finish("#86bfce"));
}
