import { useState, type ReactNode } from "react";
import { TEAMS, type TeamId } from "../config";
import {
  ACC_COLORS, BEARDS, DETAILS, GLASSES, HAIR_COLORS, HAIR_STYLES, HATS, NECKS, PANTS, SHIRTS, SKINS, TOPS, randomLook,
} from "../office/look";
import type { Dir, Look, Profile } from "../office/types";
import { AVATAR_MODELS, withOutfit } from "../office/avatarModels";
import { AvatarCanvas } from "./AvatarCanvas";
import { HAIR_BANGS, HAIR_LENGTHS, HAIR_TEXTURES } from "../office/layeredHair";

const TABS = [
  { id: "look", label: "Aparência", icon: "✦" }, { id: "clothes", label: "Roupas", icon: "♧" },
  { id: "accessories", label: "Acessórios", icon: "◇" }, { id: "profile", label: "Perfil", icon: "♙" },
] as const;
const ROTATION: Dir[] = ["down", "left", "up", "right"];

function Palette({ title, colors, value, onChange, names }: { names?: string[]; title: string; colors: string[]; value: number; onChange: (i: number) => void }) {
  return <fieldset><legend>{title}</legend><div className="wardrobe-palette">
    {colors.map((color, index) => <button type="button" key={color + index} style={{ background: color }}
      onClick={() => onChange(index)} aria-pressed={value === index} title={names?.[index]} aria-label={names?.[index] ?? `${title} · tom ${index + 1}`} />)}
  </div></fieldset>;
}

function Choices({ title, items, value, onChange, preview }: { preview?: (index: number) => ReactNode; title: string; items: string[]; value: number; onChange: (i: number) => void }) {
  return <fieldset><legend>{title}</legend><div className={preview ? "wardrobe-choices illustrated" : "wardrobe-choices"}>
    {items.map((label, index) => <button type="button" key={label} onClick={() => onChange(index)}
      aria-label={label} aria-pressed={value === index}>{preview?.(index)}{label}</button>)}
  </div></fieldset>;
}

interface Props {
  profile: Profile;
  onChange: (profile: Profile) => void;
}

export function AvatarEditor({ profile, onChange }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("look");
  const [rotation, setRotation] = useState(0);
  const [walking, setWalking] = useState(false);
  const { look } = profile;
  const model = look.model ?? 0;
  const setLook = (patch: Partial<Look>) => onChange({ ...profile, look: { ...look, model: 0, ...patch } });
  const changeBody = (body: NonNullable<Look["body"]>) => {
    const outfit = { ...look, model: 0 };
    onChange({ ...profile, look: { ...outfit, body } });
  };
  const bodyPicker = <fieldset className="body-picker"><legend>Escolha seu corpo</legend>
    {(["feminine", "masculine"] as const).map(body => (
      <button type="button" key={body} aria-pressed={look.body === body} onClick={() => changeBody(body)}>
        <AvatarCanvas look={{ ...look, body, model: 0, hair: 4, top: 0, hat: 0, beard: 0, glasses: 0, neck: 0, detail: 0 }} pixel={2} />
        {body === "feminine" ? "Feminino" : "Masculino"}
      </button>
    ))}
  </fieldset>;

  return (
    <div className="wardrobe">
      <aside className="wardrobe-nav">
        {bodyPicker}
        <nav aria-label="Categorias do provador">
          {TABS.map(category => (
            <button key={category.id} disabled={!look.body} type="button" aria-pressed={tab === category.id} onClick={() => setTab(category.id)}>
              <span aria-hidden="true">{category.icon}</span>{category.label}
            </button>
          ))}
        </nav>
        <label>Seu nome<input value={profile.name} placeholder="Seu nome" maxLength={20} onChange={e => onChange({ ...profile, name: e.target.value })} /></label>
        <label>Sua equipe<select value={profile.team} onChange={e => onChange({ ...profile, team: e.target.value as TeamId })}>
          {TEAMS.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
        </select></label>
      </aside>

      <section className="wardrobe-stage" aria-label="Prévia do avatar">
        <div className="wardrobe-character">
          <AvatarCanvas look={look} name={profile.name} pixel={14} detailed direction={ROTATION[rotation]} animate={walking} />
        </div>
        <div className="wardrobe-view">
          <button type="button" onClick={() => setRotation((rotation + 3) % 4)} aria-label="Girar para a esquerda">↶</button>
          <button type="button" onClick={() => setWalking(!walking)} aria-pressed={walking}>{walking ? "Parar" : "Andar"}</button>
          <button type="button" onClick={() => setRotation((rotation + 1) % 4)} aria-label="Girar para a direita">↷</button>
        </div>
      </section>

      <section className="wardrobe-panel" aria-label={TABS.find(category => category.id === tab)?.label}>
        {!look.body && <p>Escolha o corpo para experimentar os penteados, as roupas e os acessórios.</p>}
        <h3 hidden={!look.body}>{TABS.find(category => category.id === tab)?.label}</h3>
        {look.body && tab === "look" && <>
          <fieldset><legend>Penteado</legend><div className="wardrobe-hair">
            {HAIR_STYLES.map((label, hair) => <button type="button" key={label} title={label} aria-label={label}
              aria-pressed={!look.hairLength && look.hair === hair} onClick={() => setLook({ hair, hairLength: 0 })}>
              <AvatarCanvas look={{ ...look, model: 0, hair, hairLength: 0, hat: 0, glasses: 0, detail: 0 }} bust detailed />
              <small>{label}</small>
            </button>)}
          </div></fieldset>
          <fieldset className="hair-builder"><legend>Montar cabelo</legend>
            <p>Combine comprimento, textura e franja.</p>
            {([["Comprimento", HAIR_LENGTHS, "hairLength"], ["Textura", HAIR_TEXTURES, "hairTexture"], ["Franja", HAIR_BANGS, "bangs"]] as const).map(([title, items, field]) => (
              <div key={field} className="hair-builder-row"><span>{title}</span><div className="wardrobe-hair">
                {items.map((label, index) => {
                  const value = field === "hairLength" ? index + 1 : index;
                  const cut = { hairLength: look.hairLength || 2, hairTexture: look.hairTexture ?? 0, bangs: look.bangs ?? 0, [field]: value };
                  return <button type="button" key={label} title={label} aria-label={`${title}: ${label}`}
                    aria-pressed={!!look.hairLength && (look[field] ?? 0) === value} onClick={() => setLook(cut)}>
                    <AvatarCanvas look={{ ...look, model: 0, ...cut, hat: 0, glasses: 0, detail: 0 }} bust detailed />
                    <small>{label}</small>
                  </button>;
                })}
              </div></div>
            ))}
          </fieldset>
          <Palette names={["Castanho escuro","Castanho","Ruivo","Dourado","Grisalho","Cereja","Preto azulado","Chocolate","Cobre","Loiro claro","Platinado","Bordô","Lilás","Azul","Verde-petróleo","Rosa"]} title="Cor do cabelo" colors={HAIR_COLORS} value={look.hairColor} onChange={hairColor => setLook({ hairColor })} />
          <Palette title="Tom de pele" colors={SKINS} value={look.skin} onChange={skin => setLook({ skin })} />
          <Choices title="Rosto" items={BEARDS} value={look.beard} onChange={beard => setLook({ beard })} />
        </>}
        {look.body && tab === "clothes" && <>
          <Choices preview={top => <AvatarCanvas look={{ ...look, model: 0, top }} pixel={2} />} title="Parte de cima" items={TOPS} value={look.top} onChange={top => setLook({ top })} />
          <Palette title="Cor da roupa" colors={SHIRTS} value={look.shirt} onChange={shirt => setLook({ shirt })} />
          <Palette title="Calça" colors={PANTS} value={look.pants} onChange={pants => setLook({ pants })} />
          <button type="button" className="wardrobe-custom" aria-pressed={look.pants === 6} onClick={() => setLook({ pants: 6 })}>Jeans claro rasgado</button>
        </>}
        {tab === "accessories" && <>
          <Choices title="Óculos" items={GLASSES} value={look.glasses} onChange={glasses => setLook({ glasses })} />
          <Choices preview={hat => <AvatarCanvas look={{ ...look, model: 0, hat }} bust />} title="Cabeça" items={HATS} value={look.hat} onChange={hat => setLook({ hat })} />
          <Choices title="Pescoço" items={NECKS} value={look.neck ?? 0} onChange={neck => setLook({ neck })} />
          <Choices title="Detalhes" items={DETAILS} value={look.detail ?? 0} onChange={detail => setLook({ detail })} />
          <Palette title="Cor dos acessórios" colors={ACC_COLORS} value={look.accColor} onChange={accColor => setLook({ accColor })} />
        </>}
        {tab === "profile" && <>
          <dl className="wardrobe-profile">
            <dt>Nome</dt><dd>{profile.name || "Preencha ao lado"}</dd>
            <dt>Equipe</dt><dd>{TEAMS.find(team => team.id === profile.team)?.name}</dd>
          </dl>
          <button type="button" className="wardrobe-custom" onClick={() => { onChange({ ...profile, look: { ...randomLook(), body: look.body } }); setTab("look"); }}>Sortear visual</button>
        </>}
      </section>

      <fieldset className="wardrobe-models" disabled={!look.body}>
        <legend>Personagens prontos</legend>
        <div>
          {AVATAR_MODELS.map((label, index) => (
            <button type="button" key={label} aria-pressed={model === index} onClick={() => index ? onChange({ ...profile, look: withOutfit(look, index) }) : setLook({ model: 0 })}>
              <AvatarCanvas look={index ? withOutfit(look, index) : { ...look, model: 0 }} pixel={2} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
