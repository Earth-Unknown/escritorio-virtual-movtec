import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { YT_SEARCH_URL } from "../config";
import type { MusicState } from "../office/types";

const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/default.jpg`;

/** Tocando agora + fila das próximas + colar link (toca já se estiver vazio, senão entra na fila). */
export function MusicModal({ inRoom, spotify, muted, resume, music, onAdd, onSkip, onRemove, onStop, onClose }: {
  spotify: React.ReactNode;
  inRoom: boolean;
  muted: boolean;
  resume: () => void;
  music: MusicState | null;
  onAdd: (url: string) => "playing" | "queued" | false;
  onSkip: () => void;
  onRemove: (id: string) => void;
  onStop: () => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; title: string; channel: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [noSearch, setNoSearch] = useState(false);
  const [external, setExternal] = useState(muted || !inRoom);
  const playing = !!music?.videoId;

  // busca por nome (espera a pessoa parar de digitar)
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`${YT_SEARCH_URL}?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        if (r.status === 501 || r.status === 404) { setNoSearch(true); setResults([]); }
        else if (r.ok) { setNoSearch(false); setResults(((await r.json()) as { items: typeof results }).items ?? []); }
        else setResults([]);
      } catch { /* cancelada ou sem rede */ }
      if (!ctl.signal.aborted) setSearching(false);
    }, 450);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  function pick(id: string) {
    const r = onAdd(`https://www.youtube.com/watch?v=${id}`);
    if (!r) return setMsg("Não consegui tocar essa. Tente outra.");
    setMsg(r === "playing" ? "▶ Tocando agora!" : "✅ Entrou na fila!");
    setQ(""); setResults([]);
  }
  const queue = music?.queue ?? [];

  function add() {
    const r = onAdd(url);
    if (!r) return setMsg("Esse link não parece do YouTube.");
    setUrl("");
    setMsg(r === "playing" ? "▶ Tocando agora!" : "✅ Entrou na fila!");
  }

  const hq = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const bad = msg.startsWith("Esse") || msg.startsWith("Não");

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide-modal mz" onClick={(e) => e.stopPropagation()}>
        <div className="mz-head">
          <h3>🎵 Sala de Música</h3>
          <button className="x" onClick={onClose}>×</button>
        </div>

        <div className="music-tabs">
          <button disabled={!inRoom} title={inRoom ? "Fila da sala" : "Entre na sala de música para acessar a fila"} aria-pressed={!external} onClick={() => setExternal(false)}>Rádio e fila</button>
          <button aria-pressed={external} onClick={() => setExternal(true)}>Spotify</button>
        </div>
        {muted && <button onClick={() => { resume(); setExternal(!inRoom); }}>Voltar a ouvir a sala</button>}
        {external || !inRoom ? spotify : <>
        {playing ? (
          <div className="mz-hero" style={{ backgroundImage: `url(${hq(music!.videoId!)})` }}>
            <div className="mz-hero-in">
              <img src={hq(music!.videoId!)} alt="" />
              <div className="mz-meta">
                <span className="mz-live"><i className="mz-eq"><b /><b /><b /><b /></i> Tocando agora</span>
                <strong>{music!.title || "Música do YouTube"}</strong>
                <span className="mz-by">{music!.by === "Automático" ? "✨ sugestão automática do mesmo artista" : `colocada por ${music!.by}`}</span>
              </div>
              <div className="mz-ctrl">
                <button onClick={onSkip} title="Pular pra próxima">⏭</button>
                <button onClick={() => { onStop(); onClose(); }} title="Parar tudo">⏹</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mz-radio">📻 <div><b>Rádio lo-fi tocando</b><span>Busque uma música abaixo. Depois dela, tocam músicas parecidas sozinhas.</span></div></div>
        )}

        <div className="mz-search">
          <span>🔎</span>
          <input
            value={q}
            placeholder={playing ? "Buscar a próxima música ou artista…" : "Buscar música ou artista…"}
            onChange={(e) => { setQ(e.target.value); setMsg(""); }}
          />
          {q && <button onClick={() => { setQ(""); setResults([]); }} aria-label="Limpar">×</button>}
        </div>
        {noSearch && <div className="mz-hint">A busca ainda não está ativada. Cole um link abaixo.</div>}
        {searching && <div className="mz-hint">Buscando…</div>}
        {msg && <div className={bad ? "error" : "ok-msg"}>{msg}</div>}

        {results.length > 0 && (
          <div className="mz-list">
            {results.map((r) => (
              <button key={r.id} className="mz-row" onClick={() => pick(r.id)}>
                <img src={thumb(r.id)} alt="" />
                <div className="mz-t"><b>{r.title}</b><span>{r.channel}</span></div>
                <em>{playing ? "＋ Fila" : "▶ Tocar"}</em>
              </button>
            ))}
          </div>
        )}

        {queue.length > 0 && (
          <div className="mz-queue">
            <h4>Próximas · {queue.length}</h4>
            {queue.map((it, i) => (
              <div key={it.id} className="mz-row static">
                <span className="mz-n">{i + 1}</span>
                <img src={thumb(it.videoId)} alt="" />
                <div className="mz-t"><b>{it.title || "Música do YouTube"}</b><span>por {it.by}</span></div>
                <button className="x" title="Tirar da fila" onClick={() => onRemove(it.id)}>×</button>
              </div>
            ))}
          </div>
        )}

        <details className="link-alt" open={noSearch}>
          <summary>Ou cole um link do YouTube</summary>
          <div className="mz-link">
            <input
              value={url}
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=…"
              onChange={(e) => { setUrl(e.target.value); setMsg(""); }}
              onKeyDown={(e) => e.key === "Enter" && add()}
            />
            <button className="primary" disabled={!url.trim()} onClick={add}>{playing ? "＋ Fila" : "▶"}</button>
          </div>
        </details>
        </>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- player com a API do YouTube
interface YTPlayer {
  loadVideoById: (o: { videoId: string; startSeconds: number }) => void;
  playVideo: () => void;
  pauseVideo?: () => void;
  unMute: () => void;
  getPlayerState?: () => number;
  getDuration?: () => number;
  destroy: () => void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: object) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytReady: Promise<YTNamespace> | null = null;
function loadYT(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytReady) {
    ytReady = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT!);
      };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return ytReady;
}

/** Player que aparece só pra quem está na Sala de Música, no ponto certo; quando acaba, chama a próxima. */
export function LazerPlayer({ music, live = false, onOpen, onEnded, onDuration, onError, onSkip, onTogglePause, getTv }: {
  music: MusicState;
  /** pula pra próxima (da fila ou parecida) */
  onSkip?: () => void;
  /** pausa/continua pra todo mundo (só pra música da fila; o rádio pausa só pra você) */
  onTogglePause?: () => void;
  /** rádio ao vivo (sem posição): sempre começa do "agora" */
  live?: boolean;
  onOpen: () => void;
  onEnded: (videoId: string) => void;
  onDuration?: (videoId: string, seconds: number) => void;
  onError?: () => void;
  /** posição da TV na tela; quando a TV está à vista, o vídeo passa nela em vez de ficar no quadradinho */
  getTv?: () => { x: number; y: number; ax: number; ay: number; sc: number; w: number; h: number } | null;
}) {
  const [small, setSmall] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [localPaused, setLocalPaused] = useState(false);
  const paused = live ? localPaused : !!music.paused;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const ctl = useRef<HTMLDivElement>(null);
  /** o celular bloqueou o som automático: mostra o botão "Toque pra ouvir" */
  const [blocked, setBlocked] = useState(false);
  const playingRef = useRef(false);
  const host = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLDivElement>(null);
  const [portal] = useState<HTMLElement | null>(() => document.querySelector<HTMLElement>(".stage .overlay"));
  const tvRef = useRef(getTv);
  tvRef.current = getTv;
  const player = useRef<YTPlayer | null>(null);
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;
  const durationRef = useRef(onDuration);
  durationRef.current = onDuration;
  const errorRef = useRef(onError);
  errorRef.current = onError;
  const videoId = music.videoId!;
  const start = () => live ? 0 : Math.max(0, Math.floor((Date.now() - music.startedAt) / 1000));

  useEffect(() => {
    let cancelled = false;
    playingRef.current = false;
    // se em 2,5s não começou a tocar, o navegador bloqueou o autoplay
    const check = setTimeout(() => !cancelled && !playingRef.current && !pausedRef.current && setBlocked(true), 2500);
    const timer = setTimeout(() => !player.current && setFallback(true), 6000);
    loadYT()
      .then((YT) => {
        if (cancelled || !host.current) return;
        if (player.current) {
          player.current.loadVideoById({ videoId, startSeconds: start() });
          return;
        }
        const el = document.createElement("div");
        host.current.appendChild(el);
        player.current = new YT.Player(el, {
          videoId,
          playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: start() },
          events: {
            onReady: () => { if (pausedRef.current) player.current?.pauseVideo?.(); },
            onStateChange: (e: { data: number }) => {
              if (e.data === 1) {
                playingRef.current = true;
                setBlocked(false); // 1 = tocando
                const d = player.current?.getDuration?.();
                if (d && !live) durationRef.current?.(videoId, d);
              }
              if (e.data === 0 && !live) endedRef.current(videoId); // 0 = acabou
            },
            onError: () => errorRef.current?.(),
          },
        });
      })
      .catch(() => setFallback(true));
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(check);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, music.startedAt]);

  useEffect(() => () => player.current?.destroy(), []);

  // pausar/continuar (o pause é compartilhado: quem está na sala para junto)
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    if (paused) p.pauseVideo?.();
    else if (live) p.playVideo?.();
  }, [paused, live]);

  // vídeo na TV: acompanha a câmera e o ângulo da parede
  useEffect(() => {
    if (live) return;
    const CW = 640;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = vid.current;
      const par = el?.parentElement;
      if (!el || !par) return;
      const t = tvRef.current?.();
      let ok = false;
      if (t) {
        const k = t.w / CW, ch = CW * t.h / t.w;
        const Wx = t.w * t.ax, Wy = t.w * t.ay, H = t.h * t.sc;
        const x0 = t.x, x1 = t.x + Wx, y0 = Math.min(t.y, t.y + Wy), y1 = Math.max(t.y + H, t.y + Wy + H);
        const vw = Math.max(0, Math.min(x1, par.clientWidth) - Math.max(x0, 0));
        const vh = Math.max(0, Math.min(y1, par.clientHeight) - Math.max(y0, 0));
        // usa a TV quando boa parte dela está à vista (o que passar da tela é cortado)
        ok = Wx > 60 && vw * vh > 0.45 * (x1 - x0) * (y1 - y0);
        if (ok) {
          el.style.height = `${ch}px`;
          el.style.setProperty("--ch", `${ch}px`);
          el.style.transform = `matrix(${t.ax * k},${t.ay * k},0,${t.sc * k},${t.x},${t.y})`;
        }
      }
      el.dataset.tv = ok ? "1" : "";
      const c = ctl.current;
      if (c) {
        if (ok && t) {
          const Wx2 = t.w * t.ax, Wy2 = t.w * t.ay, H2 = t.h * t.sc;
          c.style.display = "flex";
          c.style.left = `${t.x}px`; c.style.top = `${Math.min(t.y, t.y + Wy2)}px`;
          c.style.width = `${Wx2}px`; c.style.height = `${H2 + Math.abs(Wy2)}px`;
        } else c.style.display = "none";
      }
      if (!ok) { el.style.transform = ""; el.style.height = ""; }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  function listen() {
    const p = player.current;
    if (p) { p.unMute(); p.playVideo(); }
    setSmall(false);
    setBlocked(false);
    setTimeout(() => !playingRef.current && setBlocked(true), 2500);
  }

  const next = music.queue[0];
  const togglePause = () => (live ? setLocalPaused((v) => !v) : onTogglePause?.());
  const tvControls = (
    <div className="tv-ctl" ref={ctl} style={{ display: "none" }} onClick={onOpen}>
      <div className="tv-ctl-bar" onClick={(e) => e.stopPropagation()}>
        <button onClick={togglePause} title={paused ? "Continuar música" : "Pausar música (pra ouvir o piano)"} aria-label={paused ? "Continuar" : "Pausar"}>{paused ? "▶" : "⏸"}</button>
        {onSkip && !live && <button onClick={onSkip} title="Próxima música" aria-label="Próxima música">⏭</button>}
      </div>
    </div>
  );
  const videoEl = (
    <div className={`lp-video${small ? " small" : ""}`} ref={vid}>
      {fallback ? (paused ? <div className="lp-next">⏸ Música pausada</div> :
        <iframe
          key={videoId + music.startedAt}
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&start=${start()}&rel=0`}
          title="Música"
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      ) : (
        <div className="yt-host" ref={host} />
      )}
    </div>
  );
  return (
    <div className={`lazer-player ${small ? "small" : ""}`}>
      <div className="lp-head">
        <span>🎵 {music.title || "Tocando"}{live ? "" : ` · ${music.by}`}</span>
        <button className="lp-skip" onClick={togglePause} title={paused ? "Continuar música" : "Pausar música"} aria-label={paused ? "Continuar" : "Pausar"}>{paused ? "▶" : "⏸"}</button>
        {onSkip && !live && <button className="lp-skip" onClick={onSkip} title="Pular música" aria-label="Pular música">⏭</button>}
        <button onClick={onOpen} title="Fila e próxima música">＋ Fila{music.queue.length ? ` (${music.queue.length})` : ""}</button>
        <button onClick={() => setSmall((s) => !s)} title={small ? "Mostrar vídeo" : "Esconder vídeo"}>{small ? "▢" : "–"}</button>
      </div>
      {portal ? createPortal(videoEl, portal) : videoEl}
      {portal && createPortal(tvControls, portal)}
      {blocked && !fallback && (
        <button className="primary lp-listen" onClick={listen}>🔊 Toque aqui pra ouvir</button>
      )}
      {blocked && fallback && <div className="lp-next">Toque no vídeo pra ouvir 🔊</div>}
      {next && <div className="lp-next">Próxima: {next.title || "música de " + next.by}</div>}
    </div>
  );
}
