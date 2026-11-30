import { useState } from "react";

interface Props {
  zoneName: string;
  img: string | null;
  by?: string;
  canEdit: boolean;
  onSave: (dataUrl: string) => void;
  onClose: () => void;
}

/** Reduz a foto para 640x360 (JPEG leve) para mandar pra todo mundo em tempo real. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 360;
    const ctx = c.getContext("2d")!;
    const s = Math.max(c.width / img.width, c.height / img.height);
    ctx.drawImage(img, (c.width - img.width * s) / 2, (c.height - img.height * s) / 2, img.width * s, img.height * s);
    let q = 0.75, out = c.toDataURL("image/jpeg", q);
    while (out.length > 180_000 && q > 0.3) {
      q -= 0.1;
      out = c.toDataURL("image/jpeg", q);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function TvModal({ zoneName, img, by, canEdit, onSave, onClose }: Props) {
  const [preview, setPreview] = useState<string | null>(img);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>📺 TV — {zoneName}</h3>
        {preview ? <img className="tv-preview" src={preview} alt="" /> : <div className="tv-empty">Sem foto ainda</div>}
        {by && preview === img && <div className="muted-text small-note">Colocada por {by}</div>}
        {canEdit ? (
          <>
            <label className="file-btn">
              📷 Escolher foto da equipe
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setBusy(true);
                  setError("");
                  try { setPreview(await shrink(f)); } catch { setError("Não consegui abrir essa imagem."); }
                  setBusy(false);
                }}
              />
            </label>
            {error && <div className="error">{error}</div>}
          </>
        ) : (
          <p className="muted-text">Só a equipe de {zoneName} (ou Processos e Chefes) troca essa foto.</p>
        )}
        <div className="modal-actions">
          <button onClick={onClose}>Fechar</button>
          {canEdit && (
            <button className="primary" disabled={!preview || preview === img || busy} onClick={() => { onSave(preview!); onClose(); }}>
              Colocar na TV
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
