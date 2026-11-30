// Chave pública (publishable): pode ficar no front-end. Dá pra trocar por variáveis VITE_* na Vercel.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://cbaommdaoaqmxurkkeho.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? "sb_publishable_QoiKxNqLqbQTubDPLlvipg_Zm21ymx8";

/** Mude o sufixo quando o formato das mensagens mudar, pra versões antigas não se misturarem. */
export const ROOM = "escritorio-movtec-v3";

/** Nomes das áreas do mapa — troque aqui para os nomes reais das equipes. */
export const AREA_NAMES = {
  gestao: "Gestão",
  dev: "Desenvolvimento",
  reuniao: "Sala de Reunião",
  produto: "Produto & Design",
  lounge: "Lounge & Jogos",
  comercial: "Comercial & Atendimento",
  copa: "Copa",
} as const;

/** Daily padrão (o link é editado dentro do escritório e compartilhado em tempo real). */
export const DEFAULT_DAILY = { title: "Daily Movtec", time: "", url: "" };

export const ICE_SERVERS: RTCIceServer[] = [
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
