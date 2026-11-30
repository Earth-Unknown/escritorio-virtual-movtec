import { useState } from "react";
import { TEAMS } from "../config";
import { normalizeLook, randomLook } from "../office/sprite";
import type { MediaSession, Profile } from "../office/types";
import { AvatarEditor } from "./AvatarEditor";

export const PROFILE_KEY = "movtec-perfil";

export function savedProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Partial<Profile> | null;
    if (p?.name && p.look) {
      const team = TEAMS.some((t) => t.id === p.team) ? p.team! : TEAMS[0].id;
      return { name: p.name, look: normalizeLook(p.look), team };
    }
  } catch { /* ignora */ }
  return { name: "", look: randomLook(), team: TEAMS[0].id };
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* privado */ }
}

export function Login({ onEnter }: { onEnter: (s: MediaSession) => void }) {
  const [profile, setProfile] = useState<Profile>(savedProfile);
  const [entering, setEntering] = useState(false);
  const name = profile.name.trim();

  // Microfone e áudio precisam ser liberados dentro do clique (regra dos navegadores).
  async function enter() {
    if (!name) return;
    setEntering(true);
    const final = { ...profile, name };
    saveProfile(final);

    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioContext();
      await audioCtx.resume();
    } catch { audioCtx = null; }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      alert(`Não consegui acessar o microfone. Você vai entrar só ouvindo.\n\n(${(e as Error).message})`);
    }
    onEnter({ profile: final, stream, audioCtx });
  }

  return (
    <div className="login">
      <div className="card">
        <h2>Escritório <span className="accent">Movtec</span></h2>
        <p>Monte seu bonequinho e entre. Chegou perto de alguém, a voz liga sozinha.</p>
        <AvatarEditor profile={profile} onChange={setProfile} />
        <button className="primary enter" disabled={!name || entering} onClick={enter}>
          {entering ? "Entrando…" : "Entrar no escritório"}
        </button>
        <div className="small">O navegador vai pedir o microfone. Use fone de ouvido pra evitar eco.</div>
      </div>
    </div>
  );
}
