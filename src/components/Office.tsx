import { useCallback, useEffect, useRef, useState } from "react";
import { OfficeEngine } from "../office/engine";
import { STATUS_COLORS, STATUS_LABELS } from "../office/sprite";
import type { AvatarClick, ChatMessage, MediaSession, OfficeUiState, Toast } from "../office/types";
import { ChatPanel, type ChatTarget } from "./ChatPanel";
import { PeoplePanel } from "./PeoplePanel";
import { StatusMenu } from "./StatusMenu";

const INITIAL_UI: OfficeUiState = {
  online: 1, reconnecting: false, people: [], zone: "", inPrivate: false,
  status: "disponivel", muted: false, hasMic: true, needTap: false,
};

type Panel = "people" | "chat" | null;

export function Office({ session }: { session: MediaSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OfficeEngine | null>(null);
  const [ui, setUi] = useState<OfficeUiState>(INITIAL_UI);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [menu, setMenu] = useState<AvatarClick | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [target, setTarget] = useState<ChatTarget>({ scope: "all" });
  const [unread, setUnread] = useState(0);
  const [showHint, setShowHint] = useState(true);
  const panelRef = useRef<Panel>(null);
  panelRef.current = panel;
  const seen = useRef(0);

  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new OfficeEngine(canvas, session, {
      onUi: setUi,
      onChat: (msgs) => {
        setMessages(msgs);
        const fresh = msgs.slice(seen.current).filter((m) => !m.mine).length;
        seen.current = msgs.length;
        if (panelRef.current !== "chat") setUnread((u) => u + fresh);
      },
      onToast: (t) => {
        setToasts((list) => [...list.slice(-3), t]);
        setTimeout(() => dismiss(t.id), 9000);
      },
      onAvatarClick: setMenu,
    });
    engineRef.current = engine;
    engine.start();
    seen.current = 0;
    setUnread(0);
    const hint = setTimeout(() => setShowHint(false), 7000);
    return () => {
      clearTimeout(hint);
      engine.stop();
      engineRef.current = null;
    };
  }, [session, dismiss]);

  const openPanel = (p: Panel) => {
    setPanel((cur) => (cur === p ? null : p));
    if (p === "chat") setUnread(0);
  };
  const messageTo = (id: string) => {
    setTarget({ scope: "dm", dmId: id });
    setPanel("chat");
    setUnread(0);
    setMenu(null);
  };
  const engine = () => engineRef.current;
  const menuPerson = menu ? ui.people.find((p) => p.id === menu.id) : null;
  const nearby = ui.people.filter((p) => p.nearby);

  return (
    <div className="app">
      <header className="bar top">
        <h1>Escritório <span className="accent">Movtec</span></h1>
        {ui.zone && <div className="zone-pill">{ui.inPrivate ? "🔒" : "📍"} {ui.zone}</div>}
        <div className="online">{ui.reconnecting ? "reconectando…" : `${ui.online} online`}</div>
      </header>

      <div className="main">
        <div className="stage">
          <canvas ref={canvasRef} />
          <div className="hint" style={{ opacity: showHint ? 1 : 0 }}>
            Toque no mapa para andar · toque numa pessoa para acenar
          </div>

          {menu && menuPerson && (
            <div className="avatar-menu" style={{ left: menu.sx, top: menu.sy }}>
              <div className="am-head">
                <span className="dot-status inline" style={{ background: STATUS_COLORS[menuPerson.status] }} />
                <b>{menuPerson.name}</b>
              </div>
              <div className="am-sub">{STATUS_LABELS[menuPerson.status]} · {menuPerson.zone}</div>
              <button onClick={() => engine()?.wave(menuPerson.id)}>👋 Acenar</button>
              <button onClick={() => engine()?.goTo(menuPerson.id)}>🚶 Ir até lá</button>
              <button onClick={() => messageTo(menuPerson.id)}>💬 Mensagem</button>
            </div>
          )}

          <div className="toasts">
            {toasts.map((t) => (
              <div key={t.id} className="toast">
                <button className="x" onClick={() => dismiss(t.id)}>×</button>
                <div className="toast-title">{t.title}</div>
                {t.body && <div className="toast-body">{t.body}</div>}
                <div className="toast-actions">
                  <button className="primary" onClick={() => { engine()?.goTo(t.fromId); dismiss(t.id); }}>🚶 Ir até lá</button>
                  {t.kind === "dm" && <button onClick={() => { messageTo(t.fromId); dismiss(t.id); }}>Responder</button>}
                  {t.kind === "wave" && <button onClick={() => { engine()?.wave(t.fromId); dismiss(t.id); }}>👋 Acenar de volta</button>}
                </div>
              </div>
            ))}
          </div>

          {ui.needTap && (
            <button className="primary tap" onClick={() => engine()?.unlockAudio()}>🔊 Toque aqui para ativar o som</button>
          )}
        </div>

        {panel && (
          <aside className="panel">
            <div className="panel-head">
              <b>{panel === "people" ? `Pessoas (${ui.people.length})` : "Chat"}</b>
              <button className="x" onClick={() => setPanel(null)}>×</button>
            </div>
            {panel === "people" ? (
              <PeoplePanel
                people={ui.people}
                onWave={(id) => engine()?.wave(id)}
                onGoTo={(id) => engine()?.goTo(id)}
                onMessage={messageTo}
              />
            ) : (
              <ChatPanel
                messages={messages}
                people={ui.people}
                target={target}
                onTarget={setTarget}
                onSend={(text, t) => engine()?.sendChat(text, t.scope, t.dmId)}
              />
            )}
          </aside>
        )}
      </div>

      <footer className="bar bottom">
        <StatusMenu status={ui.status} onChange={(s) => engine()?.setStatus(s)} />
        <div className="status-text">
          {nearby.length > 0 ? (
            <>🔊 {nearby.map((p, i) => (
              <span key={p.id}>{i > 0 && ", "}<b>{p.name}</b>{p.voice && p.voice !== "connected" ? (p.voice === "failed" ? " (falha)" : " (conectando…)") : ""}</span>
            ))}</>
          ) : ui.status !== "disponivel" ? (
            <span className="muted-text">{STATUS_LABELS[ui.status]} — voz desligada</span>
          ) : (
            <span className="muted-text">Ninguém por perto</span>
          )}
        </div>
        <button className={ui.muted || !ui.hasMic ? "off" : ""} onClick={() => engine()?.toggleMute()} disabled={!ui.hasMic} title="Microfone">
          {ui.muted || !ui.hasMic ? "🔇" : "🎙️"}
        </button>
        <button className={panel === "people" ? "active" : ""} onClick={() => openPanel("people")} title="Pessoas">
          👥 {ui.people.length || 1}
        </button>
        <button className={`badge-btn ${panel === "chat" ? "active" : ""}`} onClick={() => openPanel("chat")} title="Chat">
          💬{unread > 0 && <span className="badge">{unread}</span>}
        </button>
      </footer>
    </div>
  );
}
