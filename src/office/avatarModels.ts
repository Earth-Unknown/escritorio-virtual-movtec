import type { Look } from "./types";

export const AVATAR_MODELS = [
  "Personalizado", "Miguel Fiel", "Maria", "Lucas", "Leonardo",
  "Leandro", "João", "George", "Gabriel",
  "Beatriz Melo", "Ana Beatriz", "Diego", "Jeans e corrente", "Brenno", "Lorraine", "Vitória · SDR", "Mitsi", "Liandra",
];

/** Usa as folhas direcionais originais, incluindo os quadros de gesto e corrida. */
export const avatarModelSprite = (model: number) => model === 13 ? "brenno" : model === 14 ? "lorraine" : "team-" + model;

/** Sprite pronto do personagem (ou nada, quando ele é montado com as peças). */
export const premadeSprite = (look: Look) => look.model && look.model < 15 ? avatarModelSprite(look.model) : undefined;

// As combinações vestem o corpo escolhido usando as mesmas peças do provador.
export const modelOutfits: Partial<Look>[] = [
  {}, { top: 4, shirt: 9, hair: 5, neck: 3 }, { top: 7, shirt: 12, hair: 10 },
  { top: 0, shirt: 0, hair: 0, beard: 1 }, { top: 4, shirt: 9, hair: 16, beard: 2 },
  { top: 0, shirt: 9, hair: 4 }, { top: 0, shirt: 7, hair: 9, detail: 1 },
  { top: 4, shirt: 9, hair: 0 }, { top: 4, shirt: 9, hair: 5, beard: 1 },
  { top: 4, shirt: 9, hair: 14 }, { top: 4, shirt: 9, hair: 10, glasses: 1, neck: 3 },
  { top: 8, shirt: 8, hair: 4, beard: 1, detail: 4 }, { top: 3, shirt: 9, hair: 8, pants: 6, detail: 2 },
];

export function withOutfit(look: Look, index: number): Look {
  if (index===16 || index===17) return { ...look, body:"feminine", model:index };
  if (index===15) return { ...look, body:"feminine", model:15, skin:2, hair:3, hairLength:0, hairColor:0, top:7, shirt:12, pants:3, hat:0, glasses:0, beard:0, neck:0, detail:0 };
  return { ...look, model: index, hat: 0, beard: 0, neck: 0, detail: 0, glasses: 0, hairLength: 0, ...modelOutfits[index] };
}
