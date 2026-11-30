import { useEffect, useRef } from "react";
import { SPRITE_H, SPRITE_W, drawCharacter } from "../office/sprite";
import type { Dir, Look } from "../office/types";

interface Props {
  look: Look;
  /** tamanho do pixel de arte */
  pixel?: number;
  /** gira e anda (pré-visualização) */
  animate?: boolean;
  /** só a cabeça e ombros (lista de pessoas) */
  bust?: boolean;
}

const DIRS: Dir[] = ["down", "right", "up", "left"];

export function AvatarCanvas({ look, pixel = 4, animate = false, bust = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = SPRITE_W * pixel + pixel * 2;
  const h = bust ? 11 * pixel : (SPRITE_H + 3) * pixel;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    const render = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const dir = animate ? DIRS[Math.floor(t / 1400) % 4] : "down";
      const frame = animate ? 1 + (Math.floor(t / 180) % 2) : 0;
      const footY = bust ? (SPRITE_H - 1) * pixel : (SPRITE_H + 2) * pixel;
      drawCharacter(ctx, w / 2, footY, look, dir, frame, pixel);
      if (animate) raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [look, pixel, animate, bust, w, h]);

  return <canvas ref={ref} style={{ width: w, height: h, imageRendering: "pixelated" }} />;
}
