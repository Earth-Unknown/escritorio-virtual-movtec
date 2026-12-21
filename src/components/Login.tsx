import { useState } from "react";
import { TEAMS } from "../config";
import { normalizeLook } from "../office/look";
import type { MediaSession, Profile } from "../office/types";
import { AvatarEditor } from "./AvatarEditor";
import { authAtivo, salvarPerfilNuvem } from "../auth";

export const PROFILE_KEY = "movtec-perfil";

export function savedProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Partial<Profile> | null;
    if (p?.name && p.look) {
      const team = TEAMS.some((t) => t.id === p.team) ? p.team! : TEAMS[0].id;
      return { name: p.name, look: normalizeLook(p.look), team };
    }
  } catch { /* ignora */ }
  return { name: "", look: normalizeLook({ hair: 10, hairColor: 1, skin: 1, top: 10, shirt: 9, pants: 1 }), team: TEAMS[0].id };
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* privado */ }
  if (authAtivo) void salvarPerfilNuvem(p);
}

export function Login({ onEnter, inicial }: { onEnter: (s: MediaSession) => void; inicial?: Partial<Profile> }) {
  const [profile, setProfile] = useState<Profile>(() => ({ ...savedProfile(), ...inicial }));
  const [entering, setEntering] = useState(false);
  const name = profile.name.trim();
  const ready = !!profile.look.model;

  // Microfone e áudio precisam ser liberados dentro do clique (regra dos navegadores).
  function enter() {
    if (!name || !ready) return;
    setEntering(true);
    const final = { ...profile, name };
    saveProfile(final);

    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioContext();
      void audioCtx.resume().catch(() => {});
    } catch { audioCtx = null; }

    onEnter({ profile: final, stream: null, audioCtx });
  }

  return (
    <div className="login">
      <div className="card wardrobe-shell">
        <h2>Escritório <span className="accent">Movtec</span></h2>

        <AvatarEditor profile={profile} onChange={setProfile} />
        <button className="primary enter" disabled={!name || !ready || entering} onClick={enter}>
          {entering ? "Entrando…" : "Entrar no escritório"}
        </button>
        <div className="small">Você entra com o microfone desligado. Para conversar, ative-o no escritório.</div>
      </div>
    </div>
  );
}
