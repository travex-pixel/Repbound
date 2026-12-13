import { useState } from 'react';
import type { MuscleGroup as Group, HeroAppearance, Morphology } from '../../core/types';
import { Picture } from './Picture';
import type { Move } from './director';

export const labels: Record<Group, string> = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  arms: 'Arms',
  forearms: 'Forearms',
  core: 'Core',
  glutes: 'Glutes',
  thighs: 'Legs',
  calves: 'Calves',
};
export const actions: Record<Group, Move> = {
  chest: 'bench',
  back: 'row',
  shoulders: 'press',
  arms: 'curl',
  forearms: 'curl',
  core: 'brace',
  glutes: 'hinge',
  thighs: 'squat',
  calves: 'lunge',
};
const presets: Record<string, Group[]> = {
  'Chest & triceps': ['chest', 'arms'],
  'Back & biceps': ['back', 'arms'],
  Legs: ['thighs', 'calves'],
  Push: ['chest', 'shoulders', 'arms'],
  Pull: ['back', 'arms', 'forearms'],
  'Shoulders & arms': ['shoulders', 'arms'],
  'Upper body': ['chest', 'back', 'arms', 'forearms', 'shoulders'],
  'Lower body': ['thighs', 'glutes', 'calves'],
  'Full body': [],
};
export function MapView({
  look,
  morph,
  focus,
  rear,
  flex = false,
  tap,
}: {
  look: HeroAppearance;
  morph: Morphology;
  focus: Group[];
  rear: boolean;
  flex?: boolean;
  tap: (g: Group) => void;
}) {
  return (
    <div className="rb-map">
      <Picture
        label={rear ? 'Rear view' : 'Front view'}
        studio
        look={look}
        morph={morph}
        motion={false}
        action={flex ? 'proud' : 'idle'}
        rear={rear}
        targets={focus}
      />
      <button
        type="button"
        aria-label="Explore body regions"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const scale = Math.min(rect.width / 80, rect.height / 112);
          const margin = rect.height - 112 * scale;
          const x = Math.abs(e.clientX - rect.left - rect.width / 2) / scale,
            y = (e.clientY - rect.top - margin * (e.currentTarget.closest('.rb-split') ? 0.5 : 1)) / scale;
          if (!e.detail) {
            tap(rear ? 'back' : 'chest');
            return;
          }
          if (flex && x > 16 && y < 38) {
            tap(y < 28 ? 'forearms' : 'arms');
            return;
          }
          tap(
            y < 35
              ? 'shoulders'
              : y < 63 && x > 14
                ? y > 48
                  ? 'forearms'
                  : 'arms'
                : y < 45
                  ? rear
                    ? 'back'
                    : 'chest'
                  : y < 56
                    ? 'core'
                    : y < 68 && rear
                      ? 'glutes'
                      : y < 82
                        ? 'thighs'
                        : 'calves'
          );
        }}
      />
    </div>
  );
}
export function Split({
  look,
  morph,
  focus,
  set,
  custom,
  save,
}: {
  look: HeroAppearance;
  morph: Morphology;
  focus: Group[];
  set: (g: Group[]) => void;
  custom: Group[];
  save: () => void;
}) {
  const [page, change] = useState(0);
  const last = focus.at(-1);
  const toggle = (key: Group) => set(focus.includes(key) ? focus.filter((g) => g !== key) : [...focus, key]);
  const options = Object.entries(presets);
  return (
    <div className="rb-split">
      <MapView
        look={look}
        morph={morph}
        focus={focus}
        rear={last === 'back' || last === 'glutes' || (focus.includes('back') && !focus.includes('chest'))}
        tap={toggle}
      />
      <div className="rb-splitlist">
        <div className="rb-choice">
          {['Splits', 'Muscles'].map((name, i) => (
            <button
              type="button"
              key={name}
              onClick={() => change(i ? 3 : 0)}
              aria-pressed={i === Number(page >= 3)}
            >
              {name}
            </button>
          ))}
        </div>
        {page < 3 ? (
          options.slice(page * 3, page * 3 + 3).map(([name, list]) => (
            <button
              type="button"
              key={name}
              aria-pressed={list.join() === focus.join()}
              onClick={() => set(list)}
            >
              {name}
            </button>
          ))
        ) : (
          <div className="rb-parts">
            {(Object.keys(labels) as Group[]).slice((page - 3) * 6, (page - 2) * 6).map((g) => (
              <button type="button" key={g} aria-pressed={focus.includes(g)} onClick={() => toggle(g)}>
                {labels[g]}
              </button>
            ))}
            {page === 4 && (
              <>
                <button type="button" disabled={!focus.length} onClick={save}>
                  Pin split
                </button>
                <button type="button" disabled={!custom.length} onClick={() => set(custom)}>
                  My split
                </button>
                <button type="button" onClick={() => set([])}>
                  Clear
                </button>
              </>
            )}
          </div>
        )}
        <button type="button" onClick={() => change(page < 3 ? (page + 1) % 3 : page === 3 ? 4 : 3)}>
          {page < 3 ? 'More splits · ' + (page + 1) + '/3' : 'More muscles · ' + (page - 2) + '/2'} ›
        </button>
      </div>
    </div>
  );
}
