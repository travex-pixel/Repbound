import { Guided } from './Guided';
import { fromHevy } from '../../core/workouts/hevy';
import { EXERCISES } from '../../core/workouts/catalog';
import { useEffect, useState } from 'react';
import type { HeroAppearance, Morphology, Workout, WorkoutTemplate } from '../../core/types';
import { Library, type LibraryPrefs } from './Library';
import { modeOf } from './gym';
import { isoWithOffset } from '../../state/clock';
import {
  blocks,
  completed,
  family,
  kit,
  nameOf,
  summary,
  valid,
  type Draft,
  type Row,
  type Block,
} from './gym';
import { Stage } from './Stage';
import type { Session } from './Log';
import { play } from '../hooks';

type Props = {
  local: LibraryPrefs;
  star: (v: LibraryPrefs) => void;
  pin: (t: WorkoutTemplate) => void;
  manage: (t: WorkoutTemplate, copy: boolean) => void;

  remove: (t: WorkoutTemplate) => void;
  draft?: Draft;
  rows: Workout[];
  routines: WorkoutTemplate[];
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  now: () => string;
  start: (source?: Workout | WorkoutTemplate) => void;
  update: (draft?: Draft) => void;
  save: (session: Session, draft: Draft) => void;
};
const timer = (sec: number) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
export function Gym(props: Props) {
  const { rows, routines, start, draft } = props;
  if (draft) return <Active {...props} draft={draft} />;
  const latest = rows.findLast((w) => (w.source.kind === 'manual' || fromHevy(w)) && w.exercises?.length);
  return (
    <div className="rb-stack">
      <button className="rb-main" onClick={() => start()}>
        ＋ Start empty workout
      </button>
      {latest && (
        <button onClick={() => start(latest)}>
          Repeat {latest.title || 'last lift'} · {summary(latest.exercises!)}
        </button>
      )}
      <h2>My routines</h2>
      {routines
        .filter((t) => Array.isArray(t.exercises) && t.exercises.length)
        .map((t, i) => (
          <div className="ar-wrap ar-routine" key={i}>
            <button onClick={() => start(t)}>
              {t.name} ›{typeof t.description === 'string' && <small>{t.description}</small>}
            </button>
            <button aria-label={'Pin ' + t.name} onClick={() => props.pin(t)}>
              Pin
            </button>
            <button aria-label={'Edit ' + t.name} onClick={() => props.manage(t, false)}>
              Edit
            </button>
            <button aria-label={'Copy ' + t.name} onClick={() => props.manage(t, true)}>
              Copy
            </button>
            <button
              style={{ flex: '0 0 44px' }}
              aria-label={'Remove routine ' + t.name}
              onClick={() => props.remove(t)}
            >
              ×
            </button>
          </div>
        ))}
      <p>Check each set as you go. Only checked sets count. Save any finished session as a routine.</p>
      <p>Drafts stay on this device. Backups include finished workouts and routines.</p>
    </div>
  );
}
function Active({
  local,
  star,
  draft: d,
  rows,
  update,
  save,
  look,
  morph,
  motion,
  now,
}: Props & { draft: Draft }) {
  const [clock, tick] = useState(Date.now);
  const [error, warn] = useState('');
  const [mode, view] = useState<'work' | 'library' | 'review'>('work');
  const [replace, substitute] = useState<number>();
  const [query, search] = useState('');
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const id = setInterval(refresh, 500);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const elapsed = Math.max(0, Math.floor((clock - d.start) / 1000)),
    left = Math.max(0, Math.ceil((d.until - clock) / 1000));
  const done = completed(d.blocks),
    remaining = d.blocks.reduce((n, b) => n + b.rows.length, 0) - done.length;
  const minutes = d.minutes || String(Math.max(1, Math.ceil(elapsed / 60)));
  const original = d.edit ? rows.find((w) => w.id === d.edit?.id) : undefined;
  const change = (patch: Partial<Draft>) => {
    warn('');
    update({ ...d, ...patch });
  };
  const patch = (i: number, block: Block) =>
    change({ blocks: d.blocks.map((b, j) => (i === j ? block : b)) });
  const previous = (id: string) =>
    rows
      .findLast(
        (w) =>
          w.id !== original?.id &&
          w.performedAt.slice(0, 10) <= d.date &&
          w.exercises?.some((s) => s.exerciseId === id)
      )
      ?.exercises?.filter((s) => s.exerciseId === id) ?? [];
  function add(id: string) {
    const past = blocks(previous(id))[0]?.rows ?? [{ kg: '', reps: '', done: false }];
    const replacement = { id, rows: past };
    if (replace !== undefined) {
      change({ blocks: d.blocks.map((b, n) => (n === replace ? replacement : b)), skipped: [] });
      substitute(undefined);
      view('work');
      return;
    }
    change({ blocks: [...d.blocks, replacement] });
    view('work');
    requestAnimationFrame(() =>
      document.querySelector('.rb-lift:last-child')?.scrollIntoView({ block: 'start' })
    );
  }
  function setRow(i: number, j: number, row: Row, at = clock) {
    if (row.done && !valid(row, d.blocks[i].id))
      return warn(
        ['Seconds', 'Metres'].includes(modeOf(d.blocks[i].id))
          ? 'Enter a whole number from 1 to 100,000.'
          : 'Enter 1–100 reps and optionally 0–500 kg.'
      );
    const next = d.blocks.map((b, k) =>
      k === i ? { ...b, rows: b.rows.map((r, n) => (n === j ? row : r)) } : b
    );
    if (!row.done) return change({ blocks: next });
    change({ blocks: next, until: d.rest && !d.edit ? at + d.rest * 1000 : 0 });
    tick(at);
    play('log_stamp');
  }
  function finish() {
    if (!done.length) return warn('Check at least one completed set.');
    if (d.edit && (!original || original.loggedAt !== d.edit.loggedAt))
      return warn('This session changed. Discard this draft and reopen the current session.');
    if (!Number.isFinite(+minutes) || +minutes < 1 || +minutes > 600) return warn('Use 1–600 minutes.');
    const stamp = now();
    if (!d.date || d.date > stamp.slice(0, 10)) return warn('Select today or an earlier day.');
    if (+minutes >= 180 && !confirm('Save ' + minutes + ' minutes of gym training?')) return;
    if (remaining && !confirm('Leave out ' + remaining + ' unchecked sets?')) return;
    save(
      {
        title: d.title.trim() || 'Gym workout',
        category:
          original?.category ??
          (d.blocks.filter((b) => b.rows.some((r) => r.done)).every((b) => kit(b.id) === 'Bodyweight')
            ? 'bodyweight'
            : 'strength'),
        region: original?.region,
        rpe: original?.rpe,
        performedAt:
          original?.performedAt.slice(0, 10) === d.date
            ? original.performedAt
            : d.date === stamp.slice(0, 10)
              ? stamp
              : isoWithOffset(new Date(d.date + 'T12:00:00')),
        durationMin: +minutes,
        exercises: done,
        notes: d.notes.trim() || undefined,
      },
      d
    );
  }
  if (mode === 'work' && d.guided && d.blocks.length && !d.edit)
    return (
      <Guided
        {...{ d, look, morph, motion, clock, left, previous, change, rows }}
        review={() => view('review')}
        swap={(i) => {
          substitute(i);
          search('');
          view('library');
        }}
      />
    );
  const preview =
    mode === 'library'
      ? EXERCISES.find((e) => e.name.toLowerCase() === query.trim().toLowerCase())?.id
      : mode === 'work' && !d.edit && !left
        ? d.blocks.find((b) => b.rows.some((r) => !r.done))?.id
        : undefined;
  const move = preview ? family(preview) : left ? (left > d.rest - 5 ? 'drink' : 'sit') : 'idle';
  return (
    <div className="rb-stack rb-gym">
      <div className="rb-gym-head">
        <Stage kind="preview" move={move} look={look} morph={morph} motion={motion} />
        <div>
          <small>
            {mode === 'library'
              ? preview && move !== 'proud'
                ? 'MOVEMENT PREVIEW'
                : 'LIBRARY'
              : d.edit
                ? 'CORRECTING'
                : 'SESSION · ' + timer(elapsed)}
          </small>
          <div>{mode === 'library' ? (preview ? nameOf(preview) : 'Find a movement') : summary(done)}</div>
        </div>
        {!!d.blocks.length && !d.edit && mode === 'work' && (
          <button onClick={() => change({ guided: true })}>Train with me</button>
        )}
        {!!left && mode === 'work' && (
          <button onClick={() => change({ until: 0 })}>Rest {timer(left)} ×</button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {mode === 'library' ? (
        <Library
          {...{ local, star, rows, query, search, add }}
          close={() => {
            substitute(undefined);
            view('work');
          }}
        />
      ) : mode === 'review' ? (
        <>
          <div className="rb-stack rb-gym-scroll">
            <label>
              Session name
              <input
                maxLength={80}
                placeholder="Gym workout"
                value={d.title}
                onChange={(e) => change({ title: e.target.value })}
              />
            </label>
            <div className="rb-choice">
              <label>
                Minutes
                <input
                  inputMode="decimal"
                  value={d.minutes}
                  placeholder={minutes}
                  onChange={(e) => change({ minutes: e.target.value.trim().replace(',', '.') })}
                />
              </label>
              <label>
                Training date
                <input
                  type="date"
                  max={now().slice(0, 10)}
                  value={d.date}
                  onChange={(e) => change({ date: e.target.value })}
                />
              </label>
            </div>
            <label>
              Session notes
              <textarea
                rows={2}
                maxLength={2000}
                value={d.notes}
                onChange={(e) => change({ notes: e.target.value })}
              />
            </label>
            {d.blocks.map((b, i) => (
              <p key={i}>
                {nameOf(b.id)} · {summary(completed([b]))}
              </p>
            ))}
            {!!remaining && <p>{remaining} unchecked sets excluded</p>}
          </div>
          <div className="rb-choice">
            <button onClick={() => view('work')}>Edit sets</button>
            <button className="rb-main" data-sfx="none" onClick={finish}>
              {d.edit ? 'Save correction' : 'Save workout'}
            </button>
          </div>
        </>
      ) : (
        <>
          {!d.edit && (
            <div className="rb-choice">
              <span>Rest</span>
              {[0, 60, 90, 120].map((n) => (
                <button key={n} aria-pressed={d.rest === n} onClick={() => change({ rest: n, until: 0 })}>
                  {n ? n + 's' : 'Off'}
                </button>
              ))}
            </div>
          )}
          <div className="rb-gym-scroll rb-stack">
            <input
              aria-label="Workout name"
              maxLength={80}
              placeholder="Name workout · e.g. Push Day"
              value={d.title}
              onChange={(e) => change({ title: e.target.value })}
            />
            {!d.blocks.length && (
              <p>
                Add your first exercise. Tap ✓ when you finish each set. Previous numbers are suggestions.
              </p>
            )}
            {d.blocks.map((block, i) => {
              const prior = blocks(previous(block.id))[0],
                past = prior?.rows;
              const track = modeOf(block.id),
                weight = ['Weight', 'Assisted'].includes(track),
                unit = ['Seconds', 'Metres'].includes(track) ? track : 'Reps';
              return (
                <section className="rb-lift" key={i}>
                  <div className="rb-choice">
                    <h3>{nameOf(block.id)}</h3>
                    {[-1, 1].map((step) => (
                      <button
                        key={step}
                        aria-label={'Move ' + (step < 0 ? 'up' : 'down')}
                        disabled={!d.blocks[i + step]}
                        onClick={() => {
                          const list = [...d.blocks];
                          list.splice(i, 1);
                          list.splice(i + step, 0, block);
                          change({ blocks: list });
                        }}
                      >
                        {step < 0 ? '↑' : '↓'}
                      </button>
                    ))}
                    <button
                      aria-label="Remove exercise"
                      onClick={() => {
                        if (confirm('Remove ' + nameOf(block.id) + ' and its sets?'))
                          change({ blocks: d.blocks.filter((_, n) => n !== i) });
                      }}
                    >
                      ×
                    </button>
                  </div>
                  <details className="ar-note">
                    <summary>
                      {block.note
                        ? 'Note · ' + block.note.slice(0, 28)
                        : prior?.note
                          ? 'Previous · ' + prior.note.slice(0, 28)
                          : '＋ Exercise note'}
                    </summary>
                    {prior?.note && <p>Last time · {prior.note}</p>}
                    <input
                      aria-label={nameOf(block.id) + ' note'}
                      maxLength={400}
                      placeholder="Private note"
                      value={block.note ?? ''}
                      onChange={(e) => patch(i, { ...block, note: e.target.value })}
                    />
                  </details>
                  <div className="rb-set">
                    <span>Previous</span>
                    <span>{weight ? (track === 'Assisted' ? 'Help kg' : 'kg') : ''}</span>
                    <span>{unit}</span>
                    <span>Done</span>
                  </div>
                  {block.rows.map((r, j) => {
                    const last = past?.[j];
                    return (
                      <div key={j} className="rb-set" data-checked={r.done}>
                        <span>{last ? (weight ? (last.kg || 'BW') + ' × ' : '') + last.reps : '—'}</span>
                        {(['kg', 'reps'] as const).map((key) =>
                          key === 'kg' && !weight ? (
                            <span key={key} />
                          ) : (
                            <input
                              key={key}
                              aria-label={
                                nameOf(block.id) +
                                ' ' +
                                (key === 'reps' ? unit.toLowerCase() : key) +
                                ' ' +
                                (j + 1)
                              }
                              inputMode={key === 'kg' ? 'decimal' : 'numeric'}
                              value={r[key]}
                              placeholder={key === 'kg' ? '—' : '0'}
                              onFocus={(e) => {
                                e.target.select();
                                const field = e.target;
                                requestAnimationFrame(() => field.scrollIntoView({ block: 'nearest' }));
                              }}
                              onChange={(e) =>
                                setRow(i, j, {
                                  ...r,
                                  done: false,
                                  [key]: e.target.value.trim().replace(',', '.').replace(/^\./, '0.'),
                                })
                              }
                            />
                          )
                        )}
                        <button
                          aria-label={'Complete ' + nameOf(block.id) + ' set ' + (j + 1)}
                          data-sfx="none"
                          aria-pressed={r.done}
                          onClick={() => setRow(i, j, { ...r, done: !r.done }, Date.now())}
                        >
                          ✓
                        </button>
                        <button
                          aria-label={'Remove set ' + (j + 1)}
                          disabled={block.rows.length === 1}
                          onClick={() => {
                            if (!r.done || confirm('Remove this completed set?'))
                              patch(i, { ...block, rows: block.rows.filter((_, n) => n !== j) });
                          }}
                        >
                          −
                        </button>
                      </div>
                    );
                  })}
                  <button
                    onClick={() =>
                      patch(i, { ...block, rows: [...block.rows, { ...block.rows.at(-1)!, done: false }] })
                    }
                  >
                    ＋ Add set
                  </button>
                </section>
              );
            })}
          </div>
          <div className="rb-choice">
            <button
              onClick={() => {
                search('');

                view('library');
              }}
            >
              ＋ Exercise
            </button>
            <button
              className="rb-main"
              onClick={() => {
                if (done.length) {
                  warn('');
                  view('review');
                } else {
                  warn('Tap ✓ beside each finished set first.');
                  document.querySelector<HTMLInputElement>('.rb-set input:last-of-type')?.focus();
                }
              }}
            >
              Finish workout
            </button>
            <button
              aria-label="Discard draft"
              onClick={() => {
                if (confirm('Discard this unfinished workout?')) update();
              }}
            >
              ×
            </button>
          </div>
        </>
      )}
    </div>
  );
}
