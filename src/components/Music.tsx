import { useEffect, useRef, useState } from "react";
import type { MusicState } from "../office/types";

const thumb = (id: string) => `https://i.ytimg.com/vi/${id}/default.jpg`;

/** Tocando agora + fila das próximas + colar link (toca já se estiver vazio, senão entra na fila). */
export function MusicModal({ music, onAdd, onSkip, onRemove, onStop, onClose }: {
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
  const playing = !!music?.videoId;

  // busca por nome (espera a pessoa parar de digitar)
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults([]); setSearching(false); return; }
    setSearching(true);
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/yt-search?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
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

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal wide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="board-head">
          <h3>🎵 Sala de Música</h3>
          <button className="x" onClick={onClose}>×</button>
        </div>

        {playing ? (
          <div className="np">
            <img src={thumb(music!.videoId!)} alt="" />
            <div className="np-info">
              <small>Tocando agora</small>
              <b>{music!.title || "Música do YouTube"}</b>
              <span className="muted-text">colocada por {music!.by}</span>
            </div>
            <button onClick={onSkip} title="Pular pra próxima">⏭</button>
          </div>
        ) : (
          <p className="muted-text">📻 A rádio lo-fi está tocando na sala. Cole um link do YouTube pra tocar a sua música (quando acabar, a rádio volta).</p>
        )}

        {queue.length > 0 && (
          <div className="queue">
            <label>Próximas ({queue.length})</label>
            {queue.map((q, i) => (
              <div key={q.id} className="q-item">
                <span className="q-n">{i + 1}</span>
                <img src={thumb(q.videoId)} alt="" />
                <div className="np-info">
                  <b>{q.title || "Música do YouTube"}</b>
                  <span className="muted-text">por {q.by}</span>
                </div>
                <button className="x" title="Tirar da fila" onClick={() => onRemove(q.id)}>×</button>
              </div>
            ))}
          </div>
        )}

        <label className="muted-text" style={{ fontSize: 12 }}>{playing ? "Adicionar a próxima" : "Colocar música"}</label>
        <input
          value={q}
          placeholder="🔎 Buscar música ou artista…"
          onChange={(e) => { setQ(e.target.value); setMsg(""); }}
        />
        {noSearch && <div className="muted-text" style={{ fontSize: 12 }}>A busca ainda não está ativada. Cole um link abaixo.</div>}
        {searching && <div className="muted-text" style={{ fontSize: 12 }}>Buscando…</div>}
        {results.length > 0 && (
          <div className="queue search-results">
            {results.map((r) => (
              <button key={r.id} className="q-item search-item" onClick={() => pick(r.id)}>
                <img src={thumb(r.id)} alt="" />
                <div className="np-info">
                  <b>{r.title}</b>
                  <span className="muted-text">{r.channel}</span>
                </div>
                <span className="sr-add">{playing ? "＋ Fila" : "▶"}</span>
              </button>
            ))}
          </div>
        )}
        {msg && <div className={msg.startsWith("Esse") || msg.startsWith("Não") ? "error" : "ok-msg"}>{msg}</div>}
        <details className="link-alt" open={noSearch}>
          <summary>Ou cole um link do YouTube</summary>
          <input
            value={url}
            inputMode="url"
            placeholder="https://www.youtube.com/watch?v=…"
            onChange={(e) => { setUrl(e.target.value); setMsg(""); }}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <button className="primary" disabled={!url.trim()} onClick={add}>{playing ? "＋ Pôr na fila" : "▶ Tocar"}</button>
        </details>
        <div className="modal-actions">
          {playing && <button onClick={() => { onStop(); onClose(); }}>⏹ Parar tudo</button>}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- player com a API do YouTube
interface YTPlayer {
  loadVideoById: (o: { videoId: string; startSeconds: number }) => void;
  playVideo: () => void;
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
export function LazerPlayer({ music, live = false, onOpen, onEnded, onDuration, onError }: {
  music: MusicState;
  /** rádio ao vivo (sem posição): sempre começa do "agora" */
  live?: boolean;
  onOpen: () => void;
  onEnded: (videoId: string) => void;
  onDuration?: (videoId: string, seconds: number) => void;
  onError?: () => void;
}) {
  const [small, setSmall] = useState(false);
  const [fallback, setFallback] = useState(false);
  /** o celular bloqueou o som automático: mostra o botão "Toque pra ouvir" */
  const [blocked, setBlocked] = useState(false);
  const playingRef = useRef(false);
  const host = useRef<HTMLDivElement>(null);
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
    const check = setTimeout(() => !cancelled && !playingRef.current && setBlocked(true), 2500);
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

  function listen() {
    const p = player.current;
    if (p) { p.unMute(); p.playVideo(); }
    setSmall(false);
    setBlocked(false);
    setTimeout(() => !playingRef.current && setBlocked(true), 2500);
  }

  const next = music.queue[0];
  return (
    <div className={`lazer-player ${small ? "small" : ""}`}>
      <div className="lp-head">
        <span>🎵 {music.title || "Tocando"}{live ? "" : ` · ${music.by}`}</span>
        <button onClick={onOpen} title="Fila e próxima música">＋ Fila{music.queue.length ? ` (${music.queue.length})` : ""}</button>
        <button onClick={() => setSmall((s) => !s)} title={small ? "Mostrar vídeo" : "Esconder vídeo"}>{small ? "▢" : "–"}</button>
      </div>
      {fallback ? (
        <iframe
          key={videoId + music.startedAt}
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&start=${start()}&rel=0`}
          title="Música"
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      ) : (
        <div className="yt-host" ref={host} />
      )}
      {blocked && !fallback && (
        <button className="primary lp-listen" onClick={listen}>🔊 Toque aqui pra ouvir</button>
      )}
      {blocked && fallback && <div className="lp-next">Toque no vídeo pra ouvir 🔊</div>}
      {next && <div className="lp-next">Próxima: {next.title || "música de " + next.by}</div>}
    </div>
  );
}
