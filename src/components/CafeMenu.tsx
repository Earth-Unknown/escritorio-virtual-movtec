import { useEffect, useRef, useState } from "react";
import { CAFE_MENU, cafeSprite, type CafeItem } from "../office/cafe";
import { spriteUrl } from "../office/pixelSprites";

const GROUPS = ["Bebidas", "Salgados", "Doces e frutas"] as const;

interface Props {
  sound: boolean;
  onSound: (enabled: boolean) => void;
  onOrder: (item: CafeItem) => void;
  onClose: () => void;
}

export function CafeMenu({ sound, onSound, onOrder, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [group, setGroup] = useState<CafeItem["group"]>("Bebidas");
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog ref={dialog} className="cafe-menu" onCancel={e => { e.preventDefault(); onClose(); }} aria-labelledby="cafe-title">
      <header>
        <div className="cafe-title">
          <img src={spriteUrl("espresso")} alt="" />
          <h2 id="cafe-title">Cardápio da Copa</h2>
        </div>
        <button className="ghost" onClick={onClose} aria-label="Fechar cardápio">×</button>
      </header>
      <div className="cafe-groups" aria-label="Categorias">
        {GROUPS.map(key => <button key={key} aria-pressed={key === group} onClick={() => setGroup(key)}>{key}</button>)}
      </div>
      <div className="cafe-items">
        {CAFE_MENU.filter(item => item.group === group).map(item => (
          <button key={item.id} onClick={() => onOrder(item)}>
            <img src={spriteUrl(cafeSprite(item))} alt="" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <label className="cafe-sound">
        <input type="checkbox" checked={sound} onChange={e => onSound(e.target.checked)} />
        Sons de comer e beber
      </label>
    </dialog>
  );
}
