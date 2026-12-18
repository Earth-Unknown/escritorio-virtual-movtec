import { useEffect, useRef, useState } from "react";
import type { BoardGameUi } from "../office/types";

/** Sinuca (bola 8 simplificada) 1 contra 1. Quem convida joga com as lisas (1–7) e começa; o outro, com as listradas (9–15). */
const W = 560, H = 280, R = 9, PAD = 20;
const PR = 16; // raio da caçapa
const POCKETS: [number, number][] = [[0, 0], [W / 2, -3], [W, 0], [0, H], [W / 2, H + 3], [W, H]];
const COLORS = ["#ffffff", "#f5c518", "#2b59d1", "#d63a2f", "#6b3fa0", "#f07b1a", "#1e9b4a", "#8c2b2b", "#111111"];
const STEP = 1 / 120;

interface Ball { x: number; y: number; vx: number; vy: number; in: boolean }
type Side = "A" | "B"; // A = lisas (1–7), quem começa · B = listradas (9–15)
const groupOf = (n: number): Side | "8" | "cue" => n === 0 ? "cue" : n === 8 ? "8" : n < 8 ? "A" : "B";

function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}

function rack(seed: string): Ball[] {
  const rnd = seeded(seed);
  const balls: Ball[] = Array.from({ length: 16 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, in: false }));
  balls[0].x = W * .25; balls[0].y = H / 2;
  const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order: number[] = [];
  let k = 0;
  for (let i = 0; i < 15; i++) order.push(i === 4 ? 8 : rest[k++]); // a 8 no meio do triângulo
  const dx = R * 2 * .87 + .4, dy = R * 2 + .4;
  let idx = 0;
  for (let c = 0; c < 5; c++) for (let r = 0; r <= c; r++) {
    const b = balls[order[idx++]];
    b.x = W * .68 + c * dx; b.y = H / 2 + (r - c / 2) * dy;
  }
  return balls;
}

/** Avança a física um passo. Devolve bolas encaçapadas e a primeira bola tocada pela branca. */
function step(balls: Ball[], out: { pocketed: number[]; first: number }) {
  for (let i = 0; i < 16; i++) {
    const b = balls[i];
    if (b.in) continue;
    b.x += b.vx * STEP; b.y += b.vy * STEP;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 0) {
      const ns = sp * .9895;
      const f = ns < 3 ? 0 : ns / sp;
      b.vx *= f; b.vy *= f;
    }
    for (const [px, py] of POCKETS) {
      if (Math.hypot(b.x - px, b.y - py) < PR) { b.in = true; b.vx = b.vy = 0; out.pocketed.push(i); break; }
    }
    if (b.in) continue;
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * .9; }
    if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * .9; }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * .9; }
    if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy) * .9; }
  }
  for (let i = 0; i < 16; i++) {
    const a = balls[i];
    if (a.in) continue;
    for (let j = i + 1; j < 16; j++) {
      const b = balls[j];
      if (b.in) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= R * 2 || d === 0) continue;
      const nx = dx / d, ny = dy / d, over = (R * 2 - d) / 2;
      a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) {
        const imp = rel * .97;
        a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
        if (out.first < 0 && i === 0) out.first = j;
      }
    }
  }
}
const resting = (balls: Ball[]) => balls.every(b => b.in || Math.hypot(b.vx, b.vy) < 1);

function respawnCue(balls: Ball[]) {
  const c = balls[0];
  c.in = false; c.vx = c.vy = 0; c.y = H / 2;
  for (let x = W * .25; x > R; x -= R) {
    c.x = x;
    if (!balls.some((b, i) => i && !b.in && Math.hypot(b.x - c.x, b.y - c.y) < R * 2.1)) break;
  }
}

export interface PoolProps {
  api: { send: (d: object) => void; listen: (fn: (d: unknown) => void) => () => void; report: (kind: "pool", id: string, w: string, l: string) => void; myName: string };
  game: BoardGameUi | null;
  first: boolean;
  id: string;
  opponent: string;
  onEnd: () => void;
}

export function PoolMatch({ api, game, first, id, opponent, onEnd }: PoolProps) {
  const me: Side = first ? "A" : "B";
  const canvas = useRef<HTMLCanvasElement>(null);
  const balls = useRef<Ball[]>(rack(id));
  const turn = useRef<Side>("A");
  const sim = useRef<{ mine: boolean; pocketed: number[]; first: number } | null>(null);
  const waitEnd = useRef(false);
  const over = useRef<Side | null>(null);
  const aim = useRef<{ x: number; y: number } | null>(null);
  const ended = useRef(false);
  const [, bump] = useState(0);
  const refresh = () => bump(n => n + 1);
  const practice = !game;

  const startShot = (angle: number, power: number, mine: boolean) => {
    const c = balls.current[0];
    if (c.in) return;
    const sp = 120 + power * 880;
    c.vx = Math.cos(angle) * sp; c.vy = Math.sin(angle) * sp;
    sim.current = { mine, pocketed: [], first: -1 };
    waitEnd.current = !mine && !practice;
    refresh();
  };

  const finishShot = () => {
    const s = sim.current;
    if (!s) return;
    sim.current = null;
    const bs = balls.current;
    const shooter = turn.current;
    const scratch = s.pocketed.includes(0);
    if (scratch) respawnCue(bs);
    if (practice) {
      if (bs.slice(1).every(b => b.in)) balls.current = rack(id + Math.random());
      refresh(); return;
    }
    if (!s.mine) { waitEnd.current = true; refresh(); return; } // quem não atirou espera o resultado oficial
    const own = (n: number) => groupOf(n) === shooter;
    const before = bs.filter((b, i) => i && own(i) && (!b.in || s.pocketed.includes(i))).length; // bolas suas em jogo antes da tacada
    const pocketedNow = s.pocketed.filter(n => n !== 0);
    let winner: Side | null = null;
    if (pocketedNow.includes(8)) {
      winner = before === 0 && !scratch ? shooter : shooter === "A" ? "B" : "A";
    }
    let next: Side = shooter;
    if (!winner) {
      const potted = pocketedNow.some(n => own(n));
      if (scratch || !potted) next = shooter === "A" ? "B" : "A";
    }
    turn.current = next;
    if (winner) over.current = winner;
    api.send({ t: "end", balls: bs.map(b => [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, b.in ? 1 : 0]), turn: next, over: winner });
    if (winner) conclude(winner);
    refresh();
  };

  const conclude = (w: Side) => {
    if (ended.current) return;
    ended.current = true;
    if (w === me) api.report("pool", id, api.myName, opponent);
    onEnd();
  };

  useEffect(() => {
    if (!game) return;
    return api.listen((d) => {
      const m = d as { t?: string; a?: number; p?: number; balls?: number[][]; turn?: string; over?: string | null };
      if (m.t === "shot" && typeof m.a === "number" && typeof m.p === "number" && !sim.current && turn.current !== me) {
        startShot(m.a, Math.max(0, Math.min(1, m.p)), false);
      } else if (m.t === "end" && Array.isArray(m.balls) && m.balls.length === 16) {
        sim.current = null; waitEnd.current = false;
        m.balls.forEach((b, i) => { const t = balls.current[i]; t.x = Number(b[0]); t.y = Number(b[1]); t.in = !!b[2]; t.vx = t.vy = 0; });
        turn.current = m.turn === "B" ? "B" : "A";
        if (m.over === "A" || m.over === "B") { over.current = m.over; conclude(m.over); }
        refresh();
      }
    });
  }, [api, game]);

  // laço de simulação + desenho
  useEffect(() => {
    let raf = 0, last = performance.now(), acc = 0;
    const cv = canvas.current!, ctx = cv.getContext("2d")!;
    const draw = () => {
      ctx.clearRect(0, 0, W + PAD * 2, H + PAD * 2);
      ctx.fillStyle = "#4a2f1b"; ctx.fillRect(0, 0, W + PAD * 2, H + PAD * 2);
      ctx.fillStyle = "#6b4527"; ctx.fillRect(3, 3, W + PAD * 2 - 6, H + PAD * 2 - 6);
      ctx.save(); ctx.translate(PAD, PAD);
      ctx.fillStyle = "#1d7a4a"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#ffffff22"; ctx.beginPath(); ctx.moveTo(W * .25, 0); ctx.lineTo(W * .25, H); ctx.stroke();
      for (const [px, py] of POCKETS) { ctx.fillStyle = "#0a0a10"; ctx.beginPath(); ctx.arc(px, py, PR, 0, Math.PI * 2); ctx.fill(); }
      balls.current.forEach((b, i) => {
        if (b.in) return;
        ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, R, 0, Math.PI * 2); ctx.fill();
        const stripe = i > 8;
        ctx.fillStyle = i === 0 ? "#fff" : stripe ? "#f4f4ee" : COLORS[i < 9 ? i : i - 8];
        ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.fill();
        if (stripe) { ctx.save(); ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = COLORS[i - 8]; ctx.fillRect(b.x - R, b.y - 4, R * 2, 8); ctx.restore(); }
        if (i) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#111"; ctx.font = "bold 6px system-ui"; ctx.textAlign = "center"; ctx.fillText(String(i), b.x, b.y + 2.2); }
        ctx.fillStyle = "#ffffff55"; ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 2, 0, Math.PI * 2); ctx.fill();
      });
      const a = aim.current, c = balls.current[0];
      if (a && !c.in) {
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy) || 1;
        const pw = Math.min(1, d / 140);
        ctx.strokeStyle = "#ffffffcc"; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + dx / d * 260, c.y + dy / d * 260); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = "#e9c58a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c.x - dx / d * (R + 4), c.y - dy / d * (R + 4)); ctx.lineTo(c.x - dx / d * (R + 4 + 60 + pw * 50), c.y - dy / d * (R + 4 + 60 + pw * 50)); ctx.stroke(); ctx.lineWidth = 1;
        ctx.fillStyle = pw > .75 ? "#ef4444" : pw > .4 ? "#f59e0b" : "#22c55e"; ctx.fillRect(8, H - 14, 120 * pw, 6);
      }
      ctx.restore();
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      acc += Math.min(.05, (t - last) / 1000); last = t;
      const s = sim.current;
      while (s && acc >= STEP) {
        acc -= STEP;
        const out = { pocketed: [] as number[], first: -1 };
        step(balls.current, out);
        s.pocketed.push(...out.pocketed);
        if (s.first < 0 && out.first >= 0) s.first = out.first;
        if (resting(balls.current)) { finishShot(); break; }
      }
      if (!s) acc = 0;
      draw();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const myTurn = practice || (turn.current === me && !waitEnd.current && !over.current);
  const canShoot = () => myTurn && !sim.current;
  const toLogical = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * (W + PAD * 2) - PAD, y: (e.clientY - r.top) / r.height * (H + PAD * 2) - PAD };
  };
  const down = (e: React.PointerEvent) => { if (!canShoot()) return; (e.target as Element).setPointerCapture?.(e.pointerId); aim.current = toLogical(e); };
  const move = (e: React.PointerEvent) => { if (aim.current) aim.current = toLogical(e); };
  const up = () => {
    const a = aim.current; aim.current = null;
    if (!a || !canShoot()) return;
    const c = balls.current[0], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    if (d < 12) return;
    const angle = Math.atan2(dy, dx), power = Math.min(1, d / 140);
    if (!practice) api.send({ t: "shot", a: angle, p: power });
    startShot(angle, power, true);
  };

  const left = (side: Side) => balls.current.filter((b, i) => i && !b.in && groupOf(i) === side).length;
  const winner = over.current;
  const status = practice ? "Treino livre: puxe pra trás e solte. Sem pontos."
    : winner ? (winner === me ? "🏆 Você ganhou!" : `😬 ${opponent} ganhou`)
    : sim.current || waitEnd.current ? "Bolas rolando…"
    : turn.current === me ? "🎯 Sua vez: puxe pra trás a partir da tela e solte" : `Vez de ${opponent}`;

  return (
    <div className="pool-wrap">
      <canvas ref={canvas} width={W + PAD * 2} height={H + PAD * 2} className="pool-canvas"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { aim.current = null; }} />
      <div className="pool-status">{status}</div>
      {!practice && <div className="pool-score">Você ({me === "A" ? "lisas" : "listradas"}): faltam {left(me)} · {opponent}: faltam {left(me === "A" ? "B" : "A")} · depois, a bola 8</div>}
    </div>
  );
}
