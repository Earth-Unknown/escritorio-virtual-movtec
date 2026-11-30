import { TEAMS, type TeamId } from "../config";
import {
  ACC_COLORS, BEARDS, GLASSES, HAIR_COLORS, HAIR_STYLES, HATS, PANTS, SHIRTS, SKINS, TOPS, randomLook,
} from "../office/sprite";
import type { Look, Profile } from "../office/types";
import { AvatarCanvas } from "./AvatarCanvas";

function Swatches({ colors, value, onChange }: { colors: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div className="swatches">
      {colors.map((c, i) => (
        <button key={c + i} className={`swatch ${i === value ? "sel" : ""}`} style={{ background: c }} onClick={() => onChange(i)} aria-label={c} />
      ))}
    </div>
  );
}

function Chips({ items, value, onChange }: { items: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div className="chips">
      {items.map((s, i) => (
        <button key={s} className={`chip ${i === value ? "sel" : ""}`} onClick={() => onChange(i)}>{s}</button>
      ))}
    </div>
  );
}

interface Props {
  profile: Profile;
  onChange: (p: Profile) => void;
}

/** Nome, equipe e visual do bonequinho (roupa e adereços). */
export function AvatarEditor({ profile, onChange }: Props) {
  const { look } = profile;
  const setLook = (patch: Partial<Look>) => onChange({ ...profile, look: { ...look, ...patch } });

  return (
    <div className="editor">
      <div className="options wide">
        <label>Seu nome</label>
        <input
          className="name-input"
          placeholder="Seu nome"
          maxLength={20}
          value={profile.name}
          onChange={(e) => onChange({ ...profile, name: e.target.value })}
        />
        <label>Sua equipe</label>
        <select value={profile.team} onChange={(e) => onChange({ ...profile, team: e.target.value as TeamId })}>
          {TEAMS.map((t) => (
            <option key={t.id} value={t.id}>{t.name}{t.master ? " (entra em todas as salas)" : ""}</option>
          ))}
        </select>
      </div>
      <div className="creator">
        <div className="preview">
          <AvatarCanvas look={look} pixel={5} animate />
          <button className="ghost small-btn" onClick={() => onChange({ ...profile, look: randomLook() })}>🎲 Aleatório</button>
        </div>
        <div className="options">
          <label>Pele</label>
          <Swatches colors={SKINS} value={look.skin} onChange={(skin) => setLook({ skin })} />
          <label>Cabelo</label>
          <Chips items={HAIR_STYLES} value={look.hair} onChange={(hair) => setLook({ hair })} />
          <Swatches colors={HAIR_COLORS} value={look.hairColor} onChange={(hairColor) => setLook({ hairColor })} />
          <label>Rosto</label>
          <Chips items={BEARDS} value={look.beard} onChange={(beard) => setLook({ beard })} />
        </div>
      </div>

      <div className="options wide">
        <label>Roupa</label>
        <Chips items={TOPS} value={look.top} onChange={(top) => setLook({ top })} />
        <Swatches colors={SHIRTS} value={look.shirt} onChange={(shirt) => setLook({ shirt })} />
        <label>Calça</label>
        <Swatches colors={PANTS} value={look.pants} onChange={(pants) => setLook({ pants })} />
        <label>Óculos</label>
        <Chips items={GLASSES} value={look.glasses} onChange={(glasses) => setLook({ glasses })} />
        <label>Na cabeça</label>
        <Chips items={HATS} value={look.hat} onChange={(hat) => setLook({ hat })} />
        <label>Cor do adereço / gravata</label>
        <Swatches colors={ACC_COLORS} value={look.accColor} onChange={(accColor) => setLook({ accColor })} />
      </div>

    </div>
  );
}
