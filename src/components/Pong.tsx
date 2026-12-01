import { useEffect, useRef, useState } from "react";
import type { PongGameUi, PongRank } from "../office/types";

const WIDTH = 320;
const HEIGHT = 180;
const PADDLE_HALF = 20;
const BALL_RADIUS = 3;
const WIN_SCORE = 7;
const clampPaddle = (y: number) => Math.min(HEIGHT - PADDLE_HALF - 3, Math.max(PADDLE_HALF + 3, y));

export interface PongApi {
  people: { id: string; name: string; zone: string }[];
  rank: PongRank;
  game: PongGameUi | null;
  myName: string;
  invite: (id: string) => void;
  send: (data: object) => void;
  listen: (fn: (data: unknown) => void) => () => void;
  report: (hostWon: boolean, round?: number) => void;
  reportCpu: (won: boolean) => void;
}

export const sortedRank = (rank: PongRank) =>
  Object.values(rank).sort((a, b) => b.wins - a.wins || a.losses - b.losses || a.name.localeCompare(b.name));

/** Lista do ranking (usada no menu e ao tocar no quadro da parede). */
export function RankList({ rank, me }: { rank: PongRank; me?: string }) {
  const list = sortedRank(rank);
  if (!list.length) return <p className="muted-text">Ninguém jogou ainda. Convide alguém e seja o primeiro! 🏓</p>;
  return (
    <ol className="pong-rank">
      {list.slice(0, 10).map((r, i) => (
        <li key={r.name} className={me && r.name.toLowerCase() === me.toLowerCase() ? "me" : ""}>
          <span>{["🥇", "🥈", "🥉"][i] ?? `${i + 1}º`}</span>
          <b>{r.name}</b>
          <small>{r.wins} vitórias · {r.losses} derrotas</small>
        </li>
      ))}
    </ol>
  );
}

type View = "menu" | "invite" | "rank" | "cpu";

export function Pong({ close, api }: { close: () => void; api: PongApi }) {
  const [view, setView] = useState<View>("menu");
  const game = api.game;
  return (
    <div className="pong-panel" role="dialog" aria-label="Pingue-pongue">
      {game ? (
        game.status === "waiting" ? (
          <>
            <strong>🏓 Convite enviado!</strong>
            <p className="muted-text">Esperando {game.opponentName} aceitar…</p>
            <button onClick={close}>Cancelar</button>
          </>
        ) : game.status === "declined" ? (
          <>
            <strong>{game.opponentName} não pôde jogar agora.</strong>
            <button onClick={close}>Fechar</button>
          </>
        ) : (
          <Match key={game.id} api={api} game={game} close={close} />
        )
      ) : view === "cpu" ? (
        <Match api={api} game={null} close={() => setView("menu")} />
      ) : view === "rank" ? (
        <>
          <strong>🏆 Ranking</strong>
          <RankList rank={api.rank} me={api.myName} />
          <button onClick={() => setView("menu")}>← Voltar</button>
        </>
      ) : view === "invite" ? (
        <>
          <strong>Convidar quem?</strong>
          <div className="pong-people">
            {api.people.length === 0 && <p className="muted-text">Ninguém online agora.</p>}
            {api.people.map((p) => (
              <button key={p.id} onClick={() => api.invite(p.id)}>🏓 {p.name}<small>{p.zone}</small></button>
            ))}
          </div>
          <button onClick={() => setView("menu")}>← Voltar</button>
        </>
      ) : (
        <>
          <strong>🏓 Ping pong</strong>
          <div className="pong-menu">
            <button className="primary" onClick={() => setView("invite")}>👥 Convidar alguém</button>
            <button onClick={() => setView("cpu")}>🤖 Jogar contra a máquina</button>
            <button onClick={() => setView("rank")}>🏆 Ver ranking</button>
          </div>
          <small>Vitórias e derrotas (também contra a máquina) entram no ranking. Vence quem fizer {WIN_SCORE} pontos.</small>
          <button onClick={close}>Sair</button>
        </>
      )}
    </div>
  );
}

/** Partida: contra a máquina (game = null) ou online (quem convidou calcula tudo; o convidado só joga a raquete). */
function Match({ api, game, close }: { api: PongApi; game: PongGameUi | null; close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const aim = useRef(HEIGHT / 2);
  const [score, setScore] = useState([0, 0]);
  const [over, setOver] = useState<"won" | "lost" | "left" | null>(null);
  const [round, setRound] = useState(0);
  const [want, setWant] = useState(false);
  const [oppWant, setOppWant] = useState(false);
  const role = game?.role ?? "cpu";
  const leftName = role === "guest" ? game!.opponentName : "Você";
  const rightName = role === "cpu" ? "Máquina" : role === "host" ? game!.opponentName : "Você";

  useEffect(() => {
    if (!game) return;
    return api.listen((raw) => { if ((raw as { again?: boolean })?.again) setOppWant(true); });
  }, [api, game]);
  useEffect(() => {
    if (!game || !want || !oppWant) return;
    setWant(false); setOppWant(false); setOver(null); setScore([0, 0]); setRound((n) => n + 1);
  }, [want, oppWant, game]);

  useEffect(() => {
    if (game?.status === "left") setOver((o) => o ?? "left");
  }, [game?.status]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const ball = { x: WIDTH / 2, y: HEIGHT / 2, vx: 125, vy: 55 };
    const pts = [0, 0];
    let leftY = HEIGHT / 2, rightY = HEIGHT / 2; // raquete da esquerda e da direita
    let remote = HEIGHT / 2; // posição que o adversário manda
    let finished = false;
    let last = performance.now();
    let sentAt = 0;
    let raf = 0;
    const keys = new Set<string>();
    const down = (e: KeyboardEvent) => keys.add(e.key);
    const up = (e: KeyboardEvent) => keys.delete(e.key);
    const resetKeys = () => keys.clear();

    const finish = (leftWon: boolean) => {
      if (finished) return;
      finished = true;
      if (role === "host") { api.report(leftWon, round); api.send({ end: true, pts: [...pts] }); }
      if (role === "cpu") api.reportCpu(leftWon);
      setOver(role === "guest" ? (leftWon ? "lost" : "won") : leftWon ? "won" : "lost");
    };

    const off = role === "cpu" ? undefined : api.listen((raw) => {
      const d = raw as { y?: number; b?: number[]; l?: number; pts?: number[]; end?: boolean };
      if (role === "host" && typeof d.y === "number") remote = clampPaddle(d.y);
      if (role === "guest") {
        if (Array.isArray(d.b) && d.b.length === 2) { ball.x = d.b[0]; ball.y = d.b[1]; }
        if (typeof d.l === "number") leftY = d.l;
        if (Array.isArray(d.pts)) { pts[0] = d.pts[0]; pts[1] = d.pts[1]; setScore([pts[0], pts[1]]); }
        if (d.end && !finished) { finished = true; setOver(pts[0] > pts[1] ? "lost" : "won"); }
      }
    });

    function draw() {
      if (!ctx) return;
      ctx.fillStyle = "#266969";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.strokeStyle = "#a4d4bf";
      ctx.strokeRect(2, 2, WIDTH - 4, HEIGHT - 4);
      ctx.fillStyle = "#96c6b9";
      for (let i = 4; i < HEIGHT - 6; i += 10) ctx.fillRect(WIDTH / 2 - 1, i, 2, 5);
      ctx.fillStyle = "#fff2ce";
      ctx.fillRect(Math.round(ball.x) - BALL_RADIUS, Math.round(ball.y) - BALL_RADIUS, 6, 6);
      ctx.fillStyle = "#ffba91";
      ctx.fillRect(10, Math.round(leftY) - PADDLE_HALF, 6, PADDLE_HALF * 2);
      ctx.fillStyle = "#add8ed";
      ctx.fillRect(WIDTH - 16, Math.round(rightY) - PADDLE_HALF, 6, PADDLE_HALF * 2);
    }

    function tick(t: number) {
      const dt = Math.min(.04, (t - last) / 1000);
      last = t;
      const direction = Number(keys.has("ArrowDown")) - Number(keys.has("ArrowUp"));
      aim.current = clampPaddle(aim.current + direction * 230 * dt);

      if (role === "guest") {
        // só controlo a raquete da direita e mando a posição; o resto vem do anfitrião
        rightY = aim.current;
        if (t - sentAt > 45) { sentAt = t; api.send({ y: aim.current }); }
        draw();
        raf = requestAnimationFrame(tick);
        return;
      }

      leftY = aim.current;
      if (role === "cpu") {
        const target = ball.vx > 0 ? ball.y : HEIGHT / 2;
        rightY = clampPaddle(rightY + Math.sign(target - rightY) * Math.min(Math.abs(target - rightY), 86 * dt));
      } else rightY = remote;

      if (!finished) {
        const previousX = ball.x;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        if (ball.y <= BALL_RADIUS || ball.y >= HEIGHT - BALL_RADIUS) {
          ball.y = Math.max(BALL_RADIUS, Math.min(HEIGHT - BALL_RADIUS, ball.y));
          ball.vy *= -1;
        }
        const toLeft = ball.vx < 0;
        const edge = toLeft ? 16 + BALL_RADIUS : WIDTH - 16 - BALL_RADIUS;
        const crossed = toLeft ? previousX >= edge && ball.x <= edge : previousX <= edge && ball.x >= edge;
        const paddle = toLeft ? leftY : rightY;
        if (crossed && Math.abs(ball.y - paddle) <= PADDLE_HALF + BALL_RADIUS) {
          ball.x = edge;
          ball.vx = (toLeft ? 1 : -1) * Math.min(235, Math.abs(ball.vx) + 8);
          ball.vy = (ball.y - paddle) * 6;
        }
        if (ball.x < -BALL_RADIUS || ball.x > WIDTH + BALL_RADIUS) {
          const leftScored = ball.x > WIDTH;
          pts[leftScored ? 0 : 1] += 1;
          setScore([pts[0], pts[1]]);
          Object.assign(ball, { x: WIDTH / 2, y: HEIGHT / 2, vx: leftScored ? -125 : 125, vy: 55 });
          if (pts[0] >= WIN_SCORE || pts[1] >= WIN_SCORE) finish(pts[0] > pts[1]);
        }
        if (role === "host" && t - sentAt > 45) { sentAt = t; api.send({ b: [Math.round(ball.x), Math.round(ball.y)], l: Math.round(leftY), pts: [...pts] }); }
      }
      draw();
      raf = requestAnimationFrame(tick);
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", resetKeys);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      off?.();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", resetKeys);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);

  const youLeft = role !== "guest";
  return (
    <>
      <strong>{leftName} {score[0]} × {score[1]} {rightName}</strong>
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-label="Mesa de pingue-pongue" onPointerMove={e => {
        const r = e.currentTarget.getBoundingClientRect();
        aim.current = clampPaddle((e.clientY - r.top) * HEIGHT / r.height);
      }} />
      {over ? (
        <div className="pong-over">
          <b>{over === "won" ? "🎉 Você ganhou!" : over === "lost" ? "Você perdeu desta vez." : "O adversário saiu da partida."}</b>
          {role !== "cpu" && over !== "left" && (
            <button className="primary" disabled={want} onClick={() => { setWant(true); api.send({ again: true }); }}>
              {want ? "Esperando o adversário…" : oppWant ? "🔄 O adversário quer jogar de novo" : "🔄 Jogar novamente"}
            </button>
          )}
          {role === "cpu" && <button className="primary" onClick={() => { setOver(null); setScore([0, 0]); setRound((n) => n + 1); }}>Jogar de novo</button>}
        </div>
      ) : (
        <small>Mova a raquete com o dedo, o mouse ou ↑ ↓. {youLeft ? "Você é a raquete da esquerda." : "Você é a raquete da direita."}</small>
      )}
      <button onClick={close}>{role === "cpu" ? "← Voltar" : "Sair da partida"}</button>
    </>
  );
}
