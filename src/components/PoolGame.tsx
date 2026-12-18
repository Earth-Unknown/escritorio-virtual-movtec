import { useEffect, useRef, useState } from "react";
import type { BoardGameUi } from "../office/types";
import { effects, loadSave, settle } from "./poolShop";
import { Coin } from "./PoolShop";

/** Sinuca (bola 8 simplificada) 1 contra 1. Quem convida joga com as lisas (1–7) e começa; o outro, com as listradas (9–15). */
const W = 560, H = 280, R = 9, PAD = 22, CW = W + PAD * 2, CH = H + PAD * 2;
const PR = 16; // raio da caçapa
const POCKETS: [number, number][] = [[0, 0], [W / 2, -3], [W, 0], [0, H], [W / 2, H + 3], [W, H]];
const COLORS = ["#ffffff", "#f5c518", "#2b59d1", "#d63a2f", "#6b3fa0", "#f07b1a", "#1e9b4a", "#8c2b2b", "#111111"];
const STEP = 1 / 120, PULL = 85; // PULL = distância de puxada (px da mesa) para força máxima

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
interface Spin { fx: number; sx: number; dx: number; dy: number }
function step(balls: Ball[], out: { pocketed: number[]; first: number; spin: Spin; hit: number; wall: number }) {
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
    const sp0 = out.spin;
    const wallHit = Math.max(Math.abs(b.vx) * (b.x < R || b.x > W - R ? 1 : 0), Math.abs(b.vy) * (b.y < R || b.y > H - R ? 1 : 0));
    if (wallHit > out.wall) out.wall = wallHit;
    const english = (axis: "x" | "y", sign: number) => { // efeito lateral muda o ângulo de saída na tabela
      if (i !== 0 || !sp0.sx) return;
      const v = Math.abs(axis === "x" ? b.vx : b.vy);
      if (axis === "x") b.vy += sign * sp0.sx * v * .3; else b.vx -= sign * sp0.sx * v * .3;
      sp0.sx *= .6;
    };
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * .9; english("x", 1); }
    if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * .9; english("x", -1); }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * .9; english("y", 1); }
    if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy) * .9; english("y", -1); }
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
        if (rel > out.hit) out.hit = rel;
        a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
        if (out.first < 0 && i === 0) {
          out.first = j;
          const sp = out.spin; // efeito vertical: bola 'segue' (em cima) ou 'puxa' (embaixo)
          a.vx += sp.dx * sp.fx * rel * .75; a.vy += sp.dy * sp.fx * rel * .75;
        }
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

/** Sons sintetizados (sem arquivos): taco, bola x bola, tabela e caçapa. */
let actx: AudioContext | null = null;
const lastAt: Record<string, number> = {};
function tone(kind: string, gapMs: number, f: (a: AudioContext, t: number) => void) {
  try {
    const now = performance.now();
    if (now - (lastAt[kind] || 0) < gapMs) return;
    lastAt[kind] = now;
    actx ??= new AudioContext();
    if (actx.state === "suspended") void actx.resume();
    f(actx, actx.currentTime);
  } catch { /* sem áudio */ }
}
function blip(a: AudioContext, t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = "sine") {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
const sfx = {
  click: (v: number) => tone("click", 25, (a, t) => { const vol = Math.min(.5, .1 + v / 900); blip(a, t, 2600, 1500, .05, vol, "triangle"); blip(a, t, 900, 500, .07, vol * .6); }),
  thud: (v: number) => tone("thud", 60, (a, t) => blip(a, t, 180, 70, .09, Math.min(.4, .08 + v / 1500))),
  pocket: () => tone("pocket", 80, (a, t) => { blip(a, t, 320, 90, .22, .35); blip(a, t + .09, 700, 350, .06, .18, "triangle"); }),
  cue: (p: number) => tone("cue", 50, (a, t) => { blip(a, t, 1800, 900, .04, .25 + p * .25, "square"); blip(a, t, 260, 120, .08, .3 + p * .2); }),
};

export interface PoolProps {
  api: { send: (d: object) => void; listen: (fn: (d: unknown) => void) => () => void; report: (kind: "pool", id: string, w: string, l: string) => void; myName: string };
  game: BoardGameUi | null;
  first: boolean;
  id: string;
  opponent: string;
  onEnd: () => void;
}

const ballBg = (n: number) => {
  const c = COLORS[n < 9 ? n : n - 8];
  return n > 8 ? `linear-gradient(#f4f4ee 28%, ${c} 28% 72%, #f4f4ee 72%)` : c;
};
function Chip({ n, on = true }: { n: number; on?: boolean }) {
  return <span className={`pool-chip${on ? "" : " off"}`} style={on ? { background: ballBg(n) } : undefined}>{on && <i>{n}</i>}</span>;
}
const GROUP: Record<Side, number[]> = { A: [1, 2, 3, 4, 5, 6, 7], B: [9, 10, 11, 12, 13, 14, 15] };

export function PoolMatch({ api, game, first, id, opponent, onEnd }: PoolProps) {
  const me: Side = first ? "A" : "B";
  const opp: Side = me === "A" ? "B" : "A";
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const balls = useRef<Ball[]>(rack(id));
  const turn = useRef<Side>("A");
  const sim = useRef<{ mine: boolean; pocketed: number[]; first: number; spin: Spin } | null>(null);
  const waitEnd = useRef(false);
  const over = useRef<Side | null>(null);
  const aim = useRef<{ x: number; y: number } | null>(null);
  const ended = useRef(false);
  const dim = useRef({ rot: false });
  const fxRef = useRef({ pull: 1, color: "#f0d9a8" });
  const [, bump] = useState(0);
  const refresh = () => bump(n => n + 1);
  const [size, setSize] = useState({ w: 320, h: 400 });
  const [spin, setSpin] = useState({ x: 0, y: 0 }); // posição do ponto de batida na bola branca (-1..1)
  const [banner, setBanner] = useState<{ n: number[]; at: number } | null>(null);
  const [power, setPower] = useState(0);
  const practice = !game;
  const [fxs, setFxs] = useState(() => effects(loadSave(api.myName)));
  const [coins, setCoins] = useState(() => loadSave(api.myName).coins);

  useEffect(() => {
    const el = stage.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2600); return () => clearTimeout(t); }, [banner]);

  fxRef.current = { pull: fxs.pull, color: fxs.color };
  const rot = size.h > size.w * 1.05;
  dim.current.rot = rot;
  const cssW = rot ? Math.min(size.h, size.w * CW / CH) : Math.min(size.w, size.h * CW / CH);
  const cssH = cssW * CH / CW;

  const startShot = (angle: number, pw: number, fx: number, sx: number, mine: boolean, mult = 1) => {
    const c = balls.current[0];
    if (c.in) return;
    const sp = (150 + pw * 1650) * Math.max(.5, Math.min(2, mult));
    const dx = Math.cos(angle), dy = Math.sin(angle);
    c.vx = dx * sp; c.vy = dy * sp;
    sfx.cue(pw);
    sim.current = { mine, pocketed: [], first: -1, spin: { fx: Math.max(-1, Math.min(1, fx)), sx: Math.max(-1, Math.min(1, sx)), dx, dy } };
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
    if (pocketedNow.includes(8)) winner = before === 0 && !scratch ? shooter : shooter === "A" ? "B" : "A";
    let next: Side = shooter;
    if (!winner) {
      const potted = pocketedNow.length > 0; // quem encaçapa qualquer bola joga de novo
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
    if (!practice) {
      const mine = GROUP[me].filter(n => balls.current[n].in).length;
      const r = settle(api.myName, w === me, mine);
      setCoins(r.save.coins); setFxs(effects(r.save));
      setTimeout(() => setMsg(`+${r.gain} moedas (${r.parts.join(" · ")})`), 800);
    }
    onEnd();
  };

  useEffect(() => {
    if (!game) return;
    return api.listen((d) => {
      const m = d as { t?: string; a?: number; p?: number; fx?: number; sx?: number; m?: number; balls?: number[][]; turn?: string; over?: string | null };
      if (m.t === "shot" && typeof m.a === "number" && typeof m.p === "number" && !sim.current && turn.current !== me) {
        startShot(m.a, Math.max(0, Math.min(1, m.p)), Number(m.fx) || 0, Number(m.sx) || 0, false, Number(m.m) || 1);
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
    const diamond = (x: number, y: number) => { ctx.fillStyle = "#e9c36a"; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x + 3, y); ctx.lineTo(x, y + 3); ctx.lineTo(x - 3, y); ctx.fill(); };
    const ball = (b: Ball, i: number) => {
      ctx.fillStyle = "#00000050"; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, R, 0, Math.PI * 2); ctx.fill();
      const stripe = i > 8;
      ctx.fillStyle = i === 0 ? "#fff" : stripe ? "#f4f4ee" : COLORS[i];
      ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.fill();
      if (stripe) { ctx.save(); ctx.beginPath(); ctx.arc(b.x, b.y, R, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = COLORS[i - 8]; ctx.fillRect(b.x - R, b.y - 5, R * 2, 10); ctx.restore(); }
      if (i) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(b.x, b.y, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#111"; ctx.font = "bold 6.5px system-ui"; ctx.textAlign = "center"; ctx.fillText(String(i), b.x, b.y + 2.3); }
      ctx.fillStyle = "#ffffff66"; ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3.5, 2.2, 0, Math.PI * 2); ctx.fill();
    };
    const draw = () => {
      const g = ctx.createLinearGradient(0, 0, 0, CH);
      g.addColorStop(0, "#7a4a28"); g.addColorStop(1, "#4d2d16");
      ctx.fillStyle = g; ctx.fillRect(0, 0, CW, CH);
      ctx.strokeStyle = "#e9c36a55"; ctx.lineWidth = 1; ctx.strokeRect(2.5, 2.5, CW - 5, CH - 5);
      for (const f of [.125, .25, .375, .625, .75, .875]) { diamond(PAD + W * f, PAD / 2); diamond(PAD + W * f, CH - PAD / 2); }
      for (const f of [.25, .5, .75]) { diamond(PAD / 2, PAD + H * f); diamond(CW - PAD / 2, PAD + H * f); }
      ctx.save(); ctx.translate(PAD, PAD);
      const felt = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * .6);
      felt.addColorStop(0, "#2a9a5e"); felt.addColorStop(1, "#16703f");
      ctx.fillStyle = felt; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#ffffff30"; ctx.beginPath(); ctx.moveTo(W * .25, 0); ctx.lineTo(W * .25, H); ctx.stroke();
      ctx.fillStyle = "#ffffff30"; ctx.beginPath(); ctx.arc(W * .25, H / 2, 2, 0, 7); ctx.arc(W * .68, H / 2, 2, 0, 7); ctx.fill();
      for (const [px, py] of POCKETS) {
        ctx.fillStyle = "#e9c36a"; ctx.beginPath(); ctx.arc(px, py, PR + 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#07070b"; ctx.beginPath(); ctx.arc(px, py, PR, 0, Math.PI * 2); ctx.fill();
      }
      const bs = balls.current;
      bs.forEach((b, i) => { if (!b.in) ball(b, i); });
      const a = aim.current, c = bs[0];
      if (a && !c.in) {
        const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
        if (d > 4) {
          const ux = dx / d, uy = dy / d, pw = Math.min(1, d / (PULL * fxRef.current.pull));
          // primeira bola atingida (ghost ball)
          let tHit = 1e9, hit = -1;
          for (let i = 1; i < 16; i++) {
            const b = bs[i]; if (b.in) continue;
            const rx = b.x - c.x, ry = b.y - c.y, t = rx * ux + ry * uy;
            if (t <= 0) continue;
            const perp2 = rx * rx + ry * ry - t * t;
            if (perp2 < 4 * R * R) { const th = t - Math.sqrt(4 * R * R - perp2); if (th < tHit) { tHit = th; hit = i; } }
          }
          let tw = 1e9;
          if (ux > 0) tw = Math.min(tw, (W - R - c.x) / ux); else if (ux < 0) tw = Math.min(tw, (R - c.x) / ux);
          if (uy > 0) tw = Math.min(tw, (H - R - c.y) / uy); else if (uy < 0) tw = Math.min(tw, (R - c.y) / uy);
          const len = Math.min(tHit, tw);
          const gx = c.x + ux * len, gy = c.y + uy * len;
          ctx.strokeStyle = "#ffffffd0"; ctx.lineWidth = 1.4; ctx.setLineDash([6, 5]);
          ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);
          ctx.beginPath(); ctx.arc(gx, gy, R, 0, Math.PI * 2); ctx.stroke();
          if (hit > 0) {
            const b = bs[hit], nx = b.x - gx, ny = b.y - gy, nl = Math.hypot(nx, ny) || 1;
            ctx.strokeStyle = "#ffe08a"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + nx / nl * 46, b.y + ny / nl * 46); ctx.stroke();
          }
          // taco
          const tx = -ux, ty = -uy, off = R + 5 + pw * 46;
          ctx.lineCap = "round";
          ctx.strokeStyle = "#7fd7ff"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(c.x + tx * off, c.y + ty * off); ctx.lineTo(c.x + tx * (off + 5), c.y + ty * (off + 5)); ctx.stroke();
          ctx.strokeStyle = fxRef.current.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c.x + tx * (off + 5), c.y + ty * (off + 5)); ctx.lineTo(c.x + tx * (off + 130), c.y + ty * (off + 130)); ctx.stroke();
          ctx.strokeStyle = "#2a1a0e"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(c.x + tx * (off + 130), c.y + ty * (off + 130)); ctx.lineTo(c.x + tx * (off + 230), c.y + ty * (off + 230)); ctx.stroke();
          ctx.lineCap = "butt"; ctx.lineWidth = 1;
        }
      }
      ctx.restore();
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      acc += Math.min(.05, (t - last) / 1000); last = t;
      const s = sim.current;
      while (s && acc >= STEP) {
        acc -= STEP;
        const out = { pocketed: [] as number[], first: -1, spin: s.spin, hit: 0, wall: 0 };
        step(balls.current, out);
        if (out.hit > 25) sfx.click(out.hit);
        if (out.wall > 40) sfx.thud(out.wall);
        if (out.pocketed.length) {
          sfx.pocket(); s.pocketed.push(...out.pocketed); setBanner({ n: out.pocketed, at: performance.now() }); }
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
    if (dim.current.rot) return { x: (e.clientY - r.top) / r.height * CW - PAD, y: (r.right - e.clientX) / r.width * CH - PAD };
    return { x: (e.clientX - r.left) / r.width * CW - PAD, y: (e.clientY - r.top) / r.height * CH - PAD };
  };
  const down = (e: React.PointerEvent) => { if (!canShoot()) return; (e.target as Element).setPointerCapture?.(e.pointerId); aim.current = toLogical(e); setPower(0); };
  const move = (e: React.PointerEvent) => {
    if (!aim.current) return;
    aim.current = toLogical(e);
    const c = balls.current[0];
    setPower(Math.min(1, Math.hypot(c.x - aim.current.x, c.y - aim.current.y) / (PULL * fxRef.current.pull)));
  };
  const up = () => {
    const a = aim.current; aim.current = null; setPower(0);
    if (!a || !canShoot()) return;
    const c = balls.current[0], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
    if (d < 10) return;
    const angle = Math.atan2(dy, dx), pw = Math.min(1, d / (PULL * fxRef.current.pull));
    const fx = -spin.y * fxs.spin, sx = spin.x * fxs.spin;
    if (!practice) api.send({ t: "shot", a: angle, p: pw, fx, sx, m: fxs.power });
    startShot(angle, pw, fx, sx, true, fxs.power);
  };
  const pickSpin = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.type === "pointermove" && e.buttons === 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width - .5) * 2, y = ((e.clientY - r.top) / r.height - .5) * 2;
    const l = Math.hypot(x, y); if (l > .85) { x *= .85 / l; y *= .85 / l; }
    setSpin({ x, y });
  };

  const winner = over.current;
  const leftOf = (side: Side) => GROUP[side].filter(n => !balls.current[n].in).length;
  const meLeft = leftOf(me), oppLeft = leftOf(opp);
  const meBlack = !practice && meLeft === 0 && !winner, oppBlack = !practice && oppLeft === 0 && !winner;
  const [msg, setMsg] = useState("");
  const prevBlack = useRef({ me: false, opp: false });
  useEffect(() => {
    if (meBlack && !prevBlack.current.me) setMsg("🎯 Você limpou as suas! Agora acerte a bola 8 (PRETA) pra ganhar!");
    else if (oppBlack && !prevBlack.current.opp) setMsg(`⚠️ ${opponent} limpou as bolas dele e agora vai na PRETA (8)!`);
    prevBlack.current = { me: meBlack, opp: oppBlack };
  }, [meBlack, oppBlack]);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 5000); return () => clearTimeout(t); }, [msg]);
  const status = practice ? "Treino livre"
    : winner ? (winner === me ? "🏆 Você ganhou!" : `😬 ${opponent} ganhou`)
    : sim.current || waitEnd.current ? "Bolas rolando…"
    : turn.current === me ? (meBlack ? "🎯 Sua vez: acerte a PRETA (8)" : "🎯 Sua vez") : oppBlack ? `Vez de ${opponent} (na preta)` : `Vez de ${opponent}`;
  const turnMine = practice || (turn.current === me && !winner);
  const player = (side: Side, name: string, active: boolean) => (
    <div className={`pool-player${active ? " on" : ""}`}>
      <b>{name}</b>
      <div className="pool-slots">{GROUP[side].map(n => <Chip key={n} n={n} on={balls.current[n].in} />)}</div>
    </div>
  );

  return (
    <div className="pool-wrap">
      <div className="pool-hud">
        {player(me, practice ? "Você" : api.myName, turnMine)}
        <div className="pool-mid"><span>{status}</span><small><Coin /> {coins}</small>{!practice && <small>{me === "A" ? "você: lisas" : "você: listradas"} · depois a 8</small>}</div>
        {!practice && player(opp, opponent, !turnMine && !winner)}
      </div>
      <div className="pool-stage" ref={stage}>
        <canvas ref={canvas} width={CW} height={CH} className="pool-canvas"
          style={{ width: cssW, height: cssH, transform: `translate(-50%,-50%)${rot ? " rotate(90deg)" : ""}` }}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { aim.current = null; setPower(0); }} />
        {msg && <div className="pool-big">{msg}</div>}
        {banner && <div className="pool-banner">🎱 Caiu: {banner.n.map(n => n === 0 ? <em key={n}>branca (falta!)</em> : <Chip key={n} n={n} />)}</div>}
        <div className="pool-power"><div style={{ height: `${power * 100}%` }} /></div>
        <div className="pool-spin" title="Onde bater na bola branca" onPointerDown={pickSpin} onPointerMove={pickSpin}>
          <span style={{ left: `${50 + spin.x * 50}%`, top: `${50 + spin.y * 50}%` }} />
        </div>
        <div className="pool-hint">{practice ? "Puxe pra trás e solte · toque na bola para dar efeito" : turnMine ? "Puxe pra trás e solte · toque na bola para dar efeito" : ""}</div>
      </div>
    </div>
  );
}
