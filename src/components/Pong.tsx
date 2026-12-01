import { useEffect, useRef, useState } from "react";

const WIDTH = 320;
const HEIGHT = 180;
const PADDLE_HALF = 20;
const BALL_RADIUS = 3;
const clampPaddle = (y: number) => Math.min(HEIGHT - PADDLE_HALF - 3, Math.max(PADDLE_HALF + 3, y));

export function Pong({ close }: { close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const aim = useRef(HEIGHT / 2);
  const [score, setScore] = useState([0, 0]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const ball = { x: WIDTH / 2, y: HEIGHT / 2, vx: 125, vy: 55 };
    let computer = HEIGHT / 2;
    let last = performance.now();
    let raf = 0;
    const keys = new Set<string>();
    const down = (e: KeyboardEvent) => keys.add(e.key);
    const up = (e: KeyboardEvent) => keys.delete(e.key);
    const resetKeys = () => keys.clear();

    function tick(t: number) {
      if (!ctx) return;
      const dt = Math.min(.04, (t - last) / 1000);
      last = t;
      const direction = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"));
      aim.current = clampPaddle(aim.current + direction * 230 * dt);
      const target = ball.vx > 0 ? ball.y : HEIGHT / 2;
      computer = clampPaddle(computer + Math.sign(target - computer) * Math.min(Math.abs(target - computer), 86 * dt));

      const previousX = ball.x;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.y <= BALL_RADIUS || ball.y >= HEIGHT - BALL_RADIUS) {
        ball.y = Math.max(BALL_RADIUS, Math.min(HEIGHT - BALL_RADIUS, ball.y));
        ball.vy *= -1;
      }
      const left = ball.vx < 0;
      const edge = left ? 16 + BALL_RADIUS : WIDTH - 16 - BALL_RADIUS;
      const crossed = left ? previousX >= edge && ball.x <= edge : previousX <= edge && ball.x >= edge;
      const paddle = left ? aim.current : computer;
      if (crossed && Math.abs(ball.y - paddle) <= PADDLE_HALF + BALL_RADIUS) {
        ball.x = edge;
        ball.vx = (left ? 1 : -1) * Math.min(235, Math.abs(ball.vx) + 8);
        ball.vy = (ball.y - paddle) * 6;
      }
      if (ball.x < -BALL_RADIUS || ball.x > WIDTH + BALL_RADIUS) {
        const won = ball.x > WIDTH;
        setScore(([you, cpu]) => [you + Number(won), cpu + Number(!won)]);
        Object.assign(ball, { x: WIDTH / 2, y: HEIGHT / 2, vx: won ? -125 : 125, vy: 55 });
      }

      ctx.fillStyle = "#266969";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = "#a4d4bf";
      ctx.strokeRect(2, 2, WIDTH - 4, HEIGHT - 4);
      ctx.fillStyle = "#96c6b9";
      for (let i = 4; i < HEIGHT - 6; i += 10) ctx.fillRect(WIDTH / 2 - 1, i, 2, 5);
      ctx.fillStyle = "#fff2ce";
      ctx.fillRect(Math.round(ball.x) - BALL_RADIUS, Math.round(ball.y) - BALL_RADIUS, 6, 6);
      ctx.fillStyle = "#ffba91";
      ctx.fillRect(10, Math.round(aim.current) - PADDLE_HALF, 6, PADDLE_HALF * 2);
      ctx.fillStyle = "#add8ed";
      ctx.fillRect(WIDTH - 16, Math.round(computer) - PADDLE_HALF, 6, PADDLE_HALF * 2);
      raf = requestAnimationFrame(tick);
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", resetKeys);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", resetKeys);
    };
  }, []);

  return (
    <div className="pong-panel" role="dialog" aria-label="Pingue-pongue">
      <strong>Você {score[0]} × {score[1]} Computador</strong>
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-label="Mesa de pingue-pongue" onPointerMove={e => {
        const r = e.currentTarget.getBoundingClientRect();
        aim.current = clampPaddle((e.clientY - r.top) * HEIGHT / r.height);
      }} />
      <small>Mova a raquete com o dedo, o mouse ou ↑ ↓.</small>
      <button onClick={close}>Sair da partida</button>
    </div>
  );
}
