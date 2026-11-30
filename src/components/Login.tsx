import { useState } from "react";
import { PEOPLE } from "../config";
import type { MediaSession, Person } from "../office/types";

const STORAGE_KEY = "movtec-nome";

function savedPerson(): Person | null {
  try {
    const name = localStorage.getItem(STORAGE_KEY);
    return PEOPLE.find((p) => p.name === name) ?? null;
  } catch {
    return null;
  }
}

interface Props {
  onEnter: (session: MediaSession) => void;
}

export function Login({ onEnter }: Props) {
  const [chosen, setChosen] = useState<Person | null>(savedPerson);
  const [entering, setEntering] = useState(false);

  // O microfone e o áudio precisam ser liberados dentro do clique (regra dos navegadores).
  async function enter() {
    if (!chosen) return;
    setEntering(true);
    try {
      localStorage.setItem(STORAGE_KEY, chosen.name);
    } catch {
      /* navegação privada */
    }

    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioContext();
      await audioCtx.resume();
    } catch {
      audioCtx = null;
    }

    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      alert(`Não consegui acessar o microfone. Você vai entrar só ouvindo.\n\n(${(e as Error).message})`);
    }

    onEnter({ person: chosen, stream, audioCtx });
  }

  return (
    <div className="login">
      <div className="card">
        <h2>
          Escritório <span className="accent">Movtec</span>
        </h2>
        <p>Escolha quem você é. Quando os bonequinhos chegarem perto, a voz liga sozinha.</p>
        <div className="who">
          {PEOPLE.map((p) => (
            <button
              key={p.name}
              className={chosen?.name === p.name ? "sel" : ""}
              onClick={() => setChosen(p)}
            >
              <div className="dot" style={{ background: p.color }}>
                {p.name[0]}
              </div>
              {p.name}
            </button>
          ))}
        </div>
        <button className="primary enter" disabled={!chosen || entering} onClick={enter}>
          {entering ? "Entrando…" : "Entrar no escritório"}
        </button>
        <div className="small">O navegador vai pedir acesso ao microfone. Use fone de ouvido pra evitar eco.</div>
      </div>
    </div>
  );
}
