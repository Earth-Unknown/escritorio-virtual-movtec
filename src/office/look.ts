/** Opções de visual do bonequinho (cores, roupas, adereços) e status. */
import { AVATAR_MODELS } from "./avatarModels";
import { HAIR_BANGS, HAIR_LENGTHS, HAIR_TEXTURES } from "./layeredHair";
import type { Look, Status } from "./types";

export const SKINS = ["#f6d3b3", "#e8b48f", "#c98a5e", "#9b6141", "#6b4029"];
export const HAIR_STYLES = ["Curto", "Longo", "Cacheado", "Coque", "Careca", "Degradê", "Dois coques", "Tranças", "Bob em camadas", "Raspado", "Liso comprido", "Rabo de cavalo", "Moicano", "Black power", "Franja cortina", "Maria-chiquinha", "Pixie lateral"];
export const HAIR_COLORS = ["#2b1d14", "#5a3a22", "#a0522d", "#d8b25a", "#b0b0b8", "#c2185b", "#151821", "#784c36", "#c47c4f", "#eed49d", "#f0e6d9", "#864552", "#9665bb", "#778ed5", "#398a83", "#eaa9c0"];
export const SHIRTS = ["#3b82f6", "#ef4444", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#14b8a6", "#334155", "#e7d8bf", "#172029", "#a35340", "#73835c", "#8da8bd", "#d8b1bf"];
export const PANTS = ["#1f2a44", "#4b5563", "#6b4423", "#111827", "#2563eb", "#e5e7eb", "#85a9bd", "#a9c4da", "#d8ccb0"];
export const TOPS = ["Camiseta", "Moletom", "Social", "Jaqueta", "Polo", "Cardigã", "Jardineira", "Suéter listrado", "Colete social", "Jaqueta jeans", "Camisa floral"];
export const GLASSES = ["Sem óculos", "Óculos", "Escuros", "Redondos"];
export const HATS = ["Nada", "Headset", "Boné", "Gorro", "Laço", "Fone clássico", "Headset gamer", "Grampos", "Boina", "Tiara de pérolas", "Lenço com nó", "Presilha de flor", "Faixa"];
export const NECKS = ["Nada", "Choker", "Colar", "Crachá", "Gravata"];
export const DETAILS = ["Nada", "Smartwatch", "Corrente", "Pulseira", "Águia", "Bolsa transversal", "Logo Movtec"];
export const BEARDS = ["Nada", "Barba", "Bigode", "Cavanhaque"];
export const ACC_COLORS = ["#111827", "#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#ec4899", "#ffffff", "#7c5cff"];

/** Completa campos que não existiam em versões antigas do bonequinho. */
export function normalizeLook(l: Partial<Look>): Look {
  const n = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < max ? (v as number) : 0);
  return {
    body: l.body === "feminine" || l.body === "masculine" ? l.body : undefined,
    model: n(l.model, AVATAR_MODELS.length), neck: n(l.neck, NECKS.length), detail: n(l.detail, DETAILS.length),
    skin: n(l.skin, SKINS.length), hair: n(l.hair, HAIR_STYLES.length),
    hairLength: n(l.hairLength, HAIR_LENGTHS.length + 1), hairTexture: n(l.hairTexture, HAIR_TEXTURES.length), bangs: n(l.bangs, HAIR_BANGS.length),
    hairColor: n(l.hairColor, HAIR_COLORS.length),
    shirt: n(l.shirt, SHIRTS.length), pants: n(l.pants, PANTS.length), top: n(l.top, TOPS.length),
    glasses: n(l.glasses, GLASSES.length), hat: n(l.hat, HATS.length), accColor: n(l.accColor, ACC_COLORS.length),
    beard: n(l.beard, BEARDS.length),
  };
}

export const STATUS_COLORS: Record<Status, string> = {
  disponivel: "#22c55e",
  focado: "#ef4444",
  ausente: "#9ca3af",
};
export const STATUS_LABELS: Record<Status, string> = {
  disponivel: "Disponível",
  focado: "Focado",
  ausente: "Ausente",
};

export function randomLook(): Look {
  const pick = (n: number) => Math.floor(Math.random() * n);
  return {
    skin: pick(SKINS.length),
    hair: pick(HAIR_STYLES.length),
    hairColor: pick(HAIR_COLORS.length),
    shirt: pick(SHIRTS.length),
    pants: pick(PANTS.length),
    top: pick(TOPS.length),
    glasses: Math.random() < 0.3 ? 1 + pick(GLASSES.length - 1) : 0,
    hat: Math.random() < 0.3 ? 1 + pick(HATS.length - 1) : 0,
    accColor: pick(ACC_COLORS.length),
    beard: Math.random() < 0.2 ? 1 + pick(BEARDS.length - 1) : 0,
  };
}

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  const rr = c(n >> 16), gg = c((n >> 8) & 255), bb = c(n & 255);
  return `#${((rr << 16) | (gg << 8) | bb).toString(16).padStart(6, "0")}`;
}

