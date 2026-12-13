import { parent } from '../../core/workouts/muscles';
import { useState } from 'react';
import type { Target as Group, HeroAppearance, Morphology } from '../../core/types';
import { Picture } from './Picture';
import type { Move } from './director';

export const labels: Record<Group, string> = {
  chest: 'Chest',
  biceps: 'Biceps',
  triceps: 'Triceps',
  quads: 'Quads',
  hamstrings: 'Hams',
  lats: 'Lats',
  upperBack: 'Upper back',
  traps: 'Traps',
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
  biceps: 'curl',
  triceps: 'extend',
  quads: 'squat',
  hamstrings: 'hinge',
  lats: 'pull',
  upperBack: 'row',
  traps: 'row',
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
  'Chest & triceps': ['chest', 'triceps'],
  'Back & biceps': ['lats', 'upperBack', 'biceps'],
  Legs: ['quads', 'hamstrings', 'calves'],
  Push: ['chest', 'shoulders', 'triceps'],
  Pull: ['lats', 'upperBack', 'biceps', 'traps'],
  'Shoulders & arms': ['shoulders', 'biceps', 'triceps'],
  'Upper body': ['chest', 'upperBack', 'biceps', 'triceps', 'shoulders'],
  'Lower body': ['quads', 'glutes', 'hamstrings', 'calves'],
  'Full body': [],
};
export function MapView({
  look,
  morph,
  focus,
  rear,
  animate = false,
  flex = false,
  tap,
}: {
  look: HeroAppearance;
  morph: Morphology;
  focus: Group[];
  rear: boolean;
  animate?: boolean;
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
        motion={animate}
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
          const arm = rear ? 'triceps' : 'biceps';
          if (!e.detail) return tap(rear ? 'upperBack' : 'chest');
          if (flex && x > 16 && y < 39) return tap(y < 27 ? 'forearms' : arm);
          if (y < 35) return tap(rear && x < 11 ? 'traps' : 'shoulders');
          if (y < 63 && x > 15) return tap(y > 48 ? 'forearms' : arm);
          if (rear && y < 49) return tap(x > 7 || y > 41 ? 'lats' : 'upperBack');
          tap(
            y < 45
              ? 'chest'
              : y < 56
                ? 'core'
                : y < 68 && rear
                  ? 'glutes'
                  : y < 82
                    ? rear
                      ? 'hamstrings'
                      : 'quads'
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
  open,
}: {
  look: HeroAppearance;
  morph: Morphology;
  focus: Group[];
  set: (keys: Group[]) => void;
  open: () => void;
}) {
  const [page, change] = useState(0);
  const [manual, flip] = useState<boolean>();
  const rear =
    manual ??
    (focus.join() === 'triceps' ||
      focus.some((k) => ['back', 'lats', 'upperBack', 'traps', 'glutes', 'hamstrings'].includes(k)));
  const options = Object.entries(presets);
  const toggle = (key: Group) => {
    const add = !focus.includes(key);
    if (add) flip(['triceps', 'traps', 'upperBack', 'lats', 'back', 'glutes', 'hamstrings'].includes(key));
    set(
      add
        ? [...focus.filter((g) => parent(g) !== key && parent(key) !== g), key]
        : focus.filter((g) => g !== key)
    );
  };
  return (
    <div className="rb-split">
      <div className="sig-model">
        <MapView look={look} morph={morph} focus={focus} rear={rear} tap={toggle} />
        <button type="button" onClick={() => flip(!rear)}>
          {rear ? 'Front' : 'Rear'}
        </button>
      </div>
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
              className="sig-split"
              key={name}
              aria-pressed={list.join() === focus.join()}
              onClick={() => {
                flip(undefined);
                set(list);
              }}
            >
              <Anatomy parts={list} />
              {name}
            </button>
          ))
        ) : (
          <div className="rb-parts">
            {(Object.keys(labels) as Group[]).slice((page - 3) * 6, (page - 2) * 6).map((g) => (
              <button type="button" key={g} aria-pressed={focus.includes(g)} onClick={() => toggle(g)}>
                <Anatomy parts={[g]} />
                {labels[g]}
              </button>
            ))}
            {page === 5 && (
              <button type="button" onClick={() => set([])}>
                Clear
              </button>
            )}
          </div>
        )}
        <div className="rb-choice">
          <button type="button" onClick={() => change(page < 3 ? (page + 1) % 3 : 3 + ((page - 2) % 3))}>
            More {(page % 3) + 1}/3 ›
          </button>
          <button type="button" onClick={open}>
            My splits
          </button>
        </div>
      </div>
    </div>
  );
}

const patches: Record<Group, string> = {
  chest: 'M6 7h8v3H6z',
  shoulders: 'M3 6h4v3H3zM13 6h4v3h-4z',
  biceps: 'M3 9h3v4H3zM14 9h3v4h-3z',
  triceps: 'M2 8h3v5H2zM15 8h3v5h-3z',
  arms: 'M2 8h4v6H2zM14 8h4v6h-4z',
  forearms: 'M2 13h3v4H2zM15 13h3v4h-3z',
  lats: 'M5 8h3v5H6zM12 8h3l-1 5h-2z',
  upperBack: 'M6 6h8v4H6z',
  back: 'M5 6h10l-2 7H7z',
  traps: 'M5 6h3V4h4v2h3v1H5z',
  core: 'M7 10h6v5H7z',
  glutes: 'M6 14h8v3H6z',
  quads: 'M6 16h3v5H6zM11 16h3v5h-3z',
  thighs: 'M6 16h8v4H6z',
  hamstrings: 'M5 17h4v4H5zM11 17h4v4h-4z',
  calves: 'M5 21h3v4H5zM12 21h3v4h-3z',
};
function Anatomy({ parts }: { parts: Group[] }) {
  const rear = parts.some((k) =>
    ['back', 'upperBack', 'traps', 'glutes', 'hamstrings', 'lats', 'triceps'].includes(k)
  );
  return (
    <svg aria-hidden="true" width="21" height="29" viewBox="0 0 20 27" shapeRendering="crispEdges">
      <path fill="#91abc5" d="M8 1h4v4l5 2 1 10h-3l-1-6v9l1 6h-3l-2-10-2 10H5l1-6v-9l-1 6H2L3 7l5-2z" />
      <path stroke="#344764" fill="none" d={rear ? 'M10 6v9M6 7l4 3 4-3' : 'M6 10h8M7 14h6'} />
      {parts.map((k) => (
        <path key={k} fill="#ff9847" stroke="#692e23" strokeWidth=".5" d={patches[k]} />
      ))}
    </svg>
  );
}
