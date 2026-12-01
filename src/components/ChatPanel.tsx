import { useEffect, useRef, useState } from "react";
import type { ChatMessage, ChatScope, PersonInfo } from "../office/types";

export interface ChatTarget {
  scope: ChatScope;
  dmId?: string;
}

interface Props {
  messages: ChatMessage[];
  people: PersonInfo[];
  target: ChatTarget;
  onTarget: (t: ChatTarget) => void;
  onSend: (text: string, t: ChatTarget) => void;
}

const time = (ts: number) => new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function scopeTag(m: ChatMessage) {
  if (m.scope === "nearby") return "por perto";
  if (m.scope === "dm") return m.mine ? `para ${m.toName ?? "?"}` : "privado";
  return "";
}

export function ChatPanel({ messages, people, target, onTarget, onSend }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const others = people.filter((p) => !p.isMe);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.length]);

  const value = target.scope === "dm" ? `dm:${target.dmId}` : target.scope;
  function send() {
    if (!text.trim()) return;
    onSend(text, target);
    setText("");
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
            <div className="msg-text">{m.text}</div>
          </div>
        ))}
      </div>
      <div className="composer">
        <select
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            onTarget(v.startsWith("dm:") ? { scope: "dm", dmId: v.slice(3) } : { scope: v as ChatScope });
          }}
        >
          <option value="all">Todos</option>
          <option value="nearby">Por perto</option>
          {others.map((p) => (
            <option key={p.id} value={`dm:${p.id}`}>🔒 {p.name}</option>
          ))}
        </select>
        <input
          value={text}
          maxLength={500}
          placeholder="Escreva uma mensagem…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
        />
        <button className="primary" onClick={send} disabled={!text.trim()}>Enviar</button>
      </div>
    </div>
  );
}
