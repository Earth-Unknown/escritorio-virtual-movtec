import { useEffect, useState } from "react";
import { Login, savedProfile } from "./components/Login";
import { Office } from "./components/Office";
import { TEAMS } from "./config";
import { authAtivo, carregarPerfil, entrarComGoogle, usuarioAtual, EMAIL_DOMAIN, type Usuario } from "./auth";
import { normalizeLook } from "./office/look";
import type { MediaSession, Profile } from "./office/types";

type Fase = "carregando" | "entrar" | "login" | "erro";

function novaSessao(profile: Profile, uid?: string): MediaSession {
  let audioCtx: AudioContext | null = null;
  try {
    audioCtx = new AudioContext();
    // Entrada automática não tem clique: libera o áudio no primeiro toque na tela.
    const lib = () => { void audioCtx?.resume().catch(() => {}); };
    document.addEventListener("pointerdown", lib, { once: true });
    document.addEventListener("keydown", lib, { once: true });
  } catch { audioCtx = null; }
  return { uid, profile, stream: null, audioCtx };
}

export default function App() {
  const [session, setSession] = useState<MediaSession | null>(null);
  const [fase, setFase] = useState<Fase>(authAtivo ? "carregando" : "login");
  const [user, setUser] = useState<Usuario | null>(null);
  const [inicial, setInicial] = useState<Partial<Profile> | undefined>();
  const [msg, setMsg] = useState("");

  async function seguir(u: Usuario) {
    setUser(u);
    const salvo = await carregarPerfil(u.uid).catch(() => null);
    if (salvo?.name && salvo.look) {
      const team = TEAMS.some((t) => t.id === salvo.team) ? salvo.team! : TEAMS[0].id;
      setSession(novaSessao({ name: salvo.name, look: normalizeLook(salvo.look), team }, u.uid));
      return;
    }
    // Primeira vez: monta o boneco (nome já vem da conta Google).
    const base = savedProfile();
    setInicial({ name: base.name || u.nome.split(" ")[0] });
    setFase("login");
  }

  useEffect(() => {
    if (!authAtivo) return;
    usuarioAtual()
      .then((u) => (u ? seguir(u) : setFase("entrar")))
      .catch(() => setFase("login")); // Firebase indisponível: segue sem login
  }, []);

  async function clicar() {
    setMsg("");
    try { await seguir(await entrarComGoogle()); }
    catch (e) {
      setMsg((e as Error).message === "dominio" ? `Use seu e-mail @${EMAIL_DOMAIN}.` : "Não foi possível entrar. Tente de novo.");
    }
  }

  if (session) return <Office session={session} />;
  if (fase === "carregando") return <div className="login"><div className="card"><div className="small">Carregando…</div></div></div>;
  if (fase === "entrar" || fase === "erro") {
    return (
      <div className="login">
        <div className="card">
          <h2>Escritório <span className="accent">Movtec</span></h2>
          <button className="primary enter" onClick={clicar}>Entrar com Google</button>
          <div className="small">{msg || `Use seu e-mail @${EMAIL_DOMAIN}`}</div>
        </div>
      </div>
    );
  }
  return <Login onEnter={(s) => setSession({ ...s, uid: user?.uid })} inicial={inicial} />;
}
