import { useState } from "react";
import { JAM_PREFIX, spotifyLink } from "../office/spotify";
import type { ChatMessage } from "../office/types";

export function SpotifyPanel({ messages, share, listen, user }: {
  user: string;
  messages: ChatMessage[];
  share: (text: string) => void;
  listen: () => void;
}) {
  const [group, setGroup] = useState(false);
  const [personal, setPersonal] = useState(() => localStorage.getItem("movtec.spotify."+user) ?? "");
  const [invite, setInvite] = useState("");
  const [sent, setSent] = useState(false);
  const link = personal.trim() ? spotifyLink(personal) : "https://open.spotify.com/";
  const jam = spotifyLink(invite, true);
  const invites = messages.filter(m => m.scope === "all" && m.text.startsWith(JAM_PREFIX)
    && Date.now() - m.ts < 3600000 && spotifyLink(m.text.slice(JAM_PREFIX.length), true)).slice(-4).reverse();
  return <section className="spotify-panel">
    <div className="music-tabs">
      <button aria-pressed={!group} onClick={() => setGroup(false)}>Só eu</button>
      <button aria-pressed={group} onClick={() => setGroup(true)}>Em grupo</button>
    </div>
    <p>Entre com sua conta no Spotify. Ao abrir o player ou entrar numa Jam, a rádio fica muda só para você.</p>
    {group ? <>
      <p>Para ouvir à distância, todos precisam de Premium. No Spotify, abra Dispositivos → Iniciar Jam → Convidar → Compartilhar link.</p>
      <a href="https://open.spotify.com/" target="_blank" rel="noopener noreferrer" onClick={listen}>Abrir Spotify</a>
      <input aria-label="Convite da Jam" placeholder="Cole o link da Jam" value={invite}
        onChange={e => { setInvite(e.target.value); setSent(false); }} />
      {invite && !jam && <small>Use um convite do Spotify ou spotify.link.</small>}
      <button disabled={!jam || jam.length + JAM_PREFIX.length > 500 || sent} onClick={() => {
        if (jam && jam.length + JAM_PREFIX.length <= 500) { share(JAM_PREFIX + jam); setSent(true); }
      }}>{sent ? "Enviado ao chat geral" : "Compartilhar no chat geral"}</button>
      {invites.map(m => <a key={m.id} target="_blank" rel="noopener noreferrer"
        href={spotifyLink(m.text.slice(JAM_PREFIX.length), true)} onClick={listen}>Entrar na Jam de {m.fromName}</a>)}
    </> : <>
      <label>Minha música ou playlist (opcional)
        <input value={personal} placeholder="https://open.spotify.com/playlist/…"
          onChange={e => setPersonal(e.target.value)} />
      </label>
      {link ? <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => {
        localStorage.setItem("movtec.spotify."+user, personal.trim()); listen();
      }}>Abrir meu Spotify ↗</a> : <small>Confira o link de compartilhamento do Spotify.</small>}
      <small>O atalho fica salvo apenas neste navegador.</small>
    </>}
  </section>;
}
