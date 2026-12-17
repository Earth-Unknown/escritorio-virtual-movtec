// Camada de tempo real (presença + mensagens). Dois motores com a mesma interface:
// Firebase Realtime Database (no site do Firebase, com login) e Supabase Realtime (reserva).
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { ROOM, SUPABASE_KEY, SUPABASE_URL } from "../config";
import { authAtivo, firebaseApp } from "../auth";

export type TransportStatus = "SUBSCRIBED" | "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED";

export interface Transport {
  on(event: string, fn: (payload: unknown) => void): void;
  /** recebe o estado completo (id -> meta bruta) a cada mudança de quem está online */
  onPresence(fn: (state: Record<string, unknown>) => void): void;
  track(meta: object): Promise<unknown> | undefined;
  send(event: string, payload: object): void;
  subscribe(cb: (status: TransportStatus) => void): void;
  close(): void;
}

// ---------------------------------------------------------------- Supabase (reserva)
class SbTransport implements Transport {
  private sb: SupabaseClient;
  private ch: RealtimeChannel;
  constructor(myId: string) {
    this.sb = createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { params: { eventsPerSecond: 40 } } });
    this.ch = this.sb.channel(ROOM, { config: { presence: { key: myId }, broadcast: { self: false } } });
  }
  on(event: string, fn: (payload: unknown) => void) {
    this.ch.on("broadcast", { event }, ({ payload }) => fn(payload));
  }
  onPresence(fn: (state: Record<string, unknown>) => void) {
    this.ch.on("presence", { event: "sync" }, () => {
      const st = this.ch.presenceState<Record<string, unknown>>();
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(st)) out[k] = st[k][0];
      fn(out);
    });
  }
  track(meta: object) { return this.ch.track(meta); }
  send(event: string, payload: object) { void this.ch.send({ type: "broadcast", event, payload }); }
  subscribe(cb: (s: TransportStatus) => void) { this.ch.subscribe((s) => cb(s as TransportStatus)); }
  close() { void this.sb.removeChannel(this.ch); }
}

// ---------------------------------------------------------------- Firebase Realtime Database
type Rtdb = typeof import("firebase/database");
const TTL_MS = 15000;

class FbTransport implements Transport {
  private handlers = new Map<string, ((p: unknown) => void)[]>();
  private presH: ((s: Record<string, unknown>) => void) | null = null;
  private unsubs: (() => void)[] = [];
  private closed = false;
  constructor(private m: Rtdb, private db: import("firebase/database").Database, private myId: string) {}

  private ref(path: string) { return this.m.ref(this.db, `salas/${ROOM}/${path}`); }
  private emit(event: string, raw: unknown) {
    let payload: unknown = raw;
    if (typeof raw === "string") { try { payload = JSON.parse(raw); } catch { return; } }
    for (const fn of this.handlers.get(event) ?? []) fn(payload);
  }

  on(event: string, fn: (payload: unknown) => void) {
    const l = this.handlers.get(event) ?? [];
    l.push(fn);
    this.handlers.set(event, l);
  }
  onPresence(fn: (state: Record<string, unknown>) => void) { this.presH = fn; }

  async track(meta: object) {
    const m = this.m;
    const pr = this.ref(`presence/${this.myId}`);
    const pos = this.ref(`pos/${this.myId}`);
    void m.onDisconnect(pr).remove();
    void m.onDisconnect(pos).remove();
    await m.set(pr, { m: JSON.stringify(meta) });
  }

  send(event: string, payload: object) {
    if (this.closed) return;
    const m = this.m;
    const json = JSON.stringify(payload);
    if (event === "pos") { void m.set(this.ref(`pos/${this.myId}`), json).catch(() => {}); return; }
    const r = m.push(this.ref("ev"));
    void m.set(r, { e: event, p: json, f: this.myId, t: m.serverTimestamp() }).catch(() => {});
    window.setTimeout(() => { void m.remove(r).catch(() => {}); }, event === "wsaudio" ? 4000 : TTL_MS);
  }

  subscribe(cb: (status: TransportStatus) => void) {
    const m = this.m;
    this.unsubs.push(m.onValue(m.ref(this.db, ".info/connected"), (s) => cb(s.val() ? "SUBSCRIBED" : "CLOSED")));
    this.unsubs.push(m.onValue(this.ref("presence"), (s) => {
      const out: Record<string, unknown> = {};
      s.forEach((c) => {
        try { out[c.key!] = JSON.parse((c.val() as { m: string }).m); } catch { /* ignora */ }
      });
      this.presH?.(out);
    }));
    const onPos = (s: import("firebase/database").DataSnapshot) => {
      if (s.key && s.key !== this.myId) this.emit("pos", s.val());
    };
    this.unsubs.push(m.onChildAdded(this.ref("pos"), onPos), m.onChildChanged(this.ref("pos"), onPos));

    // Mensagens: só as novas (depois da última que já existia) e limpeza de sobras antigas.
    void (async () => {
      let q = m.query(this.ref("ev"), m.orderByKey());
      try {
        const last = await m.get(m.query(this.ref("ev"), m.orderByKey(), m.limitToLast(1)));
        let lastKey: string | null = null;
        last.forEach((c) => { lastKey = c.key; });
        if (lastKey) q = m.query(this.ref("ev"), m.orderByKey(), m.startAfter(lastKey));
        const off = (await m.get(m.ref(this.db, ".info/serverTimeOffset"))).val() as number ?? 0;
        const old = await m.get(m.query(this.ref("ev"), m.orderByChild("t"), m.endAt(Date.now() + off - 60000)));
        old.forEach((c) => { void m.remove(c.ref).catch(() => {}); });
      } catch { /* segue sem limpeza */ }
      if (this.closed) return;
      this.unsubs.push(m.onChildAdded(q, (s) => {
        const v = s.val() as { e?: string; p?: string; f?: string } | null;
        if (!v?.e || v.f === this.myId) return;
        this.emit(v.e, v.p);
      }));
    })();
  }

  close() {
    this.closed = true;
    for (const u of this.unsubs) u();
    void this.m.remove(this.ref(`presence/${this.myId}`)).catch(() => {});
    void this.m.remove(this.ref(`pos/${this.myId}`)).catch(() => {});
  }
}

async function openFirebase(myId: string): Promise<Transport> {
  const [m, app] = await Promise.all([import("firebase/database"), firebaseApp()]);
  // Endereço do banco passado explicitamente (e validado), pra não depender do que vem na configuração.
  const opt = app.options as { databaseURL?: string; projectId?: string };
  const raw = String(opt.databaseURL ?? "").trim().replace(/\/+$/, "");
  const ok = /^https:\/\/[a-z0-9-]+\.(firebaseio\.com|[a-z0-9-]+\.firebasedatabase\.app)$/.test(raw);
  const url = ok ? raw : `https://${opt.projectId}-default-rtdb.firebaseio.com`;
  console.info("[tempo real] Firebase RTDB:", url);
  return new FbTransport(m, m.getDatabase(app, url), myId);
}

export async function openTransport(myId: string): Promise<Transport> {
  if (authAtivo) {
    try { return await openFirebase(myId); } catch (e) { console.warn("Firebase indisponível, usando Supabase", e); }
  }
  return new SbTransport(myId);
}
