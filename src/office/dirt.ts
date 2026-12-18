/** Estado de sujeira compartilhado (banheiro e copa). Lido pelos móveis e pela cena. */
export const dirt: Record<"banheiro" | "copa", boolean> = { banheiro: false, copa: false };
