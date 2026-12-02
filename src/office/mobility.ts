import type { Dir, Ride } from "./types";

export const rideSpeed: Record<Ride, number> = { skate: 1.85, patins: 1.66 };

export function paintRide(ctx: CanvasRenderingContext2D, ride: Ride, dir: Dir, x: number, y: number, scale: number, travel: number) {
  const profile = dir === "left" || dir === "right";
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(dir === "left" ? -scale : scale, scale);

  function polygon(color: string, points: [number, number][]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.closePath();
    ctx.fill();
  }

  function wheel(px: number, py: number, color: string, size: number) {
    ctx.fillStyle = "#28232c";
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(px - 1, py - 1, 2, 2);
  }

  if (ride === "skate") {
    ctx.rotate(profile ? .13 : dir === "up" ? -.42 : .42);
    wheel(-10, 1, "#f5cc82", 2.7);
    wheel(10, 1, "#f5cc82", 2.7);
    polygon("#251f2a", [[-16,-7],[-12,-4],[12,-4],[16,-7],[16,-4],[12,0],[-12,0],[-16,-4]]);
    polygon("#d89e5f", [[-16,-6],[-12,-2],[12,-2],[16,-6],[14,-3],[11,-1],[-11,-1]]);
    polygon("#366965", [[-16,-7],[-12,-6],[12,-6],[16,-7],[13,-4],[-13,-4]]);
    ctx.fillStyle="#a4d2b4";
    ctx.fillRect(-6,-5,12,1);
  } else {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * (profile ? 3 : 6), side * Math.round(Math.sin(travel / 14)));
      ctx.rotate(profile ? .09 : side * -.16);
      for (const px of [-4, 0, 4]) wheel(px, 1, "#f2b6bf", 2.1);
      polygon("#273345", [[-6,-2],[-6,-8],[-2,-8],[0,-5],[6,-4],[6,-2]]);
      polygon("#63a5b4", [[-5,-3],[-5,-7],[-2,-7],[0,-4],[5,-4],[5,-3]]);
      ctx.fillStyle="#e1f0e7";
      ctx.fillRect(-4,-6,4,1);
      ctx.restore();
    }
  }
  ctx.restore();
}
