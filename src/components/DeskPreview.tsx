import { useEffect, useRef } from "react";
import type { DeskDecor } from "../office/decor";
import { paintDesk, paintDeskChair } from "../office/deskSprite";
import { chairSprite, decorationSprite, waitForSprites } from "../office/pixelSprites";

export function DeskPreview({ decor, executive }: { decor: DeskDecor; executive: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    let mounted = true;
    function paint() {
      if (!mounted || !ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 120, 90);
      ctx.fillStyle = "#17202738";
      ctx.beginPath();
      ctx.ellipse(62,66,35,8,0,0,Math.PI*2);
      ctx.fill();
      paintDesk(ctx, decor, 60, 64, executive);
      paintDeskChair(ctx, decor.chair, 60, 85, executive, decor.color);
    }
    paint();
    void waitForSprites(["monitor","laptop",executive ? "executive-desk" : "desk",
      executive ? "executive-chair" : "office-chair-back", chairSprite(decor.chair),
      ...decor.items.map(decorationSprite)]).then(paint);
    return () => { mounted = false; };
  }, [decor, executive]);
  return <canvas className="shop-preview" ref={ref} width={120} height={90} aria-label="Prévia da sua mesa decorada" />;
}
