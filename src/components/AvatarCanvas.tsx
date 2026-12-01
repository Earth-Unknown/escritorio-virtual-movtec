import { useEffect, useRef } from "react";
import type { Dir, Look } from "../office/types";
import { avatarLayerIds, paintCharacter, waitForSprites } from "../office/pixelSprites";

interface Props {
  look: Look;
  detailed?: boolean;
  name?: string;
  pixel?: number;
  animate?: boolean;
  bust?: boolean;
  direction?: Dir;
}

export function AvatarCanvas({ look, name = "", pixel = 4, animate = false, bust = false, direction = "down", detailed = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const width = bust ? 34 : pixel * 26;
  const height = bust ? 34 : pixel * 30;

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let active = true;
    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      paintCharacter(ctx, look, name, direction, animate, "stand",
        t, width / 2, bust ? 76 : height - 5, bust ? 1.26 : height / 68, undefined, false, undefined, detailed);
      if (animate) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    if (!animate) void waitForSprites(avatarLayerIds(look,detailed)).then(() => { if (active) draw(0); });
    return () => { active = false; cancelAnimationFrame(raf); };
  }, [look, name, animate, bust, width, height, direction, detailed]);

  return <canvas ref={ref} width={width} height={height} aria-label="Avatar em pixel art" />;
}
