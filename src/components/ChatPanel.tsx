import { useEffect, useRef, useState } from "react";
import type { ChatGroup, ChatMessage, ChatScope, PersonInfo } from "../office/types";
import { imageToDataUrl } from "../office/image";

export interface ChatTarget {
  scope: ChatScope;
  dmId?: string;
  gid?: string;
}

interface Props {
  messages: ChatMessage[];
  people: PersonInfo[];
  groups: ChatGroup[];
  target: ChatTarget;
  onTarget: (t: ChatTarget) => void;
  onSend: (text: string, t: ChatTarget, img?: string) => void;
  myUid: string;
  onCreateGroup: (name: string, ids: string[]) => void;
  onLeaveGroup: (gid: string) => void;
  onDeleteGroup: (gid: string) => void;
  onUpdateGroup: (gid: string, patch: { name?: string; add?: string[]; remove?: string[] }) => void;
}

const time = (ts: number) => new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function scopeTag(m: ChatMessage) {
  if (m.scope === "nearby") return "por perto";
  if (m.scope === "group") return `👥 ${m.gname ?? "grupo"}`;
  if (m.scope === "dm") return m.mine ? `para ${m.toName ?? "?"}` : "privado";
  return "";
}

export function ChatPanel({ messages, people, groups, target, onTarget, onSend, myUid, onCreateGroup, onLeaveGroup, onDeleteGroup, onUpdateGroup }: Props) {
  const [text, setText] = useState("");
  const [img, setImg] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [gname, setGname] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [managing, setManaging] = useState(false);
  const [newName, setNewName] = useState("");
  const [toAdd, setToAdd] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const others = people.filter((p) => !p.isMe);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  useEffect(() => {
    if (!zoom) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [zoom]);

  const value = target.scope === "dm" ? `dm:${target.dmId}` : target.scope === "group" ? `g:${target.gid}` : target.scope;
  const group = target.scope === "group" ? groups.find((g) => g.id === target.gid) : undefined;

  function send() {
    if (!text.trim() && !img) return;
    onSend(text, target, img ?? undefined);
    setText("");
    setImg(null);
  }

  async function takeImage(f: Blob | null | undefined) {
    if (!f || !f.type.startsWith("image/")) return;
    setErr("");
    try { setImg(await imageToDataUrl(f)); } catch { setErr("Não consegui abrir essa imagem."); }
  }

  function pickTarget(v: string) {
    if (v === "new") { setCreating(true); setPicked([]); setGname(""); return; }
    setCreating(false);
    onTarget(v.startsWith("dm:") ? { scope: "dm", dmId: v.slice(3) } : v.startsWith("g:") ? { scope: "group", gid: v.slice(2) } : { scope: v as ChatScope });
  }

  return (
    <div className="chat">
      <div className="chat-list" ref={listRef}>
        {messages.length === 0 && <div className="empty">Nenhuma mensagem ainda. Diga oi! 👋</div>}
        {messages.map((m) => (
          <div key={m.id} className={`msg ${m.mine ? "mine" : ""} ${m.scope}`}>
            <div className="msg-head">
              <b>{m.mine ? "Você" : m.fromName}</b>
              {scopeTag(m) && <span className="tag">{scopeTag(m)}</span>}
              <span className="time">{time(m.ts)}</span>
            </div>
            {m.img && <img className="msg-img" src={m.img} alt="Imagem enviada" onClick={() => setZoom(m.img!)} title="Clique para ampliar" />}
            {m.text && <div className="msg-text">{m.text}</div>}
          </div>
        ))}
      </div>

      {creating && (
        <div className="grp-new">
          <b>Novo grupo</b>
          <input value={gname} maxLength={30} placeholder="Nome do grupo" onChange={(e) => setGname(e.target.value)} />
          <div className="grp-people">
            {others.length === 0 && <div className="small">Ninguém mais online agora.</div>}
            {others.map((p) => (
              <label key={p.id} className="grp-row">
                <input
                  type="checkbox"
                  checked={picked.includes(p.id)}
                  onChange={(e) => setPicked((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))}
                />
                <span>{p.name}</span>
                <span className="small">{p.status === "disponivel" ? "🟢 disponível" : p.status === "focado" ? "🔴 focado" : "🟡 ausente"}</span>
              </label>
            ))}
          </div>
          <div className="grp-actions">
            <button onClick={() => setCreating(false)}>Cancelar</button>
            <button className="primary" disabled={!picked.length} onClick={() => { onCreateGroup(gname, picked); setCreating(false); }}>
              Criar ({picked.length})
            </button>
          </div>
        </div>
      )}

      {group && managing && group.owner === myUid && (
        <div className="grp-new">
          <b>Gerenciar “{group.name}”</b>
          <div className="grp-actions" style={{ justifyContent: "stretch" }}>
            <input style={{ flex: 1 }} value={newName} maxLength={30} placeholder="Novo nome" onChange={(e) => setNewName(e.target.value)} />
            <button disabled={!newName.trim()} onClick={() => { onUpdateGroup(group.id, { name: newName }); setNewName(""); }}>Renomear</button>
          </div>
          <div className="small">Membros</div>
          <div className="grp-people">
            {group.members.map((u) => (
              <div key={u} className="grp-row">
                <span>{u === myUid ? "Você (administra)" : group.names[u] ?? "alguém"}</span>
                {u !== myUid && <button style={{ marginLeft: "auto" }} onClick={() => onUpdateGroup(group.id, { remove: [u] })} title="Remover do grupo">Remover</button>}
              </div>
            ))}
          </div>
          {others.filter((p) => !group.members.includes(p.uid ?? p.id)).length > 0 && (
            <>
              <div className="small">Adicionar (online agora)</div>
              <div className="grp-people">
                {others.filter((p) => !group.members.includes(p.uid ?? p.id)).map((p) => (
                  <label key={p.id} className="grp-row">
                    <input type="checkbox" checked={toAdd.includes(p.id)} onChange={(e) => setToAdd((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} />
                    <span>{p.name}</span>
                    <span className="small">{p.status === "disponivel" ? "🟢 disponível" : p.status === "focado" ? "🔴 focado" : "🟡 ausente"}</span>
                  </label>
                ))}
              </div>
              <div className="grp-actions">
                <button className="primary" disabled={!toAdd.length} onClick={() => { onUpdateGroup(group.id, { add: toAdd }); setToAdd([]); }}>Adicionar ({toAdd.length})</button>
              </div>
            </>
          )}
          <div className="grp-actions">
            <button onClick={() => setManaging(false)}>Fechar</button>
            <button className="danger" onClick={() => { if (window.confirm(`Apagar o grupo “${group.name}” para todos?`)) { onDeleteGroup(group.id); setManaging(false); } }}>Apagar grupo</button>
          </div>
        </div>
      )}
      {group && (
        <div className="grp-bar">
          <span>👥 {group.name} · {group.members.length} pessoas</span>
          <span style={{ display: "flex", gap: 6 }}>
            {group.owner === myUid && <button onClick={() => setManaging((v) => !v)} title="Renomear, adicionar, remover ou apagar">⚙️ Gerenciar</button>}
            <button onClick={() => { if (window.confirm(`Sair do grupo “${group.name}”?`)) onLeaveGroup(group.id); }} title="Sair do grupo (só você)">Sair</button>
          </span>
        </div>
      )}
      {img && (
        <div className="img-pending">
          <img src={img} alt="Prévia" />
          <button onClick={() => setImg(null)} title="Remover">✕</button>
        </div>
      )}
      {err && <div className="small" style={{ padding: "0 10px", color: "#fca5a5" }}>{err}</div>}

      <div className="composer">
        <select value={creating ? "new" : value} onChange={(e) => pickTarget(e.target.value)}>
          <option value="all">Todos</option>
          <option value="nearby">Por perto</option>
          {groups.length > 0 && (
            <optgroup label="Grupos">
              {groups.map((g) => <option key={g.id} value={`g:${g.id}`}>👥 {g.name}</option>)}
            </optgroup>
          )}
          <optgroup label="Privado">
            {others.map((p) => <option key={p.id} value={`dm:${p.id}`}>🔒 {p.name}</option>)}
          </optgroup>
          <option value="new">➕ Novo grupo…</option>
        </select>
        <button onClick={() => fileRef.current?.click()} title="Enviar foto ou print">📎</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void takeImage(e.target.files?.[0]); e.target.value = ""; }} />
        <input
          value={text}
          maxLength={500}
          placeholder="Mensagem ou cole um print (Ctrl+V)…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          onPaste={(e) => {
            const f = [...e.clipboardData.items].find((i) => i.type.startsWith("image/"))?.getAsFile();
            if (f) { e.preventDefault(); void takeImage(f); }
          }}
        />
        <button className="primary" onClick={send} disabled={!text.trim() && !img}>Enviar</button>
      </div>

      {zoom && (
        <div className="img-zoom" onClick={() => setZoom(null)} role="dialog" aria-label="Imagem ampliada">
          <img src={zoom} alt="Imagem ampliada" />
          <button onClick={() => setZoom(null)} title="Fechar">✕</button>
        </div>
      )}
    </div>
  );
}
