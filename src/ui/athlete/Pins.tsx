import { useState } from 'react';
import { Sheet } from './Room';
import { choices, sportOf, type Sport } from './model';
import { Badge } from './Activities';
import type { Workout, WorkoutTemplate } from '../../core/types';
import type { Plan } from './Splits';
import { nameOf } from './gym';
import type { LibraryPrefs } from './Library';
export type Pin = { id: string; label: string };
export type Prefs = LibraryPrefs & { links: Pin[] };
export function readPrefs(s: string | null): Prefs {
  try {
    const a = JSON.parse(s || '{}');
    if (
      ['created', 'stars', 'links'].every((k) => Array.isArray(a[k])) &&
      [...a.created, ...a.stars].every((x) => typeof x === 'string') &&
      a.links.every((k: Pin) => typeof k?.id === 'string' && typeof k?.label === 'string')
    )
      return a;
  } catch {}
  return { created: [], stars: [], links: [] };
}
type Props = {
  primary?: WorkoutTemplate;
  plans: Plan[];
  templates: WorkoutTemplate[];
  rows: Workout[];
  pins: Pin[];
  save: (p: Pin[]) => void;
  start: (w: WorkoutTemplate) => void;
  quick: (s: Sport, p?: Plan, w?: Workout) => void;
};
export function Pins({ primary, plans, templates, rows, pins, save, start, quick }: Props) {
  const [open, edit] = useState(false),
    [next, update] = useState(pins);
  const chip = (id: string, label: string, sport: Sport, action: () => void) => ({
    id,
    label,
    sport,
    action,
  });
  const all = [
    ...templates
      .filter((t) => t.exercises?.length)
      .map((t) => chip('gym:' + t.id, t.name, 'Strength', () => start(t))),
    ...plans.map((t) => chip('plan:' + t.name, t.name, 'Strength', () => quick('Strength', t))),
    ...rows
      .filter((w) => w.source.kind === 'manual' && !w.exercises?.length)
      .slice(-6)
      .reverse()
      .map((w) =>
        chip('last:' + w.id, sportOf(w) + ' · ' + w.durationMin + 'm', sportOf(w), () =>
          quick(sportOf(w), undefined, w)
        )
      ),
    ...choices.map((s) => chip('sport:' + s, s, s, () => quick(s))),
  ];
  const name = (id: string) => (id.startsWith('gym:') ? 'Start' : 'Log');
  const find = (id: string) => all.find((x) => x.id === id);
  for (const pin of pins) {
    if (!find(pin.id) && pin.id.startsWith('last:')) {
      const w = rows.find((x) => 'last:' + x.id === pin.id && !x.exercises?.length);
      if (w) all.push(chip(pin.id, pin.label, sportOf(w), () => quick(sportOf(w), undefined, w)));
    }
  }
  const usable = pins.filter((p) => find(p.id));
  return (
    <>
      {primary?.exercises?.length && usable.length === 1 ? (
        <span className="plan-caption">
          {nameOf(primary.exercises[0].exerciseId)}
          {primary.exercises.some((x) => x.exerciseId !== primary.exercises![0].exerciseId)
            ? ' & more'
            : ''}{' '}
          · {primary.exercises.reduce((n, x) => n + x.sets, 0)} sets
        </span>
      ) : null}
      {usable
        .filter((p) => !primary || p.id !== 'gym:' + primary.id)
        .map((p) => (
          <button className="ar-chip" key={p.id} onClick={find(p.id)!.action}>
            <Badge sport={find(p.id)!.sport} />
            <span>
              <small>{name(p.id)}</small>
              {p.label}
            </span>
          </button>
        ))}
      <button
        className="ar-pin"
        aria-label="Edit shortcuts"
        onClick={() => {
          edit(true);
          update(usable);
        }}
      >
        {usable.length ? 'Edit' : '＋ Pin'}
      </button>
      {open && (
        <Sheet name="Home shortcuts" close={() => edit(false)}>
          <p>Choose up to two on this device. Start opens a live session. Log reviews a finished activity.</p>
          {next.map(({ id, label }, i) => (
            <div key={id} className="ar-list">
              <input
                value={label}
                aria-label={'Shortcut ' + (i + 1)}
                maxLength={24}
                onChange={(e) => update(next.map((p, j) => (i === j ? { id, label: e.target.value } : p)))}
              />
              {next.length > 1 && (
                <button aria-label={'Move ' + label} onClick={() => update([...next].reverse())}>
                  {i ? '↑' : '↓'}
                </button>
              )}
              <button aria-label={'Unpin ' + label} onClick={() => update(next.filter((p) => p.id !== id))}>
                ×
              </button>
            </div>
          ))}
          {next.length < 2 && (
            <div className="ar-grid">
              {all
                .filter((a) => !next.some((k) => k.id === a.id))
                .map(({ id, label, sport }) => (
                  <button key={id} onClick={() => update([...next, { id, label: label.slice(0, 24) }])}>
                    <Badge sport={sport} />
                    <span>
                      <small>{name(id)}</small>
                      {label}
                    </span>
                  </button>
                ))}
            </div>
          )}
          <div className="rb-choice">
            <button onClick={() => update([])}>Reset</button>
            <button
              disabled={next.some((k) => !k.label.trim())}
              className="rb-main"
              onClick={() => {
                save(next);
                edit(false);
              }}
            >
              Save shortcuts
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}
export function EditRoutine({
  source,
  copy,
  save,
  close,
}: {
  source: WorkoutTemplate;
  copy: boolean;
  save: (t: WorkoutTemplate) => void;
  close: () => void;
}) {
  const [name, title] = useState((source.name + (copy ? ' copy' : '')).slice(0, 80));
  const [desc, note] = useState(typeof source.description === 'string' ? source.description : '');
  const [list, set] = useState([...new Set(source.exercises!.map((x) => x.exerciseId))]);
  return (
    <Sheet name={copy ? 'Copy routine' : 'Edit routine'} close={close}>
      <label>
        Routine name
        <input value={name} maxLength={80} onChange={(e) => title(e.target.value)} />
      </label>
      <label>
        Plan
        <input value={desc} maxLength={300} onChange={(e) => note(e.target.value)} />
      </label>
      {list.map((id, i) => (
        <div className="ar-list" key={id}>
          <span>{nameOf(id)}</span>
          <button
            disabled={!i}
            onClick={() => {
              const all = list.slice();
              all.splice(i, 1);
              all.splice(i - 1, 0, id);
              set(all);
            }}
          >
            ↑
          </button>
          <button disabled={list.length === 1} onClick={() => set(list.filter((x) => x !== id))}>
            Remove
          </button>
        </div>
      ))}
      <button
        className="rb-main"
        disabled={!name.trim()}
        onClick={() =>
          save({
            ...source,
            name: name.trim(),
            description: desc,
            exercises: list.flatMap((k) => source.exercises!.filter((x) => x.exerciseId === k)),
          })
        }
      >
        Save routine
      </button>
    </Sheet>
  );
}
