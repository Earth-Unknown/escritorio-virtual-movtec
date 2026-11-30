import { useEffect, useRef, useState } from "react";
import { OfficeEngine } from "../office/engine";
import type { MediaSession, OfficeUiState } from "../office/types";
import { StatusBar } from "./StatusBar";

const INITIAL_UI: OfficeUiState = {
  online: 1,
  reconnecting: false,
  nearby: [],
  inMeeting: false,
  muted: false,
  hasMic: true,
  needTap: false,
};

export function Office({ session }: { session: MediaSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OfficeEngine | null>(null);
  const [ui, setUi] = useState<OfficeUiState>(INITIAL_UI);
  const [showHint, setShowHint] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new OfficeEngine(canvas, session, setUi);
    engineRef.current = engine;
    engine.start();
    const hint = setTimeout(() => setShowHint(false), 6000);
    return () => {
      clearTimeout(hint);
      engine.stop();
      engineRef.current = null;
    };
  }, [session]);

  return (
    <div className="app">
      <header className="bar">
        <h1>
          Escritório <span className="accent">Movtec</span>
        </h1>
        <div className="online">{ui.reconnecting ? "reconectando…" : `${ui.online} online`}</div>
      </header>

      <div className="stage">
        <canvas ref={canvasRef} />
        <div className="hint" style={{ opacity: showHint ? 1 : 0 }}>
          Toque/clique no mapa ou use as setas (WASD) para andar
        </div>
        {ui.needTap && (
          <button className="primary tap" onClick={() => engineRef.current?.unlockAudio()}>
            🔊 Toque aqui para ativar o som
          </button>
        )}
      </div>

      <StatusBar ui={ui} onToggleMute={() => engineRef.current?.toggleMute()} />
    </div>
  );
}
