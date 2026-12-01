import { chairModel, topDetail } from "./furnitureModels";
import { block, COS, FLOOR_PITCH, projected, SIN, viewDepth } from "./officeProjection";
import type { ChairKind, DeskDecor } from "./decor";
import { decorationSprite, prop } from "./pixelSprites";

export function paintDesk(ctx: CanvasRenderingContext2D, decor: DeskDecor, x: number, y: number, executive: boolean) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  // Local origin is the middle of the front edge, at floor level.
  const oak = executive ? "#a87750" : "#d5b99a";
  for (const ly of [-26,-4]) for (const lx of [-27,24])
    block(ctx,lx,ly,3,3,0,19,"#69686b","#504e50","#363739");
  block(ctx,-30,-28,60,28,18,3,oak,executive ? "#7c553d" : "#b3987e","#8b7461");
  ctx.save();
  ctx.transform(COS,SIN*FLOOR_PITCH,-SIN,COS*FLOOR_PITCH,0,-21);
  ctx.fillStyle = "#8c623926";
  for (let row = 0; row < 4; row++) {
    ctx.fillRect(-28 + row % 2 * 5,-25 + row * 6,27 + row * 3,.6);
    ctx.fillRect(13,-23 + row * 6,14,.6);
  }
  ctx.globalAlpha = .63;
  ctx.fillStyle = decor.color;
  ctx.fillRect(-15,-11,30,8);
  ctx.restore();
  const columns = Math.min(2, decor.screens);
  for (let i=0; i<decor.screens; i++) {
    const mx=((i%columns)-(columns-1)/2)*21;
    const bottom=24+(decor.screens>2 && i<2 ? 12 : 0);
    block(ctx,mx-4,-22,8,4,21,1,"#626b72","#444b52","#393d44");
    block(ctx,mx-1,-21,2,2,22,bottom-21,"#6b7278","#484e54","#313943");
    block(ctx,mx-9,-22,18,1.5,bottom,11,"#667078","#26343f","#404b52");
    ctx.save();
    ctx.translate(...projected(mx-8,-20.4,bottom+10));
    ctx.transform(COS,SIN*FLOOR_PITCH,0,1,0,0);
    ctx.fillStyle="#34485c"; ctx.fillRect(0,0,16,9);
    for(let line=0;line<4;line++) {
      ctx.fillStyle=["#87c7c1","#c9a9c1","#d6b782","#9cbed6"][line];
      ctx.fillRect(2+(line%2),1+line*2,5+(line*3+i)%7,.8);
    }
    ctx.restore();
  }
  if(decor.laptop) {
    block(ctx,-7,-12,14,8,21,1,"#a1a8ac","#666f78","#4c5965");
    block(ctx,-7,-13,14,1,22,8,"#606a72","#2e4155","#374959");
    topDetail(ctx,0,-8,22.1,()=>{
      ctx.fillStyle="#475360";
      for(let row=0;row<3;row++) for(let key=0;key<8;key++) ctx.fillRect(-6+key*1.5,-3+row,1,.7);
      ctx.fillStyle="#798693"; ctx.fillRect(-2,.5,4,1.5);
    });
    ctx.save();
    ctx.translate(...projected(-6,-11.9,29));
    ctx.transform(COS,SIN*FLOOR_PITCH,0,1,0,0);
    ctx.fillStyle="#738da6"; ctx.fillRect(0,0,12,6);
    ctx.fillStyle="#adced2"; ctx.fillRect(1,1,9,1);
    ctx.fillStyle="#435c76"; ctx.fillRect(1,3,3,2); ctx.fillRect(5,3,5,2);
    ctx.restore();
  } else if(decor.screens) {
    topDetail(ctx,0,-8,21.2,()=>{
      ctx.fillStyle="#474d55"; ctx.fillRect(-8,-2,15,4);
      ctx.fillStyle="#99a2aa";
      for(let row=0;row<2;row++) for(let key=0;key<7;key++) ctx.fillRect(-7+key*2,-1.5+row*1.5,1.3,1);
      ctx.fillStyle="#565963"; ctx.fillRect(10,-2,2,3);
    });
  }
  const slots=[[-24,-20],[24,-17],[-21,-6],[20,-5],[8,-3]];
  const items=decor.items.map((id,i)=>({id,slot:slots[i]})).filter(item=>item.slot);
  items.sort((a,b)=>viewDepth(a.slot[0],a.slot[1])-viewDepth(b.slot[0],b.slot[1]));
  for(const {id,slot} of items) {
    const [px,py]=projected(slot[0],slot[1],21);
    prop(ctx,decorationSprite(id),px,py,9,11);
  }
  ctx.restore();
}

export function paintDeskChair(ctx: CanvasRenderingContext2D, chair: ChairKind, x: number, y: number, executive: boolean, color: string) {
  ctx.save();
  ctx.translate(x,y);
  chairModel(ctx,"up",chair,chair==="gamer" || chair==="bola" ? color : executive || chair==="executiva" ? "#476253" : "#535c6c");
  ctx.restore();
}
