import { useState } from "react";
import { HAIR_COLORS, HAIR_STYLES, PANTS, SHIRTS, SKINS, randomLook } from "../office/sprite";
import type { Look, MediaSession, Profile } from "../office/types";
import { AvatarCanvas } from "./AvatarCanvas";

const PROFILE_KEY = "movtec-perfil";

function savedProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Profile | null;
    if (p?.name && p.look) return p;
  } catch { /* ignora */ }
  return { name: "", look: randomLook() };
}

function Swatches({ colors, value, onChange }: { colors: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div className="swatches">
      {colors.map((c, i) => (
        <button key={c} className={`swatch ${i === value ? "sel" : ""}`} style={{ background: c }} onClick={() => onChange(i)} aria-label={c} />
      ))}
    </div>
  );
}

export function Login({ onEnter }: { onEnter: (s: MediaSession) => void }) {
  const [profile, setProfile] = useState<Profile>(savedProfile);
  const [entering, setEntering] = useState(false);
  const setLook = (patch: Partial<Look>) => setProfile((p) => ({ ...p, look: { ...p.look, ...patch } }));
  const name = profile.name.trim();

  // Microfone e áudio precisam ser liberados dentro do clique (regra dos navegadores).
  async function enter() {
    if (!name) return;
    setEntering(true);
    const final = { ...profile, name };
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(final)); } catch { /* privado */ }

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

  const { look } = profile;
  return (
    <div className="login">
      <div className="card">
        <h2>Escritório <span className="accent">Movtec</span></h2>
        <p>Monte seu bonequinho e entre. Chegou perto de alguém, a voz liga sozinha.</p>

        <div className="creator">
          <div className="preview">
            <AvatarCanvas look={look} pixel={5} animate />
            <button className="ghost small-btn" onClick={() => setLook(randomLook())}>🎲 Aleatório</button>
          </div>
          <div className="options">
            <label>Pele</label>
            <Swatches colors={SKINS} value={look.skin} onChange={(skin) => setLook({ skin })} />
            <label>Cabelo</label>
            <div className="chips">
              {HAIR_STYLES.map((s, i) => (
                <button key={s} className={`chip ${i === look.hair ? "sel" : ""}`} onClick={() => setLook({ hair: i })}>{s}</button>
              ))}
            </div>
            <Swatches colors={HAIR_COLORS} value={look.hairColor} onChange={(hairColor) => setLook({ hairColor })} />
            <label>Roupa</label>
            <Swatches colors={SHIRTS} value={look.shirt} onChange={(shirt) => setLook({ shirt })} />
            <Swatches colors={PANTS} value={look.pants} onChange={(pants) => setLook({ pants })} />
          </div>
        </div>

        <input
          className="name-input"
          placeholder="Seu nome"
          maxLength={20}
          value={profile.name}
          onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
          onKeyDown={(e) => e.key === "Enter" && enter()}
        />
        <button className="primary enter" disabled={!name || entering} onClick={enter}>
          {entering ? "Entrando…" : "Entrar no escritório"}
        </button>
        <div className="small">O navegador vai pedir o microfone. Use fone de ouvido pra evitar eco.</div>
      </div>
    </div>
  );
}
