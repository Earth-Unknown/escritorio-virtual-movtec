export const YAW = Math.PI * 24 / 180;
export const COS = Math.cos(YAW), SIN = Math.sin(YAW);
export const FLOOR_PITCH = .63;
export const viewDepth = (x: number, y: number) => SIN*x + COS*y;

export function projected(x: number, y: number, z = 0): [number, number] {
  return [COS*x-SIN*y, FLOOR_PITCH*viewDepth(x,y)-z];
}

export function face(ctx: CanvasRenderingContext2D, color: string, corners: [number, number][]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  corners.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fill();
}

export function block(ctx: CanvasRenderingContext2D, x:number, y:number, w:number, d:number, z:number, h:number,
  top:string, front:string, side:string) {
  const a=projected(x,y,z+h), b=projected(x+w,y,z+h), c=projected(x+w,y+d,z+h), e=projected(x,y+d,z+h);
  face(ctx,front,[e,c,projected(x+w,y+d,z),projected(x,y+d,z)]);
  face(ctx,side,[c,b,projected(x+w,y,z),projected(x+w,y+d,z)]);
  face(ctx,top,[a,b,c,e]);
}
