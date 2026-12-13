import { useState, useEffect, useRef } from 'react';
import type { Target } from '../../core/types';
import { validTargets } from '../../core/workouts/muscles';
import { labels } from './Regions';
import type { GameRuntime } from '../../state/boot';
export interface Plan {
  name: string;
  keys: Target[];
  minutes: number;
  star?: boolean;
}
export const bookKey = 'repbound:athlete:splits';
export function readPlans(storage: Pick<GameRuntime['storage'], 'getItem'>): Plan[] | null {
  const saved = storage.getItem(bookKey);
  if (saved !== null) {
    try {
      const plans = JSON.parse(saved);
      if (
        Array.isArray(plans) &&
        plans.every(
          (p) =>
            typeof p.name === 'string' &&
            Number.isInteger(p.minutes) &&
            p.minutes > 0 &&
            p.minutes <= 600 &&
            (validTargets(p.keys) || (Array.isArray(p.keys) && !p.keys.length))
        )
      )
        return plans;
    } catch {}
    return null;
  }
  const keys = storage.getItem('repbound:athlete:split')?.split('|');
  return validTargets(keys) ? [{ name: 'Pinned split', keys, minutes: 45, star: true }] : [];
}
export function Library({
  plans,
  keys,
  minutes,
  write,
  close,
  use,
}: {
  plans: Plan[] | null;
  keys: Target[];
  minutes: number;
  write: (v: Plan[]) => void;
  close: () => void;
  use: (v: Plan) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, type] = useState('');
  const [edit, pick] = useState(-1);
  const [error, tell] = useState('');
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  if (!plans)
    return (
      <div role="alert">
        Saved splits unreadable. The original is unchanged.
        <button type="button" onClick={close}>
          Close
        </button>
      </div>
    );
  const change = (v: Plan[]) => {
    write(v);
    pick(-1);
    type('');
    tell('');
  };
  const save = (replace: boolean) => {
    const value = name.trim();
    if (!value || plans.some((p, i) => i !== edit && p.name.toLowerCase() === value.toLowerCase()))
      return tell('Choose a unique name.');
    const plan = plans[edit];
    if (replace && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600))
      return tell('Choose a duration first.');
    const item = { ...plan, name: value, ...(replace ? { keys, minutes } : {}) };
    change(plan ? plans.map((p, i) => (i === edit ? item : p)) : [...plans, item]);
  };
  return (
    <dialog className="sig-book" ref={ref} onCancel={close} aria-label="Saved splits">
      <div className="rb-choice">
        <h2>My splits</h2>
        <button type="button" onClick={close}>
          Done
        </button>
      </div>
      <p>
        {keys.map((k) => labels[k]).join(' · ') || 'Full body'} · {minutes || 'Choose'} min
      </p>
      <input
        aria-label="Split name"
        placeholder="Name this split"
        maxLength={26}
        value={name}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            save(edit < 0);
          }
        }}
      />
      <div className="rb-choice">
        {edit >= 0 && (
          <button type="button" onClick={() => save(false)}>
            Rename
          </button>
        )}
        <button type="button" className="rb-main" onClick={() => save(true)}>
          {edit >= 0 ? 'Replace with selection' : 'Save split'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {plans.map((p, i) => (
        <section key={i}>
          <button type="button" onClick={() => use(p)}>
            {p.name} · {p.minutes} min
          </button>
          <p>{p.keys.map((k) => labels[k]).join(' · ') || 'Full body'}</p>
          <div className="rb-choice">
            <button
              type="button"
              aria-label={'Favourite ' + p.name}
              aria-pressed={!!p.star}
              onClick={() => change(plans.map((x) => (x === p ? { ...x, star: !p.star } : x)))}
            >
              ★
            </button>
            <button
              type="button"
              onClick={() => {
                pick(i);
                type(p.name);
                ref.current?.scrollTo(0, 0);
              }}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                let n = 2;
                while (plans.some((x) => x.name === p.name + ' ' + n)) n++;
                change([...plans, { ...p, name: p.name + ' ' + n, star: false }]);
              }}
            >
              Copy
            </button>
            <button
              type="button"
              disabled={!i}
              aria-label={'Move up ' + p.name}
              onClick={() => {
                const a = plans.slice();
                a.splice(i, 1);
                a.splice(i - 1, 0, p);
                change(a);
              }}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={'Delete ' + p.name}
              onClick={() => {
                if (confirm('Delete ' + p.name + '? Logged training stays.'))
                  change(plans.filter((x) => x !== p));
              }}
            >
              ×
            </button>
          </div>
        </section>
      ))}
      <p>
        Saved on this device. To change muscles, load a split, adjust the map, then choose Edit and Replace.
      </p>
    </dialog>
  );
}
