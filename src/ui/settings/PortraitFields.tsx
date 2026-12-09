import { appearanceOf, BODY_FRAMES } from '../../core/character/appearance';
import type { HeroAppearance } from '../../core/types';
import { EYE_COLORS, HAIR_COLORS, SKIN_TONES } from '../../render/rig/palettes';

function Swatches({ label, prefix, colours, value, set }: {
  label: string; prefix: string; colours: readonly string[]; value: number; set(i: number): void;
}) {
  return <div className="stack tight" role="group" aria-label={label}>
    <span className="label">{label}</span>
    <div className="swatches">{colours.map((c, i) =>
      <button key={c} className={`swatch ${value % colours.length === i ? 'on' : ''}`} style={{ background: c }}
        aria-label={`${label} ${i + 1}`} aria-pressed={value % colours.length === i} data-testid={`${prefix}-${i}`}
        onClick={() => set(i)} />)}</div>
  </div>;
}

function Choice({ label, options, value, set }: {
  label: string; options: readonly string[]; value: number; set(i: number): void;
}) {
  return <label className="stack tight"><span className="label">{label}</span>
    <select className="field" value={value % options.length} onChange={event => set(Number(event.target.value))}>
      {options.map((name, i) => <option key={name} value={i}>{name}</option>)}
    </select>
  </label>;
}

/** Both flows edit a draft. Only the caller decides when it becomes the saved hero. */
export function PortraitFields({ draft, change }: { draft: HeroAppearance; change(a: HeroAppearance): void }) {
  const a = appearanceOf(draft);
  const female = a.frame === 'female';
  const patch = (p: Partial<HeroAppearance>) => change({ ...draft, ...p });
  return <div className="stack">
    <div className="seg" role="group" aria-label="Body frame">{BODY_FRAMES.map(frame =>
      <button key={frame} aria-pressed={frame === a.frame} className={`chip ${frame === a.frame ? 'on' : ''}`}
        onClick={() => patch({ frame })}>{frame === 'female' ? 'Female frame' : 'Male frame'}</button>)}</div>
    <Swatches label="Skin tone" prefix="skin" colours={SKIN_TONES} value={a.skinTone} set={skinTone => patch({ skinTone })} />
    <Swatches label="Hair colour" prefix="hair" colours={HAIR_COLORS} value={a.hairColor} set={hairColor => patch({ hairColor })} />
    <Choice label="Hairstyle" options={female ? ['High ponytail','Side braid','Bob','Long waves','Bun','Pixie'] :
      ['Messy crop','Swept back','Undercut','Top knot','Tied fringe','Braided ridge']} value={a.hairStyle} set={hairStyle => patch({ hairStyle })} />
    <details><summary className="btn ghost">Face and height</summary>
      <div className="stack">
        <Swatches label="Eye colour" prefix="eye" colours={EYE_COLORS} value={a.eyeColor} set={eyeColor => patch({ eyeColor })} />
        <Choice label="Face" options={female ? ['Heart','Oval','Round','Slender'] : ['Square','Broad','Long','Round']}
          value={a.faceShape} set={faceShape => patch({ faceShape })} />
        <Choice label="Eyes" options={['Round','Almond','Hooded']} value={a.eyeShape} set={eyeShape => patch({ eyeShape })} />
        <Choice label="Brows" options={female ? ['Soft arch','High arch','Straight'] : ['Flat','Stern','Rugged']}
          value={a.browStyle} set={browStyle => patch({ browStyle })} />
        <Choice label="Nose" options={female ? ['Button','Straight','Upturned'] : ['Straight','Broad','Aquiline']}
          value={a.noseStyle} set={noseStyle => patch({ noseStyle })} />
        <Choice label="Mouth" options={female ? ['Full','Small','Wide'] : ['Thin','Firm','Half smile']}
          value={a.mouthStyle} set={mouthStyle => patch({ mouthStyle })} />
        {!female && <Choice label="Facial hair" options={['None','Stubble','Short beard','Goatee']}
          value={a.facialHair} set={facialHair => patch({ facialHair })} />}
        <Choice label="Mark" options={['Cheek plaster','None','Freckles','Scar','Beauty mark']}
          value={a.mark} set={mark => patch({ mark })} />
        <label className="stack tight"><span className="label">Height</span>
          <input type="range" style={{ minHeight: 44 }} min={0} max={100} value={Math.round(a.height * 100)}
            onChange={event => patch({ height: Number(event.target.value) / 100 })} />
        </label>
      </div>
    </details>
  </div>;
}
