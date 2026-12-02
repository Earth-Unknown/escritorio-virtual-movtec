import { DESKS, type DeskInfo } from "./world";

/** Lojinha: cada pessoa monta a própria mesa (telas, cadeira, cor e enfeites). */

export type ChairKind = "padrao" | "gamer" | "executiva" | "bola";

export interface DeskDecor {
  deskId: string;
  /** dono (nome em minúsculas) — vazio = mesa liberada */
  owner: string;
  ownerName: string;
  /** monitores: 0 a 4 */
  screens: number;
  laptop: boolean;
  chair: ChairKind;
  color: string;
  items: string[];
  /** plaquinha da mesa: undefined = nome do dono, "" = sem plaquinha, texto = personalizada */
  plate?: string;
  updatedAt: number;
}

export const SHOP_ITEMS: { id: string; emoji: string; name: string }[] = [
  { id: "xmas", emoji: "🎄", name: "Árvore de Natal" },
  { id: "clock", emoji: "🕒", name: "Relógio" },
  { id: "plant", emoji: "🪴", name: "Plantinha" },
  { id: "cactus", emoji: "🌵", name: "Cacto" },
  { id: "coffee", emoji: "☕", name: "Caneca" },
  { id: "headset", emoji: "🎧", name: "Headset" },
  { id: "photo", emoji: "🖼️", name: "Porta-retrato" },
  { id: "lamp", emoji: "💡", name: "Luminária" },
  { id: "books", emoji: "📚", name: "Livros" },
  { id: "speaker", emoji: "🔊", name: "Caixinha de som" },
  { id: "trophy", emoji: "🏆", name: "Troféu" },
  { id: "cat", emoji: "🐱", name: "Gatinho" },
  { id: "duck", emoji: "🦆", name: "Patinho" },
  { id: "gift", emoji: "🎁", name: "Presente" },
  { id: "snowman", emoji: "⛄", name: "Boneco de neve" },
  { id: "redbull", emoji: "🥫", name: "Red Bull" },
  { id: "soda", emoji: "🥤", name: "Refri" },
  { id: "juice", emoji: "🧃", name: "Suco" },
];
export const MAX_ITEMS = 5;

export const CHAIRS: { id: ChairKind; emoji: string; name: string }[] = [
  { id: "padrao", emoji: "🪑", name: "Padrão" },
  { id: "gamer", emoji: "🎮", name: "Gamer" },
  { id: "executiva", emoji: "💼", name: "Executiva" },
  { id: "bola", emoji: "⚪", name: "Bola de pilates" },
];

export const DECOR_COLORS = ["#3b9cff", "#7c5cff", "#ec4899", "#ef4444", "#f59e0b", "#22c55e", "#14b8a6", "#64748b"];

export const ownerKey = (name: string) => name.trim().toLowerCase();

/** Como a mesa é quando ninguém mexeu. */
export function defaultDecor(d: DeskInfo): DeskDecor {
  return {
    deskId: d.id, owner: "", ownerName: "",
    screens: d.variant === "dual" ? 2 : d.variant === "headset" ? 1 : 0,
    laptop: d.variant === "laptop",
    chair: "padrao",
    color: d.color,
    items: d.variant === "headset" ? ["headset", "coffee"] : d.variant === "laptop" ? ["coffee"] : ["coffee"],
    updatedAt: 0,
  };
}

const HEX = /^#[0-9a-f]{6}$/i;
/** Confere o que chegou pela rede (ou do armazenamento) e limpa. */
export function cleanDecor(x: unknown): DeskDecor | null {
  const d = x as DeskDecor;
  if (!d || typeof d.deskId !== "string" || !DESKS.some((k) => k.id === d.deskId)) return null;
  return {
    deskId: d.deskId,
    owner: typeof d.owner === "string" ? d.owner.slice(0, 30) : "",
    ownerName: typeof d.ownerName === "string" ? d.ownerName.slice(0, 20) : "",
    screens: Math.max(0, Math.min(4, Math.round(Number(d.screens) || 0))),
    laptop: !!d.laptop,
    chair: CHAIRS.some((c) => c.id === d.chair) ? d.chair : "padrao",
    color: typeof d.color === "string" && HEX.test(d.color) ? d.color : "#3b9cff",
    items: Array.isArray(d.items) ? [...new Set(d.items.filter((i) => SHOP_ITEMS.some((s) => s.id === i)))].slice(0, MAX_ITEMS) : [],
    plate: typeof d.plate === "string" ? d.plate.slice(0, 20) : undefined,
    updatedAt: Number(d.updatedAt) || 0,
  };
}
