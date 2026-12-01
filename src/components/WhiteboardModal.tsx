import { useEffect, useRef, useState } from "react";
import { drawBoardOn } from "../office/engine";
import type { Stroke } from "../office/types";

const COLORS = ["#111827", "#ef4444", "#2563eb", "#16a34a", "#f59e0b", "#a855f7"];
const SIZES = [4, 9, 18];

interface Props {
  name: string;
  strokes: Stroke[];
  onStroke: (s: Stroke) => void;
  onClear: () => void;
  onClose: () => void;
}

/** Quadro branco: desenha junto, em tempo real. */
export function WhiteboardModal({ name, strokes, onStroke, onClear, onClose }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [eraser, setEraser] = useState(false);
  const current = useRef<number[] | null>(null);

  const redraw = () => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const live = current.current ? [{ id: "live", c: eraser ? "#ffffff" : color, w: eraser ? 40 : size, p: current.current }] : [];
    drawBoardOn(ctx, c.width, c.height, [...strokes, ...live]);
  };
  useEffect(redraw);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)];
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal board-modal" onClick={(e) => e.stopPropagation()}>
        <div className="board-head">
          <h3>🖊️ {name}</h3>
          <button className="x" onClick={onClose}>×</button>
        </div>
        <canvas
          ref={ref}
          width={1000}
          height={333}
          className="board-canvas"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            current.current = point(e);
            redraw();
          }}
          onPointerMove={(e) => {
            if (!current.current || current.current.length >= 400) return;
            current.current.push(...point(e));
            redraw();
          }}
          onPointerUp={() => {
            const p = current.current;
            current.current = null;
            if (p) onStroke({ id: crypto.randomUUID(), c: eraser ? "#ffffff" : color, w: eraser ? 40 : size, p });
          }}
        />
        <div className="board-tools">
          {COLORS.map((c) => (
            <button key={c} className={`swatch ${!eraser && c === color ? "sel" : ""}`} style={{ background: c }} onClick={() => { setColor(c); setEraser(false); }} />
          ))}
          {SIZES.map((s) => (
            <button key={s} className={`chip ${!eraser && s === size ? "sel" : ""}`} onClick={() => { setSize(s); setEraser(false); }}>
              <span className="dot-size" style={{ width: s / 1.5 + 2, height: s / 1.5 + 2 }} />
            </button>
          ))}
          <button className={`chip ${eraser ? "sel" : ""}`} onClick={() => setEraser((v) => !v)}>Borracha</button>
          <button className="chip" onClick={() => confirm("Apagar o quadro pra todo mundo?") && onClear()}>🗑️ Limpar</button>
        </div>
        <div className="muted-text small-note">Todo mundo vê o que você desenha, em tempo real. O quadro também aparece na parede.</div>
      </div>
    </div>
  );
}
