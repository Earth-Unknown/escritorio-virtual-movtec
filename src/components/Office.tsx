import { SpotifyPanel } from "./SpotifyPanel";
import { MOODS } from "../office/mood";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { OfficeEngine } from "../office/engine";
import { DEFAULT_DAILY, DEFAULT_ONBOARDING, TEAMS } from "../config";
import { BOARDS, zoneById } from "../office/world";
import type { FarmTool, Seed } from "../office/garden";
import { MusicModal, LazerPlayer } from "./Music";

/** Rádio lo-fi ao vivo: toca na Sala de Música sempre que ninguém colocou música própria. */
const RADIO_IDS = ["jfKfPfyJRdk", "5qap5aO4i9A", "4xDzrJKXOOY"];
import { MuralPanel } from "./MuralPanel";
import { MURALS } from "../office/world";
import { CafeMenu } from "./CafeMenu";
import { Pong, RankList } from "./Pong";
import { GameBoundary } from "./GameBoundary";
const BoardGames = lazy(() => import("./BoardGames").then(m=>({default:m.BoardGames})));
import { Shop } from "./Shop";
import { TvModal } from "./TvModal";
import { WhiteboardModal } from "./WhiteboardModal";
import { STATUS_COLORS, STATUS_LABELS } from "../office/look";
import type { AvatarClick, ChatMessage, KnockPrompt, MediaSession, OfficeUiState, Profile, Toast } from "../office/types";
import { AvatarEditor } from "./AvatarEditor";
import { saveProfile } from "./Login";
import { ChatPanel, type ChatTarget } from "./ChatPanel";
import { DailyEditor } from "./DailyEditor";
import { PianoPanel } from "./PianoPanel";
import { CloudQuiz } from "./CloudQuiz";
import { AvatarCanvas } from "./AvatarCanvas";
import { WorkEditor } from "./WorkEditor";
import { formatShift, onShiftNow } from "../office/work";
import { teamName } from "../config";
import { PeoplePanel } from "./PeoplePanel";
import { StatusMenu } from "./StatusMenu";

const INITIAL_UI: OfficeUiState = {
  online: 1, reconnecting: false, people: [], groups: [], myUid: "", zone: "", inPrivate: false,
  status: "disponivel", muted: true, hasMic: false, needTap: false,
  zoneId: "", overview: false, daily: { ...DEFAULT_DAILY, updatedAt: 0 }, onb: { ...DEFAULT_ONBOARDING, updatedAt: 0 }, lights: { mode: "on", color: "#a855f7", updatedAt: 0 }, atPiano: false,
  myTeam: TEAMS[0].id, music: null, tvInfo: {}, mural: [], freeCam: false, myDesk: null, deskOwners: {},
};

const INTERACTIONS = { sit: "Sentar", stand: "Levantar", coffee: "Abrir cardápio", fridge: "Abrir geladeira", pong: "Jogar pingue-pongue", chess: "Jogar xadrez", ttt: "Jogar jogo da velha", pool: "Jogar sinuca" };

type Panel = "people" | "chat" | null;

export function Office({ session }: { session: MediaSession }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [tvOpen, setTvOpen] = useState<string | null>(null);
  const [gameMin, setGameMin] = useState(false);
  const [resetAsk, setResetAsk] = useState(false);
  const [boardOpen, setBoardOpen] = useState<string | null>(null);
  const [, setBoardVersion] = useState(0);
  const [musicOpen, setMusicOpen] = useState(false);
  const [radioMuted, setRadioMuted] = useState(false);
  const [radioIndex, setRadioIndex] = useState(0);
  const [rankOpen, setRankOpen] = useState(false);
  const [muralOpen, setMuralOpen] = useState(false);
  const [muralBoard, setMuralBoard] = useState("mural");
  const [shopOpen, setShopOpen] = useState(false);
  const [workOpen, setWorkOpen] = useState(false);
  const [shopDesk, setShopDesk] = useState<string | null>(null);
  const engineRef = useRef<OfficeEngine | null>(null);
  const [ui, setUi] = useState<OfficeUiState>(INITIAL_UI);
  const [gardenMessage,setGardenMessage]=useState("");
  const [tool,setTool]=useState<FarmTool>("plantar");
  const inGarden=["jardim","pomar","jardim-sul"].includes(ui.zoneId);
  const [seed,setSeed]=useState<Seed>("flor");
  useEffect(() => {
    const m = ui.music;
    if (ui.zoneId !== "musica" || !m?.videoId || !m.duration) return;
    const over = m.startedAt + (m.duration + 2) * 1000 - Date.now();
    if (over <= 0) { engine()?.nextMusic(m.videoId); return; }
    const t = setTimeout(() => engine()?.nextMusic(m.videoId), over);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.zoneId, ui.music?.videoId, ui.music?.startedAt, ui.music?.duration]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [menu, setMenu] = useState<AvatarClick | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [target, setTarget] = useState<ChatTarget>({ scope: "all" });
  const [unread, setUnread] = useState(0);
  const [showHint, setShowHint] = useState(true);
  const [editDaily, setEditDaily] = useState(false);
  const [editOnb, setEditOnb] = useState(false);
  const [knock, setKnock] = useState<KnockPrompt | null>(null);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [editLook, setEditLook] = useState<Profile | null>(null);
  const profileRef = useRef<Profile>(session.profile);
  const dailyUrlRef = useRef("");
  dailyUrlRef.current = ui.daily.url;
  // abrir o Meet deixa você focado: ninguém do escritório fala nem é ouvido por cima da reunião
  const [inMeet, setInMeet] = useState(false);
  const goMeet = () => { engineRef.current?.setStatus("focado"); setInMeet(true); };
  // avisa quando sai versão nova (aba antiga não recebe ranking, etc.)
  const [newVersion, setNewVersion] = useState(false);
  useEffect(() => {
    const sig = (html: string) => (html.match(/assets\/[^"']+\.js/g) ?? []).join("|");
    let first = "";
    const check = async () => {
      try {
        const html = await (await fetch("/?v=" + Date.now(), { cache: "no-store" })).text();
        const cur = sig(html);
        if (!cur) return;
        if (!first) first = cur;
        else if (cur !== first) setNewVersion(true);
      } catch { /* sem rede: tenta depois */ }
    };
    void check();
    const t = window.setInterval(check, 120000);
    return () => clearInterval(t);
  }, []);
  const goMeetRef = useRef(goMeet);
  goMeetRef.current = goMeet;
  const panelRef = useRef<Panel>(null);
  panelRef.current = panel;
  const seen = useRef(0);

  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  useEffect(() => {
    const canvas = canvasRef.current, overlay = overlayRef.current;
    if (!canvas || !overlay) return;
    const engine = new OfficeEngine(canvas, overlay, session, {
      onUi: setUi,
      onChat: (msgs) => {
        setMessages(msgs);
        const fresh = msgs.slice(seen.current).filter((m) => !m.mine).length;
        seen.current = msgs.length;
        if (panelRef.current !== "chat") setUnread((u) => u + fresh);
      },
      onToast: (t) => {
        setToasts((list) => [...list.filter((x) => x.id !== t.id).slice(-3), t]);
        setTimeout(() => dismiss(t.id), t.kind === "knock" || t.kind === "poke" || t.kind === "pong" || t.kind === "board" ? 30000 : 9000);
      },
      onKnockPrompt: setKnock,
      onCloud: () => setCloudOpen(true),
      onScreen: (id) => (id === "lazer" ? setMusicOpen(true) : id === "pong" ? setRankOpen(true) : setTvOpen(id)),
      onBoard: setBoardOpen,
      onBoardChange: () => setBoardVersion((v) => v + 1),
      onMural: (id) => { setMuralBoard(id); setMuralOpen(true); },
      onDesk: (id) => { setShopDesk(id); setShopOpen(true); engineRef.current?.focusDesk(id); },
      onAvatarClick: setMenu,
      onDailyClick: () => {
        // telão: abre o Meet se tiver link, senão abre o editor
        if (dailyUrlRef.current) { goMeetRef.current(); window.open(dailyUrlRef.current, "_blank", "noopener"); }
        else setEditDaily(true);
      },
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

  const wardrobeOpen = editLook !== null;
  useEffect(() => { engineRef.current?.setWardrobeOpen(wardrobeOpen); }, [wardrobeOpen]);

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
  useEffect(() => {
    engineRef.current?.equipGardenTool(inGarden ? tool : undefined, seed, setGardenMessage);
    setGardenMessage("");
  }, [tool, seed, inGarden]);
  const menuPerson = menu ? ui.people.find((p) => p.id === menu.id) : null;
  const nearby = ui.people.filter((p) => p.nearby);

  return (
    <div className="app">
      <header className="bar top">
        <h1 className="office-brand"><span>Movtec</span><small>Escritório</small></h1>
        {newVersion && (
          <button className="daily-btn" onClick={() => location.reload()} title="Tem versão nova">🔄 Nova versão · <b>Recarregar</b></button>
        )}
        {inMeet && ui.status === "focado" && (
          <button className="daily-btn" onClick={() => { engine()?.setStatus("disponivel"); setInMeet(false); }} title="Saí do Meet">
            🎧 No Meet (focado) · <b>Voltar</b>
          </button>
        )}
        {ui.zone && <div className="zone-pill">{ui.inPrivate ? "🔒" : "📍"} {ui.zone}</div>}
        {ui.daily.url ? (
          <a className="daily-btn" href={ui.daily.url} target="_blank" rel="noopener noreferrer" title="Entrar no Meet" onClick={goMeet}>
            🎥 <span className="hide-sm">{ui.daily.title}</span>
          </a>
        ) : (
          <button className="daily-btn" onClick={() => setEditDaily(true)} title="Adicionar link da Daily">
            🎥 <span className="hide-sm">{ui.daily.title}</span> +
          </button>
        )}
        <button className="mural-btn" title="Música e Spotify" onClick={() => setMusicOpen(true)}>🎵 <span className="hide-sm">Música</span></button>
        <button className="mural-btn" onClick={() => { setMuralBoard(MURALS.find((m) => m.id === session.profile.team)?.id ?? "mural"); setMuralOpen(true); }} title="Links e recados da equipe">
          📌 <span className="hide-sm">Links</span>{ui.mural.length > 0 && <small>{ui.mural.length}</small>}
        </button>
        <button className="mural-btn" onClick={() => { setShopDesk(null); setShopOpen(true); const id = engineRef.current?.myDeskId(); if (id) engineRef.current?.focusDesk(id); }} title="Montar a sua mesa">
          🛍️ <span className="hide-sm">Minha mesa</span>
        </button>
        <div className="online">{ui.reconnecting ? "reconectando…" : `${ui.online} online`}</div>
      </header>

      <div className="main">
        <div className="stage">
          <canvas ref={canvasRef} />
          <div className="overlay" ref={overlayRef} />
          <div className="hint" style={{ opacity: showHint ? 1 : 0 }}>
            Arraste para olhar o escritório · toque para andar · numa cadeira para sentar
          </div>

          {menu && menuPerson && (() => {
            const w = menuPerson.work, shift = w ? formatShift(w) : "", now = onShiftNow(w);
            const where = w?.where ?? "escritorio";
            const tn = teamName(menuPerson.team);
            const role = w?.role && w.role.toLowerCase() !== tn.toLowerCase() ? w.role : "";
            return (
              <div className={"avatar-menu" + (menu.sy < 340 ? " below" : "")} style={{ left: `clamp(140px, ${menu.sx}px, calc(100% - 140px))`, top: menu.sy }}>
                <div className="am-top">
                  <div className="am-photo"><AvatarCanvas name={menuPerson.name} look={menuPerson.look} pixel={2} bust /></div>
                  <div className="am-id">
                    <div className="am-head">
                      <span className="dot-status inline" style={{ background: STATUS_COLORS[menuPerson.status] }} />
                      <b>{menuPerson.name}</b> {menuPerson.mood}
                    </div>
                    <div className="am-sub">{tn}{role && ` · ${role}`}</div>
                    <div className="am-sub">{STATUS_LABELS[menuPerson.status]}</div>
                  </div>
                </div>
                <div className={`am-chip ${where}`}>
                  {where === "cliente" ? `🤝 ${w?.company?.trim() || "Empresa cliente"}`
                    : where === "home" ? "🏠 Home office" : `🏢 Escritório · ${menuPerson.zone}`}
                </div>
                <div className="am-shift">
                  <span>🗓 {shift || "Escala não informada"}</span>
                  {now !== undefined && <small className={now ? "on" : "off"}>{now ? "🟢 Em expediente agora" : "⚪ Fora do horário"}</small>}
                </div>
                {menuPerson.isMe ? (
                  <button className="primary" onClick={() => { setMenu(null); setWorkOpen(true); }}>✏️ Editar meu perfil</button>
                ) : (
                <div className="am-actions">
                  <button onClick={() => engine()?.wave(menuPerson.id)}><span>👋</span>Acenar</button>
                  <button onClick={() => engine()?.poke(menuPerson.id)}><span>👉</span>Cutucar</button>
                  <button disabled={!menuPerson.nearby} onClick={() => engine()?.requestHug(menuPerson.id)}><span>🤗</span>Abraçar</button>
                  <button onClick={() => engine()?.goTo(menuPerson.id)}><span>🚶</span>Ir lá</button>
                  <button onClick={() => messageTo(menuPerson.id)}><span>💬</span>Msg</button>
                </div>
                )}
              </div>
            );
          })()}

          <div className="toasts">
            {toasts.map((t) => (
              <div key={t.id} className={`toast ${t.kind}`}>
                <button className="x" onClick={() => dismiss(t.id)}>×</button>
                <div className="toast-title">{t.title}</div>
                {t.body && <div className="toast-body">{t.body}</div>}
                {t.kind === "hug" && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.answerHug(t, true); dismiss(t.id); }}>Aceitar abraço</button>
                    <button onClick={() => { engine()?.answerHug(t, false); dismiss(t.id); }}>Recusar</button>
                  </div>
                )}
                {t.kind === "knock" && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.answerKnock(t, true); dismiss(t.id); }}>✅ Pode entrar</button>
                    <button onClick={() => { engine()?.answerKnock(t, false); dismiss(t.id); }}>Agora não</button>
                  </div>
                )}
                {t.kind === "enter" && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.wave(t.fromId); dismiss(t.id); }}>👋 Acenar</button>
                  </div>
                )}
                {t.kind === "pong" && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.acceptPong(t.requestId ?? ""); dismiss(t.id); }}>🏓 Jogar</button>
                    <button onClick={() => { engine()?.declinePong(t.requestId ?? ""); dismiss(t.id); }}>Agora não</button>
                  </div>
                )}
                {t.kind === "board" && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.acceptBoard(t.requestId ?? ""); dismiss(t.id); }}>🎲 Jogar</button>
                    <button onClick={() => { engine()?.declineBoard(t.requestId ?? ""); dismiss(t.id); }}>Agora não</button>
                  </div>
                )}
                {t.kind === "poke" && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.setStatus("disponivel"); dismiss(t.id); }}>✅ Ficar disponível</button>
                    <button onClick={() => { engine()?.goTo(t.fromId); dismiss(t.id); }}>🚶 Ir até lá</button>
                    <button onClick={() => { messageTo(t.fromId); dismiss(t.id); }}>💬 Responder</button>
                  </div>
                )}
                {(t.kind === "wave" || t.kind === "dm") && (
                  <div className="toast-actions">
                    <button className="primary" onClick={() => { engine()?.goTo(t.fromId); dismiss(t.id); }}>🚶 Ir até lá</button>
                    {t.kind === "dm" && <button onClick={() => { messageTo(t.fromId); dismiss(t.id); }}>Responder</button>}
                    {t.kind === "wave" && <button onClick={() => { engine()?.wave(t.fromId); dismiss(t.id); }}>👋 Acenar de volta</button>}
                  </div>
                )}
              </div>
            ))}
          </div>

          {cloudOpen && ui.powerOut && <CloudQuiz onClose={() => setCloudOpen(false)} onFixed={() => engine()?.fixPower()} onFailed={() => engine()?.failPower()} />}
          {knock?.zoneId === "banheiro" && <BathKeypad off={!!ui.powerOut} onClose={() => engine()?.closeKnock()} onTry={c => engine()?.tryBathCode(c) ?? false} />}
          {knock && knock.zoneId !== "banheiro" && (
            <div className="daily-card knock-card">
              <div className="daily-info">
                <b>🔒 {knock.zoneName}</b>
                <span className="muted-text">
                  {knock.state === "waiting" ? "Aguardando alguém liberar…"
                    : knock.state === "nobody" ? `Ninguém de ${knock.teamName} está online pra liberar`
                    : `Sala da equipe ${knock.teamName}`}
                </span>
              </div>
              {knock.state === "ask" && <button className="primary" onClick={() => engine()?.requestEntry()}>🚪 Pedir pra entrar</button>}
              {knock.state === "nobody" && <button onClick={() => engine()?.requestEntry()}>Tentar de novo</button>}
              <button className="ghost" onClick={() => engine()?.closeKnock()} title="Fechar">×</button>
            </div>
          )}

          {ui.zoneId === "daily" && !knock && (
            <div className="daily-card">
              <div className="daily-info">
                <b>🎥 {ui.daily.title}</b>
                <span className="muted-text">{ui.daily.time || "Sala de Reunião"}</span>
              </div>
              {ui.daily.url ? (
                <a className="daily-join" href={ui.daily.url} target="_blank" rel="noopener noreferrer" onClick={goMeet}>Entrar no Meet</a>
              ) : (
                <button className="primary" onClick={() => setEditDaily(true)}>Adicionar link</button>
              )}
              <button className="ghost" onClick={() => setEditDaily(true)} title="Editar Daily">✏️</button>
            </div>
          )}

          {ui.atPiano && !ui.powerOut && <PianoPanel onNote={(n) => engine()?.playPiano(n)} onClose={() => engine()?.interact()} />}

          {ui.zoneId === "musica" && !knock && !ui.atPiano && (
            <div className="daily-card lights-card">
              <b>💡 Luzes da sala</b>
              <div className="lights-row">
                <button className={ui.lights.mode === "on" ? "active" : ""} onClick={() => engine()?.setLights("on")}>☀️ Normal</button>
                <button className={ui.lights.mode === "off" ? "active" : ""} onClick={() => engine()?.setLights("off")}>🌙 Apagar</button>
                <button className={ui.lights.mode === "party" ? "active" : ""} onClick={() => engine()?.setLights("party")}>🌈 Várias cores</button>
              </div>
              <div className="lights-row">
                <span className="muted-text">Cor única:</span>
                {["#a855f7", "#3b82f6", "#22c55e", "#facc15", "#f97316", "#ef4444", "#ec4899"].map((c) => (
                  <button key={c} className={"swatch" + (ui.lights.mode === "color" && ui.lights.color === c ? " active" : "")}
                    style={{ background: c }} aria-label={"Luz " + c} onClick={() => engine()?.setLights("color", c)} />
                ))}
              </div>
            </div>
          )}

          {ui.zoneId === "onboarding" && !knock && (
            <div className="daily-card">
              <div className="daily-info">
                <b>🎓 {ui.onb.title}</b>
                <span className="muted-text">{ui.onb.time || "Sala de Onboarding"}</span>
              </div>
              {ui.onb.url ? (
                <a className="daily-join" href={ui.onb.url} target="_blank" rel="noopener noreferrer" onClick={goMeet}>Entrar no Meet</a>
              ) : (
                <button className="primary" onClick={() => setEditOnb(true)}>Adicionar link</button>
              )}
              <button className="ghost" onClick={() => setEditOnb(true)} title="Editar Meet do Onboarding">✏️</button>
            </div>
          )}

          <div className="zoom">
            <button onClick={() => engine()?.zoomBy(1.2)} title="Aproximar">＋</button>
            <button onClick={() => engine()?.zoomBy(1 / 1.2)} title="Afastar">－</button>
            {(ui.freeCam || ui.overview) && (
              <button className="active" onClick={() => engine()?.recenter()} title="Voltar pra mim">🎯</button>
            )}
            <button
              className={ui.overview ? "active" : ""}
              onClick={() => engine()?.setOverview(!ui.overview)}
              title={ui.overview ? "Voltar pro meu bonequinho" : "Ver o escritório inteiro"}
            >
              🗺️
            </button>
          </div>

          {ui.edit?.on && <div className="edit-bar" role="group" aria-label="Editar layout">
            <b>✏️ Editar layout</b>
            <span>{ui.edit.sel ? <>Selecionado: <b>{ui.edit.selLabel}</b></> : "Nada selecionado"}</span>
            {ui.edit.msg && <small>{ui.edit.msg}</small>}
            <div className="edit-pad">
              <button disabled={!ui.edit.sel} onClick={() => engine()?.editNudge(-1, 0)} aria-label="Esquerda">◀</button>
              <button disabled={!ui.edit.sel} onClick={() => engine()?.editNudge(0, -1)} aria-label="Cima">▲</button>
              <button disabled={!ui.edit.sel} onClick={() => engine()?.editNudge(0, 1)} aria-label="Baixo">▼</button>
              <button disabled={!ui.edit.sel} onClick={() => engine()?.editNudge(1, 0)} aria-label="Direita">▶</button>
              {ui.edit.canRemove && <button onClick={() => engine()?.editRemove()}>🗑 Tirar</button>}
            </div>
            {ui.edit.removed.map(r => <button key={r.key} onClick={() => engine()?.editRestore(r.key)}>↩ Recolocar {r.label}</button>)}
            <div className="edit-pad">
              <button onClick={() => { if (resetAsk) { engine()?.editReset(); setResetAsk(false); } else setResetAsk(true); }}>{resetAsk ? "Confirmar: voltar ao original" : "Restaurar padrão"}</button>
              <button className="primary" onClick={() => engine()?.setEdit(false)}>Concluir</button>
            </div>
          </div>}
          {ui.playing && <div className={"game-dock"+(gameMin?" min":"")}><button className="dock-toggle" onClick={()=>setGameMin(v=>!v)} title="Minimizar/expandir o jogo">{gameMin?"▲ Jogo":"▼ Minimizar"}</button>{ui.boardOpen ? <GameBoundary fallback={<div className="pong-panel"><p>Não foi possível carregar os jogos. Instale as dependências do escritório e recarregue.</p><button onClick={()=>engine()?.closeBoard()}>Fechar</button></div>}><Suspense fallback={<div className="pong-panel">Carregando jogos…</div>}><BoardGames kind={ui.boardOpen} close={() => engine()?.closeBoard()} api={{
            people: ui.people.filter(x => !x.isMe).map(x => ({ id: x.id, name: x.name, zone: x.zone })),
            rank: ui.boardRank?.[ui.boardOpen] ?? {}, game: ui.boardGame ?? null, myName: (ui.people.find(x => x.isMe)?.name ?? ""),
            invite: (id) => engine()?.boardInvite(id), send: (d) => engine()?.boardSend(d),
            listen: (fn) => engine()?.boardListen(fn) ?? (() => {}), report: (k, id, w, l) => engine()?.boardReport(k, id, w, l),
          }} /></Suspense></GameBoundary> : <Pong close={() => engine()?.closePong()} api={{
            people: ui.people.filter(x => !x.isMe).map(x => ({ id: x.id, name: x.name, zone: x.zone })),
            rank: ui.pongRank ?? {}, game: ui.pongGame ?? null, myName: (ui.people.find(x => x.isMe)?.name ?? ""),
            invite: (id) => engine()?.pongInvite(id), send: (d) => engine()?.pongSend(d),
            listen: (fn) => engine()?.pongListen(fn) ?? (() => {}), report: (w, r) => engine()?.pongReport(w, r), reportCpu: (w) => engine()?.pongReportCpu(w),
          }} />}</div>}<div className="office-actions">
            {inGarden && <div className="garden-tools" role="group" aria-label="Ferramentas de cultivo">
              <label>Sementes <select aria-label="Semente" value={seed} onChange={e=>setSeed(e.target.value as Seed)}>
                <option value="trigo">Trigo</option><option value="abobora">Abóbora</option><option value="milho">Milho</option><option value="flor">Flor</option><option value="horta">Cenoura</option><option value="ervilha">Ervilha</option><option value="orquidea">Orquídea</option>
                <option value="bromelia">Bromélia</option><option value="macieira">Macieira</option><option value="laranjeira">Laranjeira</option><option value="arvore">Árvore</option>
              </select></label>
              {([["cavar","⛏️","Cavar"],["plantar","🌱","Plantar"],["regar","💧","Regar"],["colher","🧺","Colher"],["flores","🌷","Flores"],["pedras","🪨","Pedras"],["retirar","🌿","Restaurar"]] as const).map(([action,icon,label]) =>
                <button key={action} aria-pressed={tool===action} onClick={()=>setTool(action)}>
                  <span aria-hidden="true">{icon}</span>{label}
                </button>)}
              <span role="status">{gardenMessage || ({cavar:"Toque no gramado para abrir um canteiro.",flores:"Toque no gramado para montar um arranjo.",pedras:"Toque no gramado para fazer um caminho.",retirar:"Toque num terreno personalizado para restaurar a grama.",plantar:"Toque num lote vazio para semear.",regar:"Toque na muda para regar.",colher:"Toque na planta madura para colher."}[tool])}</span>
            </div>}
            {ui.interaction && <button onClick={() => engine()?.interact()}><kbd>E</kbd> {INTERACTIONS[ui.interaction]}</button>}
            <select aria-label="Locomoção" title="Como se deslocar" value={ui.ride??"pe"} onChange={e=>engine()?.setRide(e.target.value==="skate"?"skate":e.target.value==="patins"?"patins":undefined)}>
              <option value="pe">A pé</option><option value="skate">Skate</option><option value="patins">Patins</option>
            </select>
            <button aria-pressed={!!ui.runMode} onClick={() => engine()?.toggleRun()} title="Segure Shift para correr temporariamente">Correr</button>
            <button onClick={() => engine()?.dance()} title="Dance por 8 segundos ou clique de novo para parar">🕺 Dançar</button>
            <button onClick={() => engine()?.wave()}><kbd>F</kbd> Acenar</button>
            <button aria-pressed={!!ui.edit?.on} onClick={() => engine()?.setEdit(!ui.edit?.on)} title="Mover mesas, mural e data center">✏️ Layout</button>
          </div>

          {ui.cafeOpen && <CafeMenu
            fridge={!!ui.cafeFridge}
            sound={ui.cafeSound ?? true}
            onSound={enabled => engine()?.setCafeSound(enabled)}
            onOrder={item => engine()?.orderCafe(item)}
            onClose={() => engine()?.closeCafe()}
          />}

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
                onPoke={(id) => engine()?.poke(id)}
                onGoTo={(id) => engine()?.goTo(id)}
                onMessage={messageTo}
              />
            ) : (
              <ChatPanel
                messages={messages}
                people={ui.people}
                target={target}
                onTarget={setTarget}
                groups={ui.groups}
                onCreateGroup={(name, ids) => { const id = engine()?.createGroup(name, ids); if (id) setTarget({ scope: "group", gid: id }); }}
                myUid={ui.myUid}
                onLeaveGroup={(gid) => { engine()?.leaveGroup(gid); setTarget({ scope: "all" }); }}
                onDeleteGroup={(gid) => { engine()?.deleteGroup(gid); setTarget({ scope: "all" }); }}
                onUpdateGroup={(gid, patch) => engine()?.updateGroup(gid, patch)}
                onSend={(text, t, img) => engine()?.sendChat(text, t.scope, t.dmId, t.gid, img)}
              />
            )}
          </aside>
        )}
      </div>

      {ui.zoneId === "musica" && !ui.powerOut && !radioMuted && (ui.music?.videoId ? (
        <LazerPlayer music={ui.music} onOpen={() => setMusicOpen(true)}
          onSkip={() => engine()?.nextMusic()}
          onTogglePause={() => engine()?.toggleMusicPause()}
          getTv={() => engine()?.tvPlacement() ?? null}
          onEnded={(vid) => engine()?.nextMusic(vid)}
          onDuration={(vid, sec) => engine()?.setMusicDuration(vid, sec)} />
      ) : (
        <LazerPlayer key={radioIndex} live
          music={{ videoId: RADIO_IDS[radioIndex % RADIO_IDS.length], title: "Rádio Lo-fi · sempre tocando", startedAt: 0, by: "Escritório", updatedAt: 0, queue: [] }}
          onOpen={() => setMusicOpen(true)} onEnded={() => {}}
          onError={() => setRadioIndex((i) => i + 1)} />
      ))}
      {rankOpen && (
        <div className="modal-bg" onClick={() => setRankOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="board-head"><h3>🏆 Ranking do Ping Pong</h3><button className="x" onClick={() => setRankOpen(false)}>×</button></div>
            <RankList rank={ui.pongRank ?? {}} me={(ui.people.find(x => x.isMe)?.name ?? "")} />
            <p className="muted-text">Pra jogar, chegue na mesa de ping pong e toque em "Jogar pingue-pongue".</p>
          </div>
        </div>
      )}
      {musicOpen && (
        <MusicModal
          inRoom={ui.zoneId === "musica"}
          muted={radioMuted} resume={() => setRadioMuted(false)}
          spotify={<SpotifyPanel messages={messages} user={session.profile.name}
            listen={() => setRadioMuted(true)} share={text => engine()?.sendChat(text, "all")} />}
          music={ui.music}
          onAdd={(u) => engine()?.addMusic(u) ?? false}
          onSkip={() => engine()?.nextMusic()}
          onRemove={(id) => engine()?.removeFromQueue(id)}
          onStop={() => engine()?.stopMusic()}
          onClose={() => setMusicOpen(false)}
        />
      )}
      {shopOpen && (
        <Shop
          key={shopDesk ?? "me"}
          myTeam={ui.myTeam}
          myDesk={ui.myDesk}
          viewDeskId={shopDesk}
          decorOf={(id) => engine()?.deskDecor(id) ?? null}
          owners={ui.deskOwners}
          onClaim={(id) => engine()?.claimDesk(id) ?? false}
          onAdd={() => engine()?.addExtraDesk()??"Escritório indisponível."}
          onRelease={() => engine()?.releaseDesk()}
          onAssign={(id, name) => engine()?.assignDesk(id, name) ?? ""}
          onReleaseDesk={(id) => engine()?.releaseDeskOf(id)}
          names={ui.people.filter(x => !x.isMe).map(x => x.name)}
          onChange={(p) => engine()?.updateMyDesk(p)}
          onFocus={(id) => engine()?.focusDesk(id)}
          onClose={() => { setShopOpen(false); engine()?.recenter(); }}
        />
      )}
      {muralOpen && (
        <MuralPanel
          items={ui.mural}
          boards={MURALS}
          board={muralBoard}
          onBoard={setMuralBoard}
          onAdd={(t, u, c) => !!engine()?.addMural(t, u, c, muralBoard)}
          onRemove={(id) => engine()?.removeMural(id)}
          onClose={() => setMuralOpen(false)}
        />
      )}
      {tvOpen && (
        <TvModal
          zoneName={zoneById(tvOpen)?.name ?? ""}
          img={engine()?.tvImage(tvOpen) ?? null}
          by={ui.tvInfo[tvOpen]?.by}
          canEdit={!!engine()?.canEditTv(tvOpen)}
          onSave={(img) => engine()?.setTv(tvOpen, img)}
          onClose={() => setTvOpen(null)}
        />
      )}
      {boardOpen && (
        <WhiteboardModal
          name={BOARDS.find((b) => b.id === boardOpen)?.name ?? "Quadro"}
          strokes={engine()?.board(boardOpen).strokes ?? []}
          onStroke={(s) => engine()?.addStroke(boardOpen, s)}
          onClear={() => engine()?.clearBoard(boardOpen)}
          onClose={() => setBoardOpen(null)}
        />
      )}

      {editLook && (
        <div className="modal-bg" onClick={() => setEditLook(null)}>
          <div className="modal wardrobe-shell" role="dialog" aria-modal="true" aria-labelledby="wardrobe-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="wardrobe-title">Meu personagem</h3>
            <AvatarEditor profile={editLook} onChange={setEditLook} />
            <div className="modal-actions">
              <button onClick={() => setEditLook(null)}>Cancelar</button>
              <button
                className="primary"
                disabled={!editLook.name.trim() || !editLook.look.model}
                onClick={() => {
                  const p = { ...editLook, name: editLook.name.trim() };
                  profileRef.current = p;
                  saveProfile(p);
                  engine()?.updateProfile(p);
                  setEditLook(null);
                }}
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {workOpen && <WorkEditor work={ui.work} onSave={(w) => engine()?.setWork(w)} onClose={() => setWorkOpen(false)} />}

      {editOnb && (
        <DailyEditor
          daily={ui.onb}
          heading="🎓 Meet do Onboarding"
          hint="O link do Meet fica visível pra todo mundo na Sala de Onboarding."
          onSave={(d) => engine()?.setOnboarding(d)}
          onClose={() => setEditOnb(false)}
        />
      )}

      {editDaily && (
        <DailyEditor daily={ui.daily} onSave={(d) => engine()?.setDaily(d)} onClose={() => setEditDaily(false)} />
      )}

      <footer className="bar bottom">
        <StatusMenu status={ui.status} onChange={(s) => engine()?.setStatus(s)} />
        <button className="office-mood" title="Meu perfil: onde estou, empresa e escala" onClick={() => setWorkOpen(true)}>🪪 Perfil</button>
        <select className="office-mood" aria-label="Como você está hoje?" title="Como você está hoje?" value={ui.mood ?? ""} onChange={e => engine()?.setMood(e.target.value)}>
          <option value="">☀ Humor do dia</option>
          {MOODS.map(([emoji,label]) => <option key={emoji} value={emoji}>{emoji} {label}</option>)}
        </select>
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
        <button className={ui.muted || !ui.hasMic ? "off" : ""} onClick={() => engine()?.toggleMute()} aria-label={ui.muted || !ui.hasMic ? "Ativar microfone" : "Silenciar microfone"} title="Microfone">
          {ui.muted || !ui.hasMic ? "🔇" : "🎙️"}
        </button>
        <button onClick={() => setEditLook({ ...profileRef.current })} title="Escolher personagem">👕</button>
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

/** Teclado de senha da porta do banheiro. Digite a senha e termine com #. */
function BathKeypad({ onClose, onTry, off }: { onClose: () => void; onTry: (code: string) => boolean; off: boolean }) {
  const [code, setCode] = useState("");
  const [bad, setBad] = useState(false);
  const press = (k: string) => {
    if (bad || off) return;
    const next = (code + k).slice(0, 8);
    if (k === "#") {
      if (!onTry(next)) { setBad(true); setTimeout(() => { setBad(false); setCode(""); }, 700); }
      return;
    }
    setCode(next);
  };
  return (
    <div className="bath-pad">
      <div className="bath-title"><b>🚻 Banheiro</b><button className="ghost" onClick={onClose} title="Fechar">×</button></div>
      <div className={"bath-screen" + (bad ? " bad" : "")}>{off ? "⚡ Sem energia" : bad ? "Senha errada" : code ? "•".repeat(code.length) : "Digite a senha e #"}</div>
      <div className="bath-keys">
        {["1","2","3","4","5","6","7","8","9","*","0","#"].map(k => <button key={k} onClick={() => press(k)}>{k}</button>)}
      </div>
    </div>
  );
}
