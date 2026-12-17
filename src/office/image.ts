/** Reduz uma imagem (print/foto) pra caber numa mensagem: lado maior 1280 px, JPEG. */
export async function imageToDataUrl(file: Blob, maxSide = 1280): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  let q = 0.82, out = c.toDataURL("image/jpeg", q);
  while (out.length > 380_000 && q > 0.4) { q -= 0.12; out = c.toDataURL("image/jpeg", q); }
  if (out.length > 380_000 && maxSide > 800) return imageToDataUrl(file, 800);
  return out;
}
