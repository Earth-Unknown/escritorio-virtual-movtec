import { useEffect, useRef, useState } from "react";
import { ArcadeGames } from "./ArcadeGames";
import { Chess, type Square } from "../vendor/chess";
import type { BoardGameUi, BoardKind, PongRank } from "../office/types";
import { RankList } from "./Pong";
import { createPortal } from "react-dom";
import { PoolMatch } from "./PoolGame";
import { PoolShop } from "./PoolShop";
import { loadSave } from "./poolShop";

export interface BoardApi {
  people: { id: string; name: string; zone: string }[];
  rank: PongRank;
  game: BoardGameUi | null;
  myName: string;
  invite: (id: string) => void;
  send: (data: object) => void;
  listen: (fn: (data: unknown) => void) => () => void;
  report: (kind: BoardKind, id: string, winner: string, loser: string) => void;
}

const TITLE: Record<BoardKind, string> = { chess: "♟️ Xadrez", ttt: "⭕ Jogo da velha", pool: "🎱 Sinuca" };
const MACHINE = "Máquina";
const newId = () => (globalThis.crypto?.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now()).slice(0, 24);

type View = "menu" | "invite" | "rank" | "cpu" | "arcade" | "shop";

export function BoardGames({ kind, close, api }: { kind: BoardKind; close: () => void; api: BoardApi }) {
  const [view, setView] = useState<View>("menu");
  const game = api.game;
  return (
    <div className="pong-panel board-panel" role="dialog" aria-label={TITLE[kind]}>
      {game ? (
        game.status === "waiting" ? (
          <>
            <strong>{TITLE[kind]} · convite enviado!</strong>
            <p className="muted-text">Esperando {game.opponentName} aceitar…</p>
            <button onClick={close}>Cancelar</button>
          </>
        ) : game.status === "declined" ? (
          <>
            <strong>{game.opponentName} não pôde jogar agora.</strong>
            <button onClick={close}>Fechar</button>
          </>
        ) : (
          <Match key={game.id} kind={kind} api={api} game={game} close={close} />
        )
      ) : view === "arcade" ? (
        <ArcadeGames close={() => setView("menu")} />
      ) : view === "shop" ? (
        <PoolShop name={api.myName} back={() => setView("menu")} />
      ) : view === "cpu" ? (
        <Match kind={kind} api={api} game={null} close={() => setView("menu")} />
      ) : view === "rank" ? (
        <>
          <strong>🏆 Ranking · {TITLE[kind]}</strong>
          <RankList rank={api.rank} me={api.myName} />
          <button onClick={() => setView("menu")}>← Voltar</button>
        </>
      ) : view === "invite" ? (
        <>
          <strong>Convidar quem?</strong>
          <div className="pong-people">
            {api.people.length === 0 && <p className="muted-text">Ninguém online agora.</p>}
            {api.people.map((p) => (
              <button key={p.id} onClick={() => api.invite(p.id)}>{p.name}<small>{p.zone}</small></button>
            ))}
          </div>
          <button onClick={() => setView("menu")}>← Voltar</button>
        </>
      ) : (
        <>
          <strong>{TITLE[kind]}</strong>
          <div className="pong-menu">
            <button className="primary" onClick={() => setView("invite")}>👥 Convidar alguém</button>
            <button onClick={() => setView("cpu")}>{kind === "pool" ? "🎯 Treinar sozinho" : "🤖 Jogar contra a máquina"}</button>
            {kind === "pool" && <button onClick={() => setView("shop")}>Loja de tacos · {loadSave(api.myName).coins} moedas</button>}
            <button onClick={() => setView("rank")}>🏆 Ver ranking</button>
            <button onClick={() => setView("arcade")}>Mais jogos · Arcade</button>
          </div>
          <small>Vitórias e derrotas (também contra a máquina) entram no ranking. Empate não conta.</small>
          <button onClick={close}>Sair</button>
        </>
      )}
    </div>
  );
}

/** Partida: contra a máquina (game = null) ou online. Quem convidou joga de X/brancas. */
function Match({ kind, api, game, close }: { kind: BoardKind; api: BoardApi; game: BoardGameUi | null; close: () => void }) {
  const [round, setRound] = useState(0);
  const [finished, setFinished] = useState(false);
  const [want, setWant] = useState(false);
  const [oppWant, setOppWant] = useState(false);
  const cpuId = useRef(newId());
  // online: a cada revanche as cores trocam; o id é igual nos dois lados (id do convite + rodada)
  const first = !game || (game.role === "host") !== (round % 2 === 1);
  const id = game ? `${game.id}-${round}` : cpuId.current;
  const opponent = game ? game.opponentName : MACHINE;

  useEffect(() => {
    if (!game) return;
    return api.listen((d) => { if ((d as { again?: boolean })?.again) setOppWant(true); });
  }, [api, game]);

  useEffect(() => {
    if (!game || !want || !oppWant) return;
    setRound((r) => r + 1);
    setFinished(false); setWant(false); setOppWant(false);
  }, [want, oppWant, game]);

  function again() {
    if (game) {
      setWant(true);
      api.send({ again: true });
    } else {
      cpuId.current = newId();
      setRound((r) => r + 1);
      setFinished(false);
    }
  }

  const matchProps = { api, game, first, id, opponent, onEnd: () => setFinished(true) };
  const view = (
    <div className={kind === "pool" ? "pool-full" : "bg-match"}>
      <strong>{TITLE[kind]} · você vs {opponent}</strong>
      {game?.status === "left" && <p className="muted-text">{opponent} saiu da partida.</p>}
      {kind === "chess" ? <ChessMatch key={round} {...matchProps} /> : kind === "pool" ? <PoolMatch key={round} {...matchProps} /> : <TttMatch key={round} {...matchProps} />}
      <details className="board-rank">
        <summary>🏆 Ranking {kind === "chess" ? "do xadrez" : kind === "pool" ? "da sinuca" : "do jogo da velha"}</summary>
        <RankList rank={api.rank} me={api.myName} />
      </details>
      <div className="pong-over">
        {finished && game && game.status !== "left" && (
          <button className="primary" onClick={again} disabled={want}>
            {want ? `Esperando ${opponent}…` : oppWant ? `🔄 ${opponent} quer jogar de novo` : "🔄 Jogar novamente"}
          </button>
        )}
        {!game && <button onClick={again}>🔄 Nova partida</button>}
        <button onClick={close}>{game ? "Sair da partida" : "← Voltar"}</button>
      </div>
    </div>
  );
  return kind === "pool" ? createPortal(view, document.body) : view;
}

interface MatchProps {
  api: BoardApi;
  game: BoardGameUi | null;
  first: boolean;
  id: string;
  opponent: string;
  onEnd: () => void;
}

// ------------------------------------------------------------------ jogo da velha
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const tttWinner = (b: string[]) => {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return b.every(Boolean) ? "-" : "";
};
function tttScore(b: string[], turn: string, me: string): number {
  const w = tttWinner(b);
  if (w === me) return 1;
  if (w === "-") return 0;
  if (w) return -1;
  const other = turn === "X" ? "O" : "X";
  const scores = b.map((v, i) => (v ? null : tttScore(b.map((x, j) => (j === i ? turn : x)), other, me)));
  const valid = scores.filter((s): s is number => s !== null);
  return turn === me ? Math.max(...valid) : Math.min(...valid);
}
function tttCpuMove(b: string[], me: string): number {
  const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (Math.random() < 0.2) return free[Math.floor(Math.random() * free.length)]; // às vezes erra, dá pra ganhar
  const other = me === "X" ? "O" : "X";
  let best = free[0], bestScore = -2;
  for (const i of free) {
    const s = tttScore(b.map((x, j) => (j === i ? me : x)), other, me);
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

function TttMatch({ api, game, first, id, opponent, onEnd }: MatchProps) {
  const mine = first ? "X" : "O";
  const theirs = first ? "O" : "X";
  const [board, setBoard] = useState<string[]>(Array(9).fill(""));
  const [turn, setTurn] = useState("X");
  const result = tttWinner(board);
  const done = useRef(false);

  useEffect(() => {
    if (!game) return;
    return api.listen((d) => {
      const m = (d as { m?: number })?.m;
      if (typeof m !== "number" || m < 0 || m > 8) return;
      setBoard((b) => (b[m] || tttWinner(b) ? b : b.map((v, i) => (i === m ? theirs : v))));
      setTurn(mine);
    });
  }, [api, game, mine, theirs]);

  useEffect(() => {
    if (!result || done.current) return;
    done.current = true;
    if (result === mine) api.report("ttt", id, api.myName, opponent);
    else if (result === theirs && !game) api.report("ttt", id, MACHINE, api.myName);
    onEnd();
  }, [result]);

  useEffect(() => {
    if (game || result || turn !== theirs) return;
    const t = setTimeout(() => {
      const m = tttCpuMove(board, theirs);
      setBoard((b) => b.map((v, i) => (i === m ? theirs : v)));
      setTurn(mine);
    }, 450);
    return () => clearTimeout(t);
  }, [turn, board, result, game, mine, theirs]);

  function play(i: number) {
    if (result || board[i] || turn !== mine) return;
    setBoard(board.map((v, k) => (k === i ? mine : v)));
    setTurn(theirs);
    if (game) api.send({ m: i });
  }

  const status = result === "-" ? "Deu velha! Empate 🤝"
    : result === mine ? "Você ganhou! 🎉"
    : result ? `${opponent} ganhou.`
    : turn === mine ? "Sua vez" : `Vez de ${opponent}…`;
  return (
    <>
      <div className="ttt-grid">
        {board.map((v, i) => (
          <button key={i} className={`ttt-cell ${v === "X" ? "x" : "o"}`} onClick={() => play(i)} disabled={!!v || !!result || turn !== mine}>
            {v}
          </button>
        ))}
      </div>
      <small>Você é {mine} · {status}</small>
    </>
  );
}

// ------------------------------------------------------------------ xadrez
const GLYPH: Record<string, string> = {
  wp: "♙", wn: "♘", wb: "♗", wr: "♖", wq: "♕", wk: "♔",
  bp: "♟\uFE0E", bn: "♞", bb: "♝", br: "♜", bq: "♛", bk: "♚",
};
const VALUE: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

function evaluate(chess: Chess): number {
  // positivo = bom pras brancas
  let s = 0;
  for (const row of chess.board()) {
    row.forEach((sq, c) => {
      if (!sq) return;
      const centre = 6 - Math.abs(c - 3.5) * 1.2;
      const v = VALUE[sq.type] + (sq.type === "p" || sq.type === "n" || sq.type === "b" ? centre : 0);
      s += sq.color === "w" ? v : -v;
    });
  }
  return s;
}
function search(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (chess.isCheckmate()) return chess.turn() === "w" ? -99999 - depth : 99999 + depth;
  if (chess.isDraw()) return 0;
  if (depth === 0) return evaluate(chess);
  const moves = chess.moves({ verbose: true }).sort((a, b) => Number(!!b.captured) - Number(!!a.captured));
  const white = chess.turn() === "w";
  let best = white ? -Infinity : Infinity;
  for (const m of moves) {
    chess.move({ from: m.from, to: m.to, promotion: m.promotion });
    let v: number;
    try { v = search(chess, depth - 1, alpha, beta); }
    finally { chess.undo(); }
    if (white) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
    if (beta <= alpha) break;
  }
  return best;
}
function chessCpuMove(position: Chess) {
  // A busca nunca modifica a partida real, nem seu histórico ou direitos de roque.
  const chess = new Chess(position.fen());
  const white = chess.turn() === "w";
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return undefined;
  try {
    const scored = moves.map((m) => {
      chess.move({ from: m.from, to: m.to, promotion: m.promotion });
      let v: number;
      try { v = search(chess, 1, -Infinity, Infinity) + Math.random() * 12; }
      finally { chess.undo(); }
      return { m, v };
    });
    scored.sort((a, b) => (white ? b.v - a.v : a.v - b.v));
    return scored[0]?.m;
  } catch (err) {
    console.warn("Falha na busca do xadrez; usando lance legal.", err);
    return moves[0];
  }
}

function ChessMatch({ api, game, first, id, opponent, onEnd }: MatchProps) {
  const [g] = useState(() => new Chess());
  const [fen, setFen] = useState(() => g.fen());
  const [sel, setSel] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [error, setError] = useState("");
  const apiRef = useRef(api);
  apiRef.current = api;
  const done = useRef(false);
  const myColor = first ? "w" : "b";
  const turn = g.turn();
  const mate = g.isCheckmate();
  const draw = g.isDraw();
  const over = mate || draw;

  function apply(from: string, to: string, promote?: string) {
    if (g.isGameOver() || !/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return false;
    const legal = g.moves({ square: from as Square, verbose: true }).find(m =>
      m.to === to && (!m.promotion || m.promotion === (promote ?? "q")));
    if (!legal) return false;
    try {
      g.move({ from: legal.from, to: legal.to, promotion: legal.promotion });
      setFen(g.fen());
      setSel(null);
      setPromotion(null);
      setError("");
      return true;
    } catch (err) {
      console.warn("Lance de xadrez rejeitado", err);
      return false;
    }
  }

  function play(from: Square, to: Square, promote?: string) {
    if (g.turn() !== myColor || game?.status === "left") return;
    const before = g.fen();
    if (apply(from, to, promote)) {
      if (game) apiRef.current.send({ from, to, promotion: promote, roundId: id, before });
    } else setError("Lance inválido. Selecione outra casa.");
  }

  useEffect(() => {
    if (!game) return;
    return apiRef.current.listen((d) => {
      const m = d as { from?: string; to?: string; promotion?: string; roundId?: string; before?: string };
      if (typeof m?.from !== "string" || typeof m?.to !== "string" || g.turn() === myColor || g.isGameOver()) return;
      if (m.roundId && m.roundId !== id) return;
      if (m.before && m.before !== g.fen()) { setError("Posições diferentes. Inicie uma nova partida."); return; }
      if (!apply(m.from, m.to, m.promotion)) setError("Lance recebido inválido. Inicie uma nova partida.");
    });
  }, [game?.id, id, myColor, g]);

  useEffect(() => {
    if (!over || done.current) return;
    done.current = true;
    if (mate) {
      const loserColor = g.turn();
      if (loserColor !== myColor) api.report("chess", id, api.myName, opponent);
      else if (!game) api.report("chess", id, MACHINE, api.myName);
    }
    onEnd();
  }, [over]);

  useEffect(() => {
    if (game || over || turn === myColor) return;
    const t = setTimeout(() => {
      if (g.isGameOver() || g.turn() === myColor) return;
      const m = chessCpuMove(g);
      if (m && !apply(m.from, m.to, m.promotion)) setError("Não foi possível jogar. Inicie uma nova partida.");
    }, 500);
    return () => clearTimeout(t);
  }, [fen]);

  const targets = sel ? new Set(g.moves({ square: sel, verbose: true }).map((m) => m.to)) : new Set<string>();

  function tap(sq: Square) {
    if (over || g.turn() !== myColor || promotion || game?.status === "left") return;
    const piece = g.get(sq);
    if (sel && targets.has(sq)) {
      if (g.moves({ square: sel, verbose: true }).some(m => m.to === sq && m.promotion)) {
        setPromotion({ from: sel, to: sq });
      } else play(sel, sq);
      return;
    }
    setSel(piece && piece.color === myColor ? sq : null);
  }

  // peças comidas e pontuação (peão 1, cavalo/bispo 3, torre 5, dama 9)
  const hist = g.history({ verbose: true });
  const PTS: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const eaten = (color: string) => hist.filter((m) => m.color === color && m.captured).map((m) => m.captured as string);
  const mineEaten = eaten(myColor), theirsEaten = eaten(myColor === "w" ? "b" : "w");
  const sum = (a: string[]) => a.reduce((t, k) => t + (PTS[k] ?? 0), 0);
  const lead = sum(mineEaten) - sum(theirsEaten);
  const glyphs = (list: string[], color: "w" | "b") => list.slice().sort((a, b) => (PTS[b] ?? 0) - (PTS[a] ?? 0)).map((k) => GLYPH[color + k]);
  const last = hist[hist.length - 1];
  const files = "abcdefgh";
  const ranks = myColor === "w" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const cols = myColor === "w" ? [...files] : [...files].reverse();
  const status = mate ? (turn === myColor ? `Xeque-mate. ${opponent} ganhou.` : "Xeque-mate! Você ganhou! 🎉")
    : draw ? "Empate 🤝"
    : (turn === myColor ? "Sua vez" : `Vez de ${opponent}…`) + (g.inCheck() ? " · xeque!" : "");
  // último lance: de onde saiu, pra onde foi e o que foi comido
  const pos = (sq: string) => ({ x: cols.indexOf(sq[0]), y: ranks.indexOf(Number(sq[1])) });
  const lf = last ? pos(last.from) : null, lt = last ? pos(last.to) : null;
  const capColor = last ? (last.color === "w" ? "b" : "w") : "w";
  const NAMES: Record<string, string> = { p: "peão", n: "cavalo", b: "bispo", r: "torre", q: "dama", k: "rei" };
  const who = last ? (last.color === myColor ? "Você" : opponent) : "";
  const card = (name: string, color: "w" | "b", eatenList: string[], mineCard: boolean) => {
    const pts = sum(eatenList), ahead = mineCard ? lead : -lead;
    const active = !over && turn === color;
    return (
      <div className={`chess-card${active ? " active" : ""}`}>
        <div className="cc-top">
          <span className={`cc-dot ${color}`} aria-hidden="true" />
          <b>{name}</b>
          <span className="cc-side">{color === "w" ? "brancas" : "pretas"}</span>
          {ahead > 0 && <span className="cc-lead">+{ahead}</span>}
        </div>
        <div className="cc-caps" aria-label={`Peças comidas por ${name}`}>
          {eatenList.length ? glyphs(eatenList, color === "w" ? "b" : "w").map((gl, i) => <span key={i} className="cc-cap">{gl}</span>) : <i>nenhuma ainda</i>}
        </div>
        <div className="cc-pts"><b>{pts}</b> pts</div>
      </div>
    );
  };
  return (
    <>
      <div className="chess-cards">
        {card("Você", myColor, mineEaten, true)}
        {card(opponent, myColor === "w" ? "b" : "w", theirsEaten, false)}
      </div>
      <div className={`chess-last${last?.captured ? " cap" : ""}`} aria-live="polite">
        {last ? (
          <>
            <b>{who}</b> moveu {GLYPH[last.color + last.piece]} {last.from} → {last.to}
            {last.captured && <> e <b>comeu</b> {GLYPH[capColor + last.captured]} {NAMES[last.captured]}!</>}
            {last.promotion && <> · promoveu a {NAMES[last.promotion]}</>}
          </>
        ) : "Nenhum lance ainda. Brancas começam."}
      </div>
      <div className="chess-wrap">
        <div className="chess-grid">
          {ranks.flatMap((r) => cols.map((c) => {
            const sq = (c + r) as Square;
            const p = g.get(sq);
            const dark = (files.indexOf(c) + r) % 2 === 1;
            const isFrom = last?.from === sq, isTo = last?.to === sq;
            return (
              <button key={sq} className={`chess-sq ${dark ? "dark" : "light"}${sel === sq ? " sel" : ""}${targets.has(sq) ? " tgt" : ""}${isFrom ? " from" : ""}${isTo ? (last?.captured ? " to cap" : " to") : ""}`} onClick={() => tap(sq)}>
                {isTo && last?.captured && <span key={"g" + hist.length} className={`ghost ${capColor === "w" ? "pw" : "pb"}`}>{GLYPH[capColor + last.captured]}</span>}
                {p ? (
                  <span key={isTo ? "m" + hist.length : sq} className={`${p.color === "w" ? "pw" : "pb"}${isTo && lf && lt ? " moved" : ""}`}
                    style={isTo && lf && lt ? ({ "--dx": lf.x - lt.x, "--dy": lf.y - lt.y } as React.CSSProperties) : undefined}>{GLYPH[p.color + p.type]}</span>
                ) : null}
              </button>
            );
          }))}
        </div>
        {lf && lt && (() => {
          const col = last?.captured ? "#ef4444" : "#f59e0b";
          const x1 = lf.x + .5, y1 = lf.y + .5, x2 = lt.x + .5, y2 = lt.y + .5;
          const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
          const hx = x2 - ux * .12, hy = y2 - uy * .12, bx = hx - ux * .42, by = hy - uy * .42, nx = -uy * .24, ny = ux * .24;
          return (
            <svg className="chess-arrow" viewBox="0 0 8 8" aria-hidden="true">
              <line x1={x1} y1={y1} x2={bx} y2={by} stroke={col} strokeWidth=".17" strokeLinecap="round" opacity=".85" />
              <polygon points={`${hx},${hy} ${bx + nx},${by + ny} ${bx - nx},${by - ny}`} fill={col} opacity=".9" />
            </svg>
          );
        })()}
      </div>
      <small>Você joga de {myColor === "w" ? "brancas" : "pretas"} · {status}{last ? ` · ${Math.ceil(hist.length / 2)}º lance` : ""}</small>
      {error && <small role="alert">{error}</small>}
      {promotion && !over && game?.status !== "left" && (
        <div className="pong-menu" role="group" aria-label="Promoção do peão">
          <b>Promover peão para:</b>
          {(["q","r","b","n"] as const).map(p => (
            <button key={p} onClick={() => play(promotion.from, promotion.to, p)}>
              {GLYPH[myColor+p]} {({ q:"Dama", r:"Torre", b:"Bispo", n:"Cavalo" })[p]}
            </button>
          ))}
          <button onClick={() => setPromotion(null)}>Cancelar</button>
        </div>
      )}
    </>
  );
}
