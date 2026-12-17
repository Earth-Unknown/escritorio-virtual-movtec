// Chave pública (publishable): pode ficar no front-end. Dá pra trocar por variáveis VITE_* na Vercel.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://cbaommdaoaqmxurkkeho.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? "sb_publishable_QoiKxNqLqbQTubDPLlvipg_Zm21ymx8";

/** Mude o sufixo quando o formato das mensagens mudar, pra versões antigas não se misturarem. */
export const ROOM = "escritorio-movtec-v9";

/** Equipes. "master": entra em qualquer sala sem pedir. */
export type TeamId = "helpdesk" | "processos" | "dev" | "infra" | "marketing" | "chefes" | "sdr";

export const TEAMS: { id: TeamId; name: string; room: string; master?: boolean }[] = [
  { id: "helpdesk", name: "HelpDesk", room: "HelpDesk" },
  { id: "processos", name: "Processos", room: "Processos", master: true },
  { id: "dev", name: "Desenvolvimento", room: "Desenvolvimento" },
  { id: "infra", name: "Infra", room: "Infra" },
  { id: "marketing", name: "Marketing", room: "Marketing" },
  { id: "chefes", name: "Chefes", room: "Sala dos Chefes", master: true },
  { id: "sdr", name: "SDR", room: "Sala SDR" },
];
export const teamName = (id: string) => TEAMS.find((t) => t.id === id)?.name ?? id;
export const isMasterTeam = (id: string) => !!TEAMS.find((t) => t.id === id)?.master;

/** Quanto tempo vale a permissão para entrar numa sala (ms). */
export const ACCESS_TTL_MS = 60 * 60 * 1000;

/** Daily padrão (o link é editado dentro do escritório e compartilhado em tempo real). */
export const DEFAULT_DAILY = { title: "Daily Movtec", time: "", url: "" };
export const DEFAULT_ONBOARDING = { title: "Onboarding Movtec", time: "", url: "" };

// TURN próprio (opcional): defina VITE_TURN_URLS (separadas por vírgula), VITE_TURN_USER e VITE_TURN_CRED.
const env = import.meta.env as Record<string, string | undefined>;
const OWN_TURN: RTCIceServer[] = env.VITE_TURN_URLS
  ? [{ urls: env.VITE_TURN_URLS.split(",").map((u) => u.trim()), username: env.VITE_TURN_USER, credential: env.VITE_TURN_CRED }]
  : [];

export const ICE_SERVERS: RTCIceServer[] = [
  ...OWN_TURN,
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  // TURN gratuito (Open Relay) para quando alguém está no 4G / em redes diferentes
  {
    urls: [
      "turn:openrelay.metered.ca:80",
      "turn:openrelay.metered.ca:443",
      "turn:openrelay.metered.ca:443?transport=tcp",
      "turns:openrelay.metered.ca:443?transport=tcp",
    ],
    username: "openrelayproject",
    credential: "openrelayproject",
  },
];

/**
 * TURN do Metered (conta grátis): defina VITE_METERED_APP (ex.: "movtec") e VITE_METERED_KEY.
 * As credenciais são buscadas ao abrir e entram na lista que a voz usa nas próximas conexões.
 */
if (env.VITE_METERED_APP && env.VITE_METERED_KEY) {
  fetch(`https://${env.VITE_METERED_APP}.metered.live/api/v1/turn/credentials?apiKey=${env.VITE_METERED_KEY}`)
    .then((r) => (r.ok ? r.json() : []))
    .then((list: RTCIceServer[]) => {
      if (Array.isArray(list)) ICE_SERVERS.unshift(...list);
    })
    .catch(() => {});
}

// Busca de músicas: roda na Vercel (onde fica a chave do YouTube). Fora da Vercel (ex.: Firebase), chama a URL completa.
export const YT_SEARCH_URL =
  typeof location !== "undefined" && /vercel\.app$/.test(location.hostname)
    ? "/api/yt-search"
    : "https://escritorio-virtual-movtec.vercel.app/api/yt-search";
