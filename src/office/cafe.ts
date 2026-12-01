export const CAFE_MENU = [
  { id: "espresso", label: "Café expresso", group: "Bebidas", sound: "sip" },
  { id: "latte", label: "Café com leite", group: "Bebidas", sound: "sip" },
  { id: "orange", label: "Suco de laranja", group: "Bebidas", sound: "sip" },
  { id: "water", label: "Água", group: "Bebidas", sound: "sip" },
  { id: "cheesebread", label: "Pão de queijo", group: "Salgados", sound: "bite" },
  { id: "coxinha", label: "Coxinha", group: "Salgados", sound: "crunch" },
  { id: "sandwich", label: "Sanduíche", group: "Salgados", sound: "bite" },
  { id: "strawberrytoast", label: "Torrada de morango", group: "Doces e frutas", sound: "crunch" },
  { id: "eggtoast", label: "Torrada com ovo", group: "Salgados", sound: "crunch" },
  { id: "cake", label: "Bolo de chocolate", group: "Doces e frutas", sound: "bite" },
  { id: "cookie", label: "Cookie", group: "Doces e frutas", sound: "crunch" },
  { id: "fruit", label: "Salada de frutas", group: "Doces e frutas", sound: "bite" },
  { id: "tea", label: "Chá", group: "Bebidas", sound: "sip" },
  { id: "smoothie", label: "Vitamina de morango", group: "Bebidas", sound: "sip" },
  { id: "chocolate", label: "Chocolate quente", group: "Bebidas", sound: "sip" },
  { id: "redbull", label: "Red Bull", group: "Bebidas", sound: "sip" },
  { id: "soda", label: "Refri", group: "Bebidas", sound: "sip" },
  { id: "juice", label: "Suco de caixinha", group: "Bebidas", sound: "sip" },
  { id: "apple", label: "Maçã", group: "Doces e frutas", sound: "crunch" },
] as const;

/** O que a geladeira oferece (bebidas geladas). */
export const FRIDGE_IDS: readonly string[] = ["redbull", "soda", "juice", "orange", "water", "smoothie"];

export type CafeItem = typeof CAFE_MENU[number];
export type CafeOrder = { item: CafeItem; started: number };
export const CAFE_DURATION = 1550;

export const cafeItem = (id: unknown) => CAFE_MENU.find(item => item.id === id);
export const cafeSprite = (item: CafeItem) => "cafe-" + item.id;

/** Sons originais. Ruído filtrado dá textura às mordidas e aos goles. */
export function playCafeSound(ctx: AudioContext, sound: CafeItem["sound"], volume: number) {
  if (ctx.state !== "running" || volume <= 0) return;
  const start = ctx.currentTime;
  const bus = ctx.createGain();
  bus.gain.value = volume * 0.32;
  bus.connect(ctx.destination);
  const sample = ctx.createBuffer(1, Math.round(ctx.sampleRate * .2), ctx.sampleRate);
  const data = sample.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const sipping = sound === "sip";
  const crisp = sound === "crunch";
  const moments = sipping ? [.22, .64, .97] : [.21, .37, .65, .88];
  moments.forEach((offset, i) => {
    const when = start + offset;
    const elapsed = sipping ? .15 : .07 + i * .009;
    const source = ctx.createBufferSource();
    source.buffer = sample;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = sipping ? 4 : 1.4;
    const frequency = sipping ? 520 + i * 55 : crisp ? 2200 - i * 260 : 880 - i * 80;
    filter.frequency.setValueAtTime(frequency, when);
    filter.frequency.exponentialRampToValueAtTime(frequency * .61, when + elapsed);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.001, when);
    gain.gain.exponentialRampToValueAtTime(sipping ? .31 : .58 / (1 + .32 * i), when + (sipping ? .034 : .006));
    gain.gain.exponentialRampToValueAtTime(.001, when + elapsed);
    source.connect(filter).connect(gain).connect(bus);
    source.start(when);
    source.stop(when + elapsed);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      if (i === moments.length - 1) bus.disconnect();
    };
  });
  return () => bus.disconnect();
}
