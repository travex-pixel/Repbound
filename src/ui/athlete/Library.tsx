import { useState } from 'react';
import {
  aliases,
  equipment,
  tracking,
  additions,
  identity,
  movement,
  type Track,
} from '../../core/workouts/library';
import { EXERCISES } from '../../core/workouts/catalog';
import { exerciseShares, parent } from '../../core/workouts/muscles';
import type { Workout, Target } from '../../core/types';
import { kit, nameOf, modeOf } from './gym';
import { labels } from './Regions';

function Options<K extends string>({
  items,
  value,
  set,
}: {
  items: readonly K[];
  value: K;
  set: (v: K) => void;
}) {
  return (
    <div className="rb-filters">
      {items.map((s) => (
        <button key={s} aria-pressed={s === value} onClick={() => set(s)}>
          {s}
        </button>
      ))}
    </div>
  );
}
const clean = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
export function Library({
  rows,
  query,
  search,
  add,
  close,
  local,
  star,
}: {
  rows: Workout[];
  query: string;
  search: (s: string) => void;
  add: (id: string) => void;
  close: () => void;
  local: LibraryPrefs;
  star: (s: LibraryPrefs) => void;
}) {
  const [gear, equip] = useState('Any kit'),
    [group, region] = useState('All'),
    [mode, set] = useState('All moves');
  const [more, toggle] = useState(false),
    [make, create] = useState(false);
  const [primary, focus] = useState<Target>('biceps'),
    [second, assist] = useState<Target>();
  const [equipmentId, kitId] = useState<(typeof equipment)[number]>('Dumbbell'),
    [track, measure] = useState<Track>('Weight');
  const recent = [
    ...new Set(
      rows
        .slice()
        .reverse()
        .flatMap((w) => w.exercises?.map((s) => s.exerciseId) ?? [])
    ),
  ];
  const all = new Set([
    ...EXERCISES.map((e) => e.id),
    ...additions,
    ...local.created,
    ...recent.filter(movement),
  ]);
  const items = (mode === 'Recent' ? recent : [...all]).filter((id) => {
    const e = EXERCISES.find((e) => e.id === id);
    return (
      (mode === 'Favourites'
        ? local.stars.includes(id)
        : mode === 'Custom'
          ? local.created.includes(id) || (!additions.includes(id) && movement(id))
          : mode === 'Recent' || mode === 'All moves' || mode === modeOf(id)) &&
      (group === 'All' ||
        group.toLowerCase() === e?.region ||
        Object.entries(exerciseShares(id)).some(([g, n]) => g === group.toLowerCase() && n >= 0.15)) &&
      (gear === 'Any kit' || kit(id) === gear) &&
      clean(nameOf(id) + ' ' + (aliases[id] ?? '')).includes(clean(query))
    );
  });
  function submit() {
    const id = identity(
      query.trim(),
      equipmentId,
      track,
      primary,
      ...(second && second !== primary ? ([second] as [Target]) : [])
    );
    if (!local.created.includes(id)) star({ ...local, created: [id, ...local.created] });
    add(id);
  }
  const muscles = Object.keys(labels) as Target[];
  return (
    <>
      <input
        type="search"
        aria-label={make ? 'Exercise name' : 'Search exercises'}
        maxLength={56}
        placeholder={make ? 'Name your exercise' : 'Search exercises'}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {make ? (
        <>
          <div className="rb-gym-scroll rb-stack">
            <h3>Track</h3>
            <Options items={tracking} value={track} set={measure} />
            <h3>Equipment</h3>
            <Options items={equipment} value={equipmentId} set={kitId} />
            <h3>Main muscle</h3>
            <div className="ar-wrap">
              {muscles.map((k) => (
                <button
                  key={k}
                  aria-pressed={primary === k}
                  onClick={() => {
                    focus(k);
                    assist(undefined);
                  }}
                >
                  {labels[k]}
                </button>
              ))}
            </div>
            <h3>Also works · optional</h3>
            <div className="ar-wrap">
              {muscles
                .filter((k) => parent(k) !== parent(primary))
                .map((k) => (
                  <button
                    key={k}
                    aria-pressed={second === k}
                    onClick={() => assist(second === k ? undefined : k)}
                  >
                    {labels[k]}
                  </button>
                ))}
            </div>
          </div>
          <div className="rb-choice">
            <button onClick={() => create(false)}>Back</button>
            <button className="rb-main" disabled={!query.trim()} onClick={submit}>
              Create & add
            </button>
          </div>
        </>
      ) : (
        <>
          <Options
            items={['All moves', 'Recent', 'Favourites', 'Custom', ...tracking]}
            value={mode}
            set={set}
          />
          {more && (
            <>
              <Options
                items={[
                  'All',
                  'Upper',
                  'Lower',
                  'Core',
                  'Arms',
                  'Chest',
                  'Back',
                  'Shoulders',
                  'Glutes',
                  'Thighs',
                  'Calves',
                  'Forearms',
                  'Full',
                ]}
                value={group}
                set={region}
              />
              <Options items={['Any kit', ...equipment]} value={gear} set={equip} />
            </>
          )}
          <div className="rb-gym-scroll rb-stack" key={query + mode + gear + group}>
            {!items.length && <p>No matches. Try another filter or create this exercise.</p>}
            {items.map((id) => {
              const on = local.stars.includes(id);
              return (
                <div key={id} className="ar-list">
                  <button aria-label={nameOf(id)} onClick={() => add(id)}>
                    {nameOf(id)}
                    <small>
                      {kit(id)} · {modeOf(id)}
                    </small>
                  </button>
                  <button
                    aria-label={'Favourite ' + nameOf(id)}
                    aria-pressed={on}
                    onClick={() =>
                      star({
                        ...local,
                        stars: on ? local.stars.filter((x) => x !== id) : [id, ...local.stars],
                      })
                    }
                  >
                    {on ? '★' : '☆'}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="rb-choice">
            <button onClick={close}>Back to workout</button>
            <button aria-pressed={more} onClick={() => toggle(!more)}>
              Filters
            </button>
            <button onClick={() => create(true)}>＋ Create</button>
          </div>
        </>
      )}
    </>
  );
}
export type LibraryPrefs = { stars: string[]; created: string[] };
