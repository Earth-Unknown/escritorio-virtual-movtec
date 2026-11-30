import { useState } from "react";
import type { MusicState } from "../office/types";

/** Colar um link do YouTube para tocar na Sala de Lazer (pra todo mundo que estiver lá). */
export function MusicModal({ music, onPlay, onStop, onClose }: {
  music: MusicState | null;
  onPlay: (url: string) => boolean;
  onStop: () => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>🎵 Música da Sala de Lazer</h3>
        <p className="muted-text">Cole um link do YouTube. Começa a tocar pra todo mundo que estiver na Sala de Lazer.</p>
        <input
          value={url}
          inputMode="url"
          placeholder="https://www.youtube.com/watch?v=…"
          onChange={(e) => { setUrl(e.target.value); setError(""); }}
          onKeyDown={(e) => e.key === "Enter" && (onPlay(url) ? onClose() : setError("Esse link não parece do YouTube."))}
        />
        {error && <div className="error">{error}</div>}
        {music?.videoId && <div className="muted-text small-note">Tocando agora: colocada por {music.by}</div>}
        <div className="modal-actions">
          {music?.videoId && <button onClick={() => { onStop(); onClose(); }}>⏹ Parar pra todos</button>}
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!url.trim()} onClick={() => (onPlay(url) ? onClose() : setError("Esse link não parece do YouTube."))}>
            ▶ Tocar
          </button>
        </div>
      </div>
    </div>
  );
}

/** Player do YouTube que aparece só pra quem está dentro da Sala de Lazer, no ponto certo da música. */
export function LazerPlayer({ music, onChange }: { music: MusicState; onChange: () => void }) {
  const [small, setSmall] = useState(false);
  const start = Math.max(0, Math.floor((Date.now() - music.startedAt) / 1000));
  const src = `https://www.youtube.com/embed/${music.videoId}?autoplay=1&playsinline=1&start=${start}&rel=0`;
  return (
    <div className={`lazer-player ${small ? "small" : ""}`}>
      <div className="lp-head">
        <span>🎵 Sala de Lazer · {music.by}</span>
        <button onClick={onChange} title="Trocar música">🔁</button>
        <button onClick={() => setSmall((s) => !s)} title={small ? "Mostrar vídeo" : "Esconder vídeo"}>{small ? "▢" : "–"}</button>
      </div>
      <iframe
        key={music.videoId! + music.startedAt}
        src={src}
        title="Música"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
