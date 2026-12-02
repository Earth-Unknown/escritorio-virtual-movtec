import { type Zone, BUILDING_RIGHT, BUILDING_BOTTOM, COLS, FLOOR, ROWS, TILE, WORLD_H, WORLD_W, type Floor } from "./world";

const colors: Record<Floor, [string,string,string]> = {
  deck:["#b39878","#907459","#d1b391"],
  grass:["#78944f","#4e703d","#a4b96a"],gardenPath:["#c8a77b","#ae895e","#e5c797"],
  asphalt:["#505863","#454d58","#69717a"],sidewalk:["#c3c4ba","#a5a99f","#dedfd5"],soil:["#9b7758","#795a40","#bd9470"],
  wood:["#c6af91","#b7a083","#d7c1a6"],darkWood:["#aa907a","#987e68","#bda48d"],
  carpet:["#a0a7ac","#939ba1","#b0b7bb"],carpetBlue:["#879ca8","#7d919f","#98aab3"],
  carpetGreen:["#9ba99a","#8d9d8c","#acb9a9"],purple:["#a29fae","#9492a1","#b1aebd"],
  meeting:["#a4b0ad","#939e9d","#b8c2bd"],tile:["#d4d8d2","#b8c2bf","#e4e7e0"],wall:["#5a666e","#414b53","#7a848b"],
};

export function rectangle(ctx: CanvasRenderingContext2D, fill: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function makeRoomFloor() {
  const floor = document.createElement("canvas");
  floor.width = WORLD_W;
  floor.height = WORLD_H;
  const ctx = floor.getContext("2d")!;
  let seed = 75;
  const roll = (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * max);
  };
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const kind = FLOOR[ty][tx];
    const [base, dark, light] = colors[kind];
    const x = tx * TILE, y = ty * TILE;
    const fill = (ink: string, dx: number, dy: number, w: number, h: number) => rectangle(ctx, ink, x + dx, y + dy, w, h);
    fill(base, 0, 0, TILE, TILE);
    if (kind === "wall") {
      // Corte superior contínuo nas divisórias, com rodapé no lado voltado à câmera.
      const horizontal = FLOOR[ty][tx-1] === "wall" || FLOOR[ty][tx+1] === "wall";
      fill("#554b46", 0, 0, TILE, TILE);
      if (horizontal) {
        fill("#958778", 0, 2, TILE, 8);
        fill("#b1a18b", 0, 2, TILE, 2);
        fill("#c0ad91", 0, 11, TILE, 13);
        fill("#8f7966", 0, 23, TILE, 2);
        fill("#695442", 0, 25, TILE, 5);
        if (FLOOR[ty][tx-1] !== "wall") fill("#70533d", 0, 9, 3, 22);
        if (FLOOR[ty][tx+1] !== "wall") fill("#70533d", TILE-3, 9, 3, 22);
      } else {
        fill("#908477", 4, 0, 20, TILE);
        fill("#b6a793", 5, 0, 3, TILE);
        fill("#776858", 23, 0, 4, TILE);
        fill("#5c4d40", 27, 0, 3, TILE);
      }
      continue;
    }
    if(kind==="deck"){for(let row=0;row<32;row+=8){fill(dark,0,row,32,1);fill(light,0,row+1,32,1);if((tx+row/8)%3===0)fill(dark,15,row,1,8);}}
    else if(kind==="asphalt"){
      if(ty===33 && tx%4<2) fill("#dfd2a2",0,30,TILE,2);
      if(ty===34 && tx%4<2) fill("#dfd2a2",0,0,TILE,2);
      if(tx>=72&&tx<=73) for(let i=3;i<32;i+=10) fill("#e5e4da",i,0,5,32);
    } else if(kind==="gardenPath"){
      for(let i=0;i<12;i++){const a=roll(29),b=roll(29);fill(i%3?dark:light,a,b,1+roll(3),1+roll(2));}
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])if(FLOOR[ty+dy]?.[tx+dx]==="grass"){for(let j=0;j<32;j+=2){const d=2+roll(5);if(dx)fill("#78944f",dx<0?0:32-d,j,d,2);else fill("#78944f",j,dy<0?0:32-d,2,d);}}
      // Uneven flagstones with a shaded lip, warm highlights and moss in the joints.
      for(let row=0;row<2;row++)for(let col=0;col<2;col++){
        const sx=col*16+1+roll(3), sy=row*16+2+roll(3);
        const w=10+roll(4),h=8+roll(4);
        const stone=["#b9b3a0","#a7aa96","#c5b69f","#b2aa97"][roll(4)];
        for(let j=0;j<h;j++){
          const bevel=j===0||j===h-1?3:j<3||j>h-3?1:0;
          fill("#8d816b",sx+bevel,sy+j+2,w-bevel*2,1);
          fill(stone,sx+bevel,sy+j,w-bevel*2,1);
        }
        fill("#dbcfb5",sx+3,sy,w-6,1);fill("#cfc5ad",sx+1,sy+2,3,1);
        if(roll(3)===0)fill("#82905b",sx+w-2,sy+h,3,2);
      }
    } else if(kind==="sidewalk"){
      for(let j=0;j<32;j+=8){fill(dark,0,j,32,1);for(let i=(j%16?8:0);i<32;i+=16){fill(dark,i,j,1,8);fill(light,i+1,j+1,13,1);}}
      if(ty===31||ty===36) fill(light,0,ty===31?29:0,32,3);
    } else if(kind==="soil"){
      // Keep each planting spot readable. Adjacent furrows join in a single raised bed.
      fill("#a57350",0,0,32,32);
      for(const sy of [6,16,26]){
        for(let sx=0;sx<TILE;sx+=3){
          const depth=Math.round(Math.sin((x+sx)/6+sy)*1.3);
          const loose=roll(8);
          fill(loose<2?"#a4714c":"#986644",sx,sy+depth-1,Math.min(3,32-sx),3);
          if(loose>2)fill("#80563b",sx,sy+depth,2,1);
          if(loose<5)fill("#bd885d",sx,sy+depth+2,2,1);
        }
      }
      for(let i=0;i<13;i++)fill(i%3?"#996a48":"#bf8c64",roll(31),roll(32),1+roll(2),1);
      if(FLOOR[ty-1]?.[tx]!=="soil")fill("#c69760",0,0,32,2);
      if(FLOOR[ty+1]?.[tx]!=="soil")fill("#634833",1,29,30,3);
    } else if (kind === "grass") {
      for(let by=0;by<TILE;by+=4)for(let bx=0;bx<TILE;bx+=4){
        const d=Math.sin((x+bx)/29)+Math.cos((y+by)/19)+.6*Math.sin((x+y+bx+by)/11);
        const shade=Math.round(3*d);
        fill(`rgb(${120+shade} ${148+shade} ${79+shade})`,bx,by,4,4);
      }
      for(let i=0;i<13;i++){const a=roll(29),b=roll(28);fill(i%3?dark:light,a,b,1+roll(2),1+roll(3));if(i%5===0)fill(light,a+1,b-1,1,3);}
      if(roll(5)===0){const a=4+roll(20),b=6+roll(20);fill("#3e673e",a,b-2,1,5);fill("#d9c6a0",a-1,b-3,3,2);fill(roll(2)?"#f1b9bd":"#f2d88b",a,b-4,2,3);}
      if(tx>66&&roll(4)===0){for(let i=0;i<4;i++){const a=roll(27),b=roll(27);fill("#527a43",a,b,2,4);fill("#a5ba68",a+1,b-1,1,3);}}
    } else if (kind === "wood" || kind === "darkWood") {
      for (let row = 0; row < TILE; row += 8) {
        fill(dark, 0, row, TILE, 1);
        const plank = 76;
        const seam = (plank - (x + ((y+row)/8 % 3)*25) % plank) % plank;
        if (seam < TILE) fill(dark, seam, row, 1, 8);
        if (roll(4) === 0) fill(light, 3 + roll(10), row+2, 6+roll(13), 1);
      }
    } else if (kind === "tile" || kind === "meeting") {
      fill(dark, 0, 0, TILE, 1);
      fill(dark, 0, 0, 1, TILE);
      fill(light, 2, 2, TILE - 3, 1);
    }
    for (let i = 0; i < 3; i++) fill(roll(2) ? "#f8ebe50d" : "#1527330d", roll(30), roll(31), 1 + roll(3), 1);
    if (FLOOR[ty - 1]?.[tx] === "wall") {
      fill("#12192456", 0, 0, TILE, 7);
      fill("#101e3035", 0, 7, TILE, 6);
      fill("#101e301c", 0, 13, TILE, 5);
    }
    if (FLOOR[ty][tx - 1] === "wall") {
      fill("#101e303d", 0, 0, 5, TILE);
      fill("#101e301a", 5, 0, 5, TILE);
    }
  }
  return floor;
}

/** Fachos em coordenadas do piso, sob móveis e pessoas. */
export function makeRoomLight() {
  const layer = document.createElement("canvas");
  layer.width = WORLD_W;
  layer.height = WORLD_H;
  const ctx = layer.getContext("2d")!;
  const windows = [
    { x0: 1, x1: 8, y0: 1, y1: 10, windows: [4, 6.5] },
    { x0: 28, x1: 42, y0: 1, y1: 10, windows: [5.2, 7.5] },
    { x0: 34, x1: 42, y0: 16, y1: 26, windows: [4.6, 6.7] },
  ];
  for (const room of windows) {
    const x = room.x0 * TILE, y = room.y0 * TILE;
    const width = (room.x1 + 1 - room.x0) * TILE, height = (room.y1 + 1 - room.y0) * TILE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
    const ambient = ctx.createLinearGradient(x, y, x + width, y + height);
    ambient.addColorStop(0, "#eed5a420");
    ambient.addColorStop(.48, "#f6deae01");
    ambient.addColorStop(1, "#1a243630");
    ctx.fillStyle = ambient;
    ctx.fillRect(x, y, width, height);
    for (const row of room.windows) {
      const edge = (room.y0 + row - 1) * TILE;
      const daylight = ctx.createLinearGradient(x, edge, x + 150, edge + 76);
      daylight.addColorStop(0, "#ffe4a754");
      daylight.addColorStop(.64, "#ffe0a121");
      daylight.addColorStop(1, "#ffe6ad00");
      ctx.fillStyle = daylight;
      ctx.beginPath();
      ctx.moveTo(x, edge);
      ctx.lineTo(x + 147, edge + 66);
      ctx.lineTo(x + 147, edge + 108);
      ctx.lineTo(x, edge + 43);
      ctx.closePath();
      ctx.fill();
      rectangle(ctx, "#edd6aa", x, edge, 3, 43);
      rectangle(ctx, "#a99369", x + 2, edge + 20, 4, 2);
    }
    ctx.restore();
  }
  return layer;
}

/** Faces verticais das divisórias, recortadas nas entradas e ordenadas com os móveis. */
export function makeWallFaces(zones: Zone[], fixtures: {wallRow: number; x: number; w: number}[]) {
  const faces: { x: number; bottom: number; art: HTMLCanvasElement; side: boolean; elevation: number }[] = [];
  const panels = new Map<string,HTMLCanvasElement>();
  function panel(height: number, side: boolean, window: boolean, picture = 0) {
    const key = [height,side,window,picture].join("/");
    let art = panels.get(key);
    if (art) return art;
    art=document.createElement("canvas");
    art.width=TILE; art.height=height;
    const ctx=art.getContext("2d")!;
    const finish=ctx.createLinearGradient(0,0,0,height);
    finish.addColorStop(0,side ? "#c2bdb6" : "#efe9e1");
    finish.addColorStop(1,side ? "#aea8a1" : "#d2cbc3");
    ctx.fillStyle=finish;
    ctx.fillRect(0,0,TILE,height);
    rectangle(ctx,side ? "#6c6865" : "#8f8983",0,height-5,TILE,5);
    rectangle(ctx,"#b1aaa3",0,height-5,TILE,1);
    if (window) {
      rectangle(ctx,"#827d78",1,10,TILE-2,height-24);
      rectangle(ctx,"#a9c4d1",3,12,TILE-6,height-28);
      rectangle(ctx,"#d0e0e4",3,12,TILE-6,6);
      rectangle(ctx,"#84949d",TILE/2-1,12,2,height-28);
      rectangle(ctx,"#eee8df",0,height-14,TILE,2);
    }
    if (picture) {
      const y = Math.floor(height*.27);
      rectangle(ctx,"#958c80",5,y+2,23,19);
      rectangle(ctx,"#624336",4,y,23,19);
      rectangle(ctx,"#c99e67",5,y+1,21,17);
      rectangle(ctx,"#efe6cc",6,y+2,19,15);
      const palette = picture===1 ? ["#96bacc","#f7d297","#66857e","#455968"]
        : ["#c3acc6","#f1c98e","#a48085","#6b627c"];
      rectangle(ctx,palette[0],7,y+3,17,13);
      rectangle(ctx,palette[1],18,y+5,3,3);
      for(let col=0;col<17;col++) {
        const ridge=5+Math.floor(Math.abs(col-5)*.45);
        rectangle(ctx,palette[2],7+col,y+3+ridge,1,13-ridge);
        const hill=8+Math.floor(Math.abs(col-13)*.3);
        rectangle(ctx,palette[3],7+col,y+3+hill,1,13-hill);
      }
    }
    rectangle(ctx,"#faf5ec",0,0,TILE,1);
    panels.set(key,art);
    return art;
  }
  const drawn = new Set<string>();
  function segment(col:number,row:number,side:boolean,height:number,window=false,picture=0,elevation=0) {
    const key = [col,row,side].join("/");
    if (drawn.has(key)) return;
    drawn.add(key);
    faces.push({ x:(col+(side ? 1 : 0))*TILE, bottom:(row+(side ? 0 : 1))*TILE,
      side, elevation, art:panel(height-elevation,side,window,picture) });
  }
  for (const zone of zones) {
    if (["jardim","jardim-sul","pomar","trilha"].includes(zone.id)) continue;
    for (const row of [zone.y0-1, zone.y1+1]) {
      const height = row===0 ? 80 : 60;
      for(let col=zone.x0-1;col<=zone.x1+1;col++) {
        const solid = FLOOR[row]?.[col]==="wall";
        if (!solid && (col<zone.x0 || col>zone.x1)) continue;
        const mounted = fixtures.some(s=>s.wallRow===row && col<s.x+s.w && col+1>s.x);
        const window = solid && !mounted && row===0 && (col-zone.x0)%4===0;
        const picture = solid && !mounted && !window && (col-zone.x0)%5===1 ? 1+(col+row)%2 : 0;
        segment(col,row,false,height,window,picture,solid ? 0 : height-8);
      }
    }
    for (const col of [zone.x0-1,zone.x1+1]) {
      for(let row=zone.y0;row<=zone.y1+1;row++) {
        if (FLOOR[row]?.[col]!=="wall") continue;
        segment(col,row,true,zone.y0===1 ? 80 : 60,col===0 && row%4===2);
      }
    }
  }
  // Continue the exterior faces past the shared corridor.
  for (const col of [0,BUILDING_RIGHT]) for (let row=1;row<BUILDING_BOTTOM;row++)
    if(FLOOR[row]?.[col]==="wall") segment(col,row,true,60);
  return faces;
}
