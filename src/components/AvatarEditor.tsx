import { TEAMS, type TeamId } from "../config";
import type { Profile } from "../office/types";
import { AVATAR_MODELS, withOutfit } from "../office/avatarModels";
import { AvatarCanvas } from "./AvatarCanvas";

interface Props {
  profile: Profile;
  onChange: (profile: Profile) => void;
}

export function AvatarEditor({profile,onChange}:Props) {
  return <div className="preset-picker">
    <label>Seu nome<input value={profile.name} maxLength={20} onChange={e=>onChange({...profile,name:e.target.value})} /></label>
    <label>Sua equipe<select value={profile.team} onChange={e=>onChange({...profile,team:e.target.value as TeamId})}>
      {TEAMS.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}
    </select></label>
    <fieldset><legend>Escolha seu personagem</legend>
      <div>{AVATAR_MODELS.slice(1).map((label,i)=>{
        const model=i+1;
        const look=withOutfit(profile.look,model);
        return <button key={model} type="button" aria-pressed={profile.look.model===model}
          onClick={()=>onChange({...profile,look})}>
          <AvatarCanvas look={look} pixel={2} /><span>{label}</span>
        </button>;
      })}</div>
    </fieldset>
  </div>;
}
