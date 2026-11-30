import type { Person } from "./office/types";

// Chave pública (publishable): pode ficar no front-end. Dá pra trocar por variáveis VITE_* na Vercel.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? "https://cbaommdaoaqmxurkkeho.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? "sb_publishable_QoiKxNqLqbQTubDPLlvipg_Zm21ymx8";

export const ROOM = "escritorio-movtec";

export const PEOPLE: Person[] = [
  { name: "Brenno", color: "#3b9cff" },
  { name: "Lorraine", color: "#ff5fa8" },
];

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  // TURN gratuito (Open Relay) para quando um dos dois está no 4G / em redes diferentes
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
