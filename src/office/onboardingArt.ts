/** Arte dos quadros da Sala de Onboarding (desenho próprio, cores da parceria Google; sem logos oficiais). */
const DOTS = ["#3d6fe0", "#e0463b", "#f4b82e", "#2f9c5a"];

export function paintFrameArt(canvas: HTMLCanvasElement, variant: "dark" | "light") {
  const ctx = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  const dark = variant === "dark";
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (dark) { bg.addColorStop(0, "#10152b"); bg.addColorStop(1, "#243a7a"); }
  else { bg.addColorStop(0, "#f7f9ff"); bg.addColorStop(1, "#dbe6ff"); }
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  // quatro pontos coloridos (genérico, não é o símbolo oficial)
  DOTS.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(w * (0.3 + i * 0.13), h * 0.2, h * 0.05, 0, Math.PI * 2); ctx.fill();
  });
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = dark ? "#ffffff" : "#1b2a55";
  ctx.font = `600 ${Math.round(h * 0.22)}px sans-serif`;
  ctx.fillText("Gemini", w / 2, h * 0.47, w * 0.88);
  ctx.fillStyle = dark ? "#a9c1ff" : "#3d6fe0";
  ctx.font = `500 ${Math.round(h * 0.17)}px sans-serif`;
  ctx.fillText("Enterprise", w / 2, h * 0.68, w * 0.88);
  ctx.fillStyle = dark ? "#ffffff88" : "#1b2a5588";
  ctx.font = `${Math.round(h * 0.09)}px sans-serif`;
  ctx.fillText(dark ? "Movtec · Parceira Google" : "Agentes de IA no trabalho", w / 2, h * 0.88, w * 0.9);
}
