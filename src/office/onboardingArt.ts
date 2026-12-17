/** Arte dos quadros da Sala de Onboarding (desenho próprio, cores da parceria Google; sem logos oficiais). */
const DOTS = ["#3d6fe0", "#e0463b", "#f4b82e", "#2f9c5a"];

export type FrameArt = "dark" | "light" | "vinyl" | "sunset" | "guitarRed" | "guitarWhite";

function paintMusicArt(canvas: HTMLCanvasElement, variant: FrameArt) {
  const ctx = canvas.getContext("2d")!;
  const { width: w, height: h } = canvas;
  if (variant === "vinyl") {
    ctx.fillStyle = "#f2e6cf"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#17171d"; ctx.beginPath(); ctx.arc(w / 2, h * 0.45, w * 0.42, 0, 7); ctx.fill();
    ctx.strokeStyle = "#2c2c36"; ctx.lineWidth = 3;
    for (const r of [0.34, 0.27, 0.2]) { ctx.beginPath(); ctx.arc(w / 2, h * 0.45, w * r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = "#e0463b"; ctx.beginPath(); ctx.arc(w / 2, h * 0.45, w * 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = "#f2e6cf"; ctx.beginPath(); ctx.arc(w / 2, h * 0.45, w * 0.025, 0, 7); ctx.fill();
    ctx.fillStyle = "#17171d"; ctx.fillRect(w * 0.2, h * 0.82, w * 0.6, h * 0.04); ctx.fillRect(w * 0.3, h * 0.9, w * 0.4, h * 0.03);
    return;
  }
  if (variant === "sunset") {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#3b2a6e"); g.addColorStop(0.55, "#e0647a"); g.addColorStop(1, "#f6b45a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffe9a8"; ctx.beginPath(); ctx.arc(w / 2, h * 0.58, w * 0.26, 0, 7); ctx.fill();
    ctx.fillStyle = "#2a1f4d"; ctx.fillRect(0, h * 0.68, w, h * 0.32);
    ctx.fillStyle = "#3d2d70"; ctx.beginPath(); ctx.moveTo(0, h * 0.8); ctx.lineTo(w * 0.35, h * 0.62); ctx.lineTo(w * 0.7, h * 0.78); ctx.lineTo(w, h * 0.66); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    return;
  }
  // violões pendurados na parede escura
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#4a4f56"); g.addColorStop(1, "#2d3136");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const red = variant === "guitarRed";
  const body = red ? "#c4412f" : "#f1ead8", edge = red ? "#7a2217" : "#b9ae93";
  ctx.save(); ctx.translate(w / 2, h * 0.62); ctx.rotate(0.12);
  ctx.fillStyle = "#2a1f18"; ctx.fillRect(-w * 0.035, -h * 0.55, w * 0.07, h * 0.55);
  ctx.fillRect(-w * 0.07, -h * 0.6, w * 0.14, h * 0.08);
  ctx.fillStyle = edge; ctx.beginPath(); ctx.ellipse(0, h * 0.14, w * 0.3, h * 0.17, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -h * 0.03, w * 0.22, h * 0.11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, h * 0.14, w * 0.27, h * 0.15, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -h * 0.03, w * 0.19, h * 0.095, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#1c1410"; ctx.beginPath(); ctx.arc(0, h * 0.08, w * 0.07, 0, 7); ctx.fill();
  ctx.restore();
}

export function paintFrameArt(canvas: HTMLCanvasElement, variant: FrameArt) {
  if (variant !== "dark" && variant !== "light") { paintMusicArt(canvas, variant); return; }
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
