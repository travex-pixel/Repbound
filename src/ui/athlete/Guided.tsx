import { useRef, useState } from 'react';
import type { HeroAppearance, Morphology, Workout, ExerciseSet } from '../../core/types';
import { Records } from './Trends';
import { Stage } from './Stage';
import { family, modeOf, nameOf, valid, blocks, summary, completed, type Draft, type Row } from './gym';
import { play } from '../hooks';

type Props = {
  d: Draft;
  rows: Workout[];
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  clock: number;
  left: number;
  previous: (id: string) => ExerciseSet[];
  change: (patch: Partial<Draft>) => void;
  review: () => void;
  swap: (i: number) => void;
};
const time = (n: number) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
export function Guided({ d, rows, look, morph, motion, clock, left, previous, change, review, swap }: Props) {
  const chart = useRef<HTMLDialogElement>(null);
  const [browsing, browse] = useState(false);
  const tools = useRef<HTMLDialogElement>(null);
  const [paused, pause] = useState(false);
  const [replay, again] = useState(0);
  const [until, follow] = useState(0);
  const [undo, remember] = useState<Partial<Draft>>();
  const [finish, rack] = useState({ id: '', at: 0 });
  const sets = d.blocks.flatMap((b, i) => b.rows.map((r, j) => ({ i, j, r, key: i + '-' + j })));
  const next = sets.find((x) => !x.r.done && !d.skipped?.includes(x.key));
  const { i, j, r, key } = next ?? sets.at(-1)!;
  const b = d.blocks[i],
    type = modeOf(b.id),
    loaded = type === 'Weight' || type === 'Assisted';
  const unit = type === 'Seconds' ? 's' : type === 'Metres' ? 'm' : 'reps';
  const prior = blocks(previous(b.id));
  const old =
    prior.length === 1 && d.blocks.filter((other) => other.id === b.id).length === 1
      ? prior[0].rows[j]
      : undefined;
  const value = (row: Row) =>
    loaded && row.kg
      ? row.kg + (type === 'Assisted' ? ' kg help' : ' kg') + ' × ' + row.reps
      : row.reps + ' ' + unit;
  const available = sets.filter((x) => x.i === i && !x.r.done && !d.skipped?.includes(x.key));
  const same = available.every((x) => x.r.kg === r.kg && x.r.reps === r.reps);
  const done = completed(d.blocks);
  const finishing = motion && !!finish.at && clock - finish.at < 1150;
  const move = finishing ? family(finish.id) : !next ? 'drink' : left ? 'sit' : family(b.id);
  const supported = move !== 'proud';
  function edit(row: Row) {
    follow(0);
    change({
      blocks: d.blocks.map((block, k) =>
        k !== i ? block : { ...block, rows: block.rows.map((x, n) => (n === j ? row : x)) }
      ),
    });
  }
  function snapshot() {
    remember({ blocks: d.blocks, skipped: d.skipped, until: d.until });
    pause(false);
    follow(0);
    tools.current?.close();
  }
  function confirmSet(at: number, all = false) {
    if (!next || !valid(r, b.id)) return;
    snapshot();
    const keys = all ? available.map((x) => x.j) : [j];
    const more = sets.some(
      (x) => !x.r.done && !d.skipped?.includes(x.key) && (x.i !== i || !keys.includes(x.j))
    );
    change({
      blocks: d.blocks.map((block, k) =>
        k !== i
          ? block
          : { ...block, rows: block.rows.map((x, n) => (keys.includes(n) ? { ...x, done: true } : x)) }
      ),
      until: more && d.rest ? at + 1000 * d.rest : 0,
    });
    rack({ id: b.id, at });
    play('log_stamp');
  }
  const following = Math.max(0, Math.ceil((until - clock) / 1000));
  return (
    <div className="guide">
      <div className="guide-line">
        <button onClick={() => change({ guided: false, skipped: [] })}>All sets</button>
        <strong>{next ? 'Set ' + (j + 1) + ' of ' + b.rows.length : done.length + ' logged'}</strong>
        <button onClick={() => tools.current?.showModal()}>Options</button>
      </div>
      <h2>{next ? nameOf(b.id) : done.length ? 'Sets complete' : 'No sets logged'}</h2>
      <div className="guide-frame" data-low={['bench', 'incline', 'brace', 'pushup'].includes(move)}>
        <Stage
          key={move + replay}
          kind="preview"
          move={supported ? move : 'idle'}
          look={look}
          morph={morph}
          motion={motion && !paused && !browsing}
          rack={finishing}
        />
        {next && !left && !finishing && (
          <>
            {!supported ? (
              <small>Ready when you are</small>
            ) : (
              motion && (
                <button
                  onClick={() => {
                    pause(!paused);
                    again(replay + 1);
                  }}
                >
                  {paused ? 'Replay demo' : 'Skip demo'}
                </button>
              )
            )}
          </>
        )}
      </div>
      {left > 0 ? (
        <div className="guide-line guide-rest">
          <strong>Rest {time(left)}</strong>
          <button onClick={() => change({ until: d.until + 15000 })}>+15 s</button>
          <button onClick={() => change({ until: 0 })}>Skip</button>
          <button onClick={() => change({ rest: 0, until: 0 })}>Off</button>
        </div>
      ) : (
        <div className="guide-line">
          {next && prior.length ? (
            <button className="trace-last" onClick={() => { browse(true); chart.current?.showModal(); }}>
              {old ? 'Last time · ' + value(old) : 'Exercise history'} ›
            </button>
          ) : (
            <span>{!next ? summary(done) : d.title || 'First set together'}</span>
          )}
          {next &&
            (type === 'Seconds' ? (
              <button
                disabled={!valid(r, b.id)}
                onClick={() => follow(following ? 0 : Date.now() + Number(r.reps) * 1000)}
              >
                {following ? time(following) + ' · Stop' : 'Start timer'}
              </button>
            ) : (
              <button onClick={() => change({ rest: d.rest ? 0 : 60 })}>
                Rest · {d.rest ? d.rest + 's' : 'Off'}
              </button>
            ))}
        </div>
      )}
      {next && (
        <div className="guide-fields">
          {(['kg', 'reps'] as const).map((field) => {
            const kg = field === 'kg';
            if (kg && !loaded) return null;
            const label = kg ? (type === 'Assisted' ? 'Help kg' : 'kg') : unit;
            const step = kg ? 2.5 : 1;
            const adjust = (delta: number) => {
              const number = Number(r[field]);
              const max = kg ? 500 : unit === 'reps' ? 100 : 100000;
              const amount = Number.isFinite(number) ? number : 0;
              edit({
                ...r,
                [field]: String(Math.max(kg ? 0 : 1, Math.min(max, +(amount + delta).toFixed(3)))),
              });
            };
            return (
              <div key={field}>
                <button aria-label={'Decrease ' + label} onClick={() => adjust(-step)}>
                  −
                </button>
                <label>
                  {label}
                  <input
                    inputMode={kg ? 'decimal' : 'numeric'}
                    value={r[field]}
                    placeholder={kg ? 'BW' : '—'}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) =>
                      edit({ ...r, [field]: e.target.value.trim().replace(',', '.').replace(/^\./, '0.') })
                    }
                  />
                </label>
                <button aria-label={'Increase ' + label} onClick={() => adjust(step)}>
                  +
                </button>
              </div>
            );
          })}
        </div>
      )}
      <div className="guide-line guide-aux">
        <button
          disabled={!undo}
          onClick={() => {
            if (undo) change(undo);
            remember(undefined);
            rack({ id: '', at: 0 });
            follow(0);
          }}
        >
          Undo
        </button>
        {next ? (
          <button
            onClick={() => {
              snapshot();
              change({ skipped: [...(d.skipped ?? []), key], until: 0 });
            }}
          >
            Skip set
          </button>
        ) : (
          <button onClick={() => change({ guided: false, skipped: [] })}>Edit sets</button>
        )}
        <button
          onClick={() => {
            snapshot();
            change({
              blocks: d.blocks.map((block, k) =>
                k !== i ? block : { ...block, rows: [...block.rows, { ...r, done: false }] }
              ),
            });
          }}
        >
          ＋ Add set
        </button>
      </div>
      {next ? (
        <button className="rb-main" disabled={!valid(r, b.id)} onClick={() => confirmSet(Date.now())}>
          {valid(r, b.id) ? 'Log ' + value(r) : 'Check ' + (loaded ? 'weight and ' : '') + unit}
        </button>
      ) : (
        <button className="rb-main" disabled={!done.length} onClick={review}>
          Finish workout
        </button>
      )}
      <dialog className="growth-sheet trace-popup" ref={chart} aria-label="Exercise history" onClose={() => browse(false)}>
        {browsing && (
          <Records
            rows={rows.filter((w) => w.id !== d.edit?.id && w.performedAt.slice(0, 10) <= d.date)}
            exercise={b.id}
            today={d.date}
            load={Number(old?.kg)}
          />
        )}
        <button className="rb-main" onClick={() => chart.current?.close()}>Back to set</button>
      </dialog>
      <dialog className="growth-sheet" ref={tools} aria-label="Set options">
        <h2>{nameOf(b.id)}</h2>
        {next && same && available.length > 1 && valid(r, b.id) && (
          <button onClick={() => confirmSet(Date.now(), true)}>
            Confirm sets {available.map((x) => x.j + 1).join(', ')} · {value(r)} each
          </button>
        )}
        {next && (
          <button
            disabled={b.rows.some((x) => x.done)}
            onClick={() => {
              tools.current?.close();
              swap(i);
            }}
          >
            Replace exercise
          </button>
        )}
        <p>Rest after each set</p>
        <div className="rb-choice">
          {[0, 60, 90, 120].map((n) => (
            <button
              key={n}
              aria-pressed={n === d.rest}
              onClick={() => change({ rest: n, until: n ? d.until : 0 })}
            >
              {n ? n + 's' : 'Off'}
            </button>
          ))}
        </div>
        <button disabled={!done.length} onClick={review}>
          Review completed sets
        </button>
        <button onClick={() => tools.current?.close()}>Close</button>
      </dialog>
    </div>
  );
}
