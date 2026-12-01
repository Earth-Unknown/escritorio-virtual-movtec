import type { Look } from "./types";

export const AVATAR_MODELS = [
  "Personalizado", "Polo e crachá", "Camisa listrada", "Camiseta azul", "Polo e bigode",
  "Camiseta preta", "Camiseta marinho", "Polo clássico", "Degradê e barba",
  "Ondulado e polo", "Óculos e crachá", "Guardião e águia", "Jeans e corrente", "Brenno", "Lorraine",
];

export const avatarModelSprite = (model: number) => model === 13 ? "brenno" : model === 14 ? "lorraine" : "team-" + model;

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
  return { ...look, model: index, hat: 0, beard: 0, neck: 0, detail: 0, glasses: 0, ...modelOutfits[index] };
}
