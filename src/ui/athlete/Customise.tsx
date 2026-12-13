import { Skylight } from './Skylight';
import { useRef, useEffect, useState } from 'react';
import { appearanceOf } from '../../core/character/appearance';
import type { Hero, Morphology } from '../../core/types';
import { hair, kits, skin, portrait } from '../../render/athlete/portrait';
import { Picture } from './Picture';

export const sample: Hero['appearance'] = {
  skinTone: 2,
  hairColor: 0,
  hairStyle: 1,
  eyeColor: 0,
  build: 0.5,
  faceShape: 1,
  mark: 1,
  frame: 'male',
  wear: { top: 'singlet', bottom: 'shorts', color: 0 },
};

export const partner: Hero['appearance'] = {
  ...sample,
  frame: 'female',
  hairStyle: 4,
  hairColor: 1,
  skinTone: 1,
  wear: { top: 'sports-top', bottom: 'shorts', color: 3 },
};
function Head({ look, morph }: { look: Hero['appearance']; morph: Morphology }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.clearRect(0, 0, 40, 32);
    g.save();
    g.translate(-18, 0);
    portrait(g, look, morph);
    g.restore();
  }, [look, morph]);
  return <canvas width={40} height={32} ref={ref} aria-hidden="true" />;
}
function Swatches({
  palette,
  name,
  index,
  select,
}: {
  palette: string[][];
  name: string;
  index: number;
  select(i: number): void;
}) {
  return (
    <div className="rb-field">
      <div className="rb-swatches">
        {palette.map((colors, i) => (
          <button
            type="button"
            key={i}
            aria-label={name + ' ' + (i + 1)}
            aria-pressed={index % palette.length === i}
            onClick={() => select(i)}
          >
            <span style={{ background: colors[1] }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Customise({
  hero,
  morph,
  motion,
  submit,
}: {
  hero: Hero | undefined;
  morph: Morphology;
  motion: boolean;
  submit(name: string, look: Hero['appearance'], keepDiary: boolean): void;
}) {
  const [name, setName] = useState(hero?.name ?? '');
  const [a, set] = useState(() => appearanceOf(hero?.appearance ?? sample));
  const [group, tab] = useState('Body');
  const [tone, colour] = useState('Skin');
  const [changed, react] = useState(0);
  useEffect(() => {
    if (!changed) return;
    const id = setTimeout(() => react(0), 560);
    return () => clearTimeout(id);
  }, [changed]);
  const f = a.frame === 'female',
    wear = a.wear;
  function update(changes: Partial<typeof a>) {
    set({ ...a, ...changes });
    react((n) => n + 1);
  }
  const haircuts = f
    ? ['Long', 'Braid', 'Bun', 'Bob', 'Pony', 'Band']
    : ['Sweep', 'Spikes', 'Curls', 'Crop', 'Tail', 'Band'];
  function options(items: string[], value: number, change: (n: number) => void) {
    return (
      <div className="rb-choice">
        {items.map((label, i) => (
          <button type="button" key={label} onClick={() => change(i)} aria-pressed={i === value}>
            {label}
          </button>
        ))}
      </div>
    );
  }
  const colours = {
    Skin: (
      <Swatches
        palette={skin}
        name="Skin tone"
        index={a.skinTone}
        select={(skinTone) => update({ skinTone })}
      />
    ),
    Locks: (
      <Swatches
        palette={hair}
        name="Hair colour"
        index={a.hairColor}
        select={(hairColor) => update({ hairColor })}
      />
    ),
    Fabric: (
      <Swatches
        palette={kits}
        name="Kit colour"
        index={wear.color}
        select={(color) => update({ wear: { ...wear, color } })}
      />
    ),
    Shoes: (
      <Swatches
        palette={kits}
        name="Shoe colour"
        index={wear.shoes ?? wear.color}
        select={(shoes) => update({ wear: { ...wear, shoes } })}
      />
    ),
  };
  function shuffle() {
    const pick = (n: number) => Math.floor(Math.random() * n);
    update({
      hairStyle: pick(6),
      hairColor: pick(8),
      eyeColor: pick(6),
      faceShape: pick(3),
      wear: { ...wear, color: pick(6), shoes: pick(6), band: pick(3) },
    });
  }
  return (
    <form
      className="rb-editor rb-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) submit(name.trim(), a, new FormData(e.currentTarget).has('diary'));
      }}
    >
      <div className="rb-preview">
        <div className="fitting">
          <Skylight />
          <Picture
            studio
            label="Your athlete preview"
            look={a}
            morph={morph}
            motion={motion}
            action={motion && changed ? 'smile' : 'idle'}
          />
        </div>
        <div className="rb-stack">
          <input
            required
            value={name}
            aria-label="Athlete name"
            onChange={(e) => setName(e.target.value)}
            placeholder="Your nickname"
            maxLength={24}
            autoComplete="off"
          />
          {options(['Male', 'Female'], +f, (i) => {
            if (!!i !== f)
              update({
                frame: i ? 'female' : 'male',
                facialHair: 0,
                hairStyle: i ? 4 : 1,
                ...(!hero && ((i && wear === sample.wear) || (!i && wear === partner.wear))
                  ? { wear: (i ? partner : sample).wear! }
                  : {}),
              });
          })}
          <div className="rb-choice">
            <button type="button" onClick={shuffle}>
              Shuffle
            </button>
            <button
              type="button"
              onClick={() => update(appearanceOf(hero?.appearance ?? (f ? partner : sample)))}
            >
              Reset
            </button>
          </div>
        </div>
      </div>
      <div className="rb-choice rb-tabs">
        {['Body', 'Face', 'Hair', 'Kit', 'Tint', 'Gear'].map((x) => (
          <button type="button" key={x} aria-pressed={x === group} onClick={() => tab(x)}>
            {x}
          </button>
        ))}
      </div>
      <div className="rb-stack rb-options">
        {group === 'Body' && (
          <>
            {options(['Slim', 'Balanced', 'Broad'], [0, 0.5, 1].indexOf(a.build), (i) =>
              update({ build: i / 2 })
            )}
            <label>
              Starting build
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={a.build}
                onChange={(e) => update({ build: Number(e.target.value) })}
              />
            </label>
          </>
        )}
        {group === 'Hair' && (
          <div className="rb-hair">
            {haircuts.map((label, i) => (
              <button
                key={label}
                aria-pressed={a.hairStyle === i}
                type="button"
                onClick={() => update({ hairStyle: i })}
              >
                <Head look={{ ...a, hairStyle: i }} morph={morph} />
                {label}
              </button>
            ))}
          </div>
        )}
        {group === 'Face' && (
          <>
            {options(['Tapered', 'Soft', 'Wide'], a.faceShape, (i) => update({ faceShape: i }))}
            {options(['Brown', 'Teal', 'Blue', 'Olive'], a.eyeColor, (i) => update({ eyeColor: i }))}
            <div className="rb-choice">
              <button
                type="button"
                aria-pressed={a.mark === 2}
                onClick={() => update({ mark: a.mark === 2 ? 1 : 2 })}
              >
                Freckles
              </button>
              {!f && (
                <button
                  type="button"
                  aria-pressed={!!a.facialHair}
                  onClick={() => update({ facialHair: a.facialHair ? 0 : 1 })}
                >
                  Beard
                </button>
              )}
            </div>
          </>
        )}
        {group === 'Kit' && (
          <>
            {options(
              ['Singlet', 'T-shirt', 'Crop top'],
              ['singlet', 'tee', 'sports-top'].indexOf(wear.top),
              (i) => update({ wear: { ...wear, top: (['singlet', 'tee', 'sports-top'] as const)[i] } })
            )}
            {options(['Shorts', 'Leggings'], wear.bottom === 'shorts' ? 0 : 1, (i) =>
              update({ wear: { ...wear, bottom: i ? 'leggings' : 'shorts' } })
            )}
          </>
        )}
        {group === 'Tint' && (
          <>
            {options(Object.keys(colours), Object.keys(colours).indexOf(tone), (i) =>
              colour(Object.keys(colours)[i])
            )}
            {colours[tone as keyof typeof colours]}
          </>
        )}
        {group === 'Gear' && (
          <>
            {options(['Classic', 'Wristbands', 'Stud'], wear.band ?? 0, (i) =>
              update({ wear: { ...wear, band: i } })
            )}
            <small>TRAINERS</small>
            {colours.Shoes}
          </>
        )}
      </div>
      {!hero && (
        <label className="rb-check">
          <input type="checkbox" name="diary" />
          Keep a private diary of app actions here. Optional, export or erase in Profile.
        </label>
      )}
      <button className="rb-main" disabled={!name.trim()}>
        {hero ? 'Save changes' : 'Create athlete'}
      </button>
    </form>
  );
}
