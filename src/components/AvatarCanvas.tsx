import { useEffect, useMemo, useRef } from "react";
import type { Look } from "../office/types";
import { avatarThumb, renderAvatar } from "../three/preview";

interface Props {
  look: Look;
  /** tamanho (escala) */
  pixel?: number;
  /** gira e anda (pré-visualização do editor) */
  animate?: boolean;
  /** só rosto e ombros (lista de pessoas) */
  bust?: boolean;
}

/** Bonequinho 3D fora do mapa: girando no editor ou miniatura na lista. */
export function AvatarCanvas({ look, pixel = 4, animate = false, bust = false }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = bust ? 34 : pixel * 26;
  const h = bust ? 34 : pixel * 34;
  const thumb = useMemo(() => (bust ? avatarThumb(look) : ""), [bust, look]);

  useEffect(() => {
    if (bust) return;
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    let raf = 0;
    const draw = (t: number) => {
      renderAvatar(canvas, look, { angle: animate ? Math.sin(t / 1400) * 1.2 : 0.4, t, moving: animate && Math.floor(t / 2800) % 2 === 1, bust: false });
      if (animate) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [look, animate, bust, w, h]);

  if (bust) return <img src={thumb} width={w} height={h} alt="" style={{ borderRadius: 8 }} />;
  return <canvas ref={ref} style={{ width: w, height: h }} />;
}
