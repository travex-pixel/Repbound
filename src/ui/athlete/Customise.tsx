import { useState } from 'react';
import { appearanceOf } from '../../core/character/appearance';
import type { Hero, Morphology } from '../../core/types';
import { hair, kits, skin } from '../../render/athlete/portrait';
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
      {name}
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
  const wear = a.wear;
  const options = [
    [
      'Hair',
      ['Sweep', 'Spikes', 'Knot', 'Crop', 'Ponytail', 'Headband'],
      a.hairStyle,
      (v: number) => set({ ...a, hairStyle: v }),
    ],
    ['Jaw', ['Tapered', 'Soft', 'Wide'], a.faceShape, (v: number) => set({ ...a, faceShape: v })],
    [
      'Top',
      ['Singlet', 'T-shirt', 'Sports top'],
      ['singlet', 'tee', 'sports-top'].indexOf(wear.top),
      (v: number) => set({ ...a, wear: { ...wear, top: (['singlet', 'tee', 'sports-top'] as const)[v] } }),
    ],
    [
      'Bottom',
      ['Shorts', 'Leggings'],
      wear.bottom === 'shorts' ? 0 : 1,
      (v: number) => set({ ...a, wear: { ...wear, bottom: v ? 'leggings' : 'shorts' } }),
    ],
  ] as const;
  return (
    <form
      className="rb-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) submit(name.trim(), a, new FormData(e.currentTarget).has('diary'));
      }}
    >
      <div className="rb-preview">
        <Picture look={a} morph={morph} motion={motion} studio label="Your athlete preview" />
        <div className="rb-stack">
          <label>
            Athlete name
            <input
              autoComplete="off"
              name="athlete"
              maxLength={24}
              placeholder="Your nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="rb-choice">
            {(['male', 'female'] as const).map((frame) => (
              <button
                key={frame}
                type="button"
                aria-pressed={a.frame === frame}
                onClick={() => set({ ...a, frame, facialHair: 0 })}
              >
                {frame === 'male' ? 'Male' : 'Female'}
              </button>
            ))}
          </div>
          <button className="rb-main" disabled={!name.trim()}>
            {hero ? 'Save changes' : 'Create athlete'}
          </button>
        </div>
      </div>
      <div className="rb-box rb-stack">
        <label>
          Starting build
          <input
            type="range"
            min="0"
            max="1"
            step="any"
            value={a.build}
            onChange={(e) => set({ ...a, build: +e.target.value })}
          />
        </label>
        <div className="rb-fields">
          {options.map(([key, items, i, change]) => (
            <label key={key}>
              {key}
              <select aria-label={key} value={i < 0 ? 0 : i % items.length} onChange={(e) => change(+e.target.value)}>
                {items.map((item, j) => (
                  <option key={item} value={j}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <Swatches name="Skin tone" palette={skin} index={a.skinTone} select={(v) => set({ ...a, skinTone: v })} />
        <Swatches name="Hair colour" palette={hair} index={a.hairColor} select={(v) => set({ ...a, hairColor: v })} />
        <Swatches
          name="Kit colour"
          palette={kits}
          index={wear.color}
          select={(v) => set({ ...a, wear: { ...wear, color: v } })}
        />
        <div className="rb-choice">
          <button type="button" aria-pressed={a.mark === 2} onClick={() => set({ ...a, mark: a.mark === 2 ? 1 : 2 })}>
            Freckles
          </button>
          {a.frame === 'male' && (
            <button
              type="button"
              aria-pressed={!!a.facialHair}
              onClick={() => set({ ...a, facialHair: a.facialHair ? 0 : 1 })}
            >
              Beard
            </button>
          )}
        </div>
        {!hero && (
          <label className="rb-check">
            <input name="diary" type="checkbox" />
            Optional · Keep a private diary of dates and app actions on this device. Nothing is sent. Export or erase
            it in Settings.
          </label>
        )}
        <p>You can change your look any time. Your training history stays yours.</p>
      </div>
    </form>
  );
}
