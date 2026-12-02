export const MOODS = [
  ["😊", "Feliz"], ["🤩", "Com entusiasmo"], ["😌", "Em paz"],
  ["😴", "Com sono"], ["😔", "Para baixo"], ["😵‍💫", "Dia intenso"],
] as const;

export function validMood(value: unknown) {
  return MOODS.find(([emoji]) => emoji === value)?.[0];
}
