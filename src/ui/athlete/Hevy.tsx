import { useRef, useState } from 'react';
import type { Workout } from '../../core/types';
import {
  customMatches,
  csv,
  dateOf,
  localId,
  match,
  materialize,
  maxFile,
  options,
  pasted,
  priorImport,
  publicId,
  type Entry,
} from '../../core/workouts/hevy';
import { isoWithOffset } from '../../state/clock';
import { Sheet } from './Room';
import { Badge } from './Activities';
import type { Session } from './Log';

export function Hevy({
  rows,
  busy,
  error,
  resume,
  save,
  start,
  close,
  now,
}: {
  rows: Workout[];
  busy: boolean;
  error: string;
  resume: boolean;
  save: (s: Session, id: string) => void;
  start: (s: Session) => void;
  close: () => void;
  now: () => string;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, write] = useState(''),
    [notice, warn] = useState(''),
    [loading, load] = useState(false);
  const [list, show] = useState<Entry[]>([]),
    [entry, pick] = useState<Entry>();
  const [map, remap] = useState(new Map<string, string>()),
    [privateNotes, include] = useState(false);
  const [confirm, ack] = useState(false);
  const [query, search] = useState('');
  const [editMeta, edit] = useState(false);
  const [id, stamp] = useState('');
  function choose(item?: Entry) {
    pick(item);
    stamp(item?.start || '');
    edit(!!item && (!item.start || !item.title.trim() || item.title.length > 80));
    remap(new Map());
    include(false);
    ack(false);
    warn('');
  }
  // Only explicit paste actions read clipboard data. A bare URL waits for
  // separate confirmation before any network request.
  function receive(value: string) {
    const raw = value.trim();
    if (!raw) {
      warn('Copy Workout Text in Hevy first.');
      input.current?.focus();
      return;
    }
    if (publicId(raw)) {
      write(raw);
      warn('');
      return;
    }
    if (!/^(?:set\s*\d+|[wdf])\s*:/im.test(raw) && !raw.split('\n', 1)[0].includes('start_time')) {
      warn('Copy Workout Text in Hevy, then try again.');
      input.current?.focus();
      return;
    }
    write(raw);
    void read(undefined, raw);
  }
  async function clipboard() {
    try {
      if (!navigator.clipboard?.readText) throw Error();
      const value = await navigator.clipboard.readText();
      if (input.current) receive(value);
    } catch {
      warn('Press and hold in the text box, then choose Paste.');
      input.current?.focus();
    }
  }
  async function read(file?: File, source = text) {
    warn('');
    load(true);
    try {
      if (file && file.size > maxFile) throw Error('Choose an export under 5 MB.');
      let raw = file ? await file.text() : source.trim();
      const key = publicId(raw);
      if (key && !file) {
        try {
          const r = await fetch('/api/hevy', {
            method: 'POST',
            headers: { 'X-Repbound': 'public-workout' },
            body: key,
            signal: AbortSignal.timeout(8500),
          });
          if (!r.ok) throw Error();
          raw = (await r.json()).csv;
        } catch {
          throw Error(
            'Couldn’t read that public workout. Paste its set list or choose your Hevy CSV. No workout saved.'
          );
        }
      }
      const items = file || /start_time/i.test(raw.split('\n', 1)[0]) ? csv(raw) : [pasted(raw)];
      search('');
      show(items);
      choose(items.length === 1 ? items[0] : undefined);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      load(false);
    }
  }
  const startTime = entry && dateOf(entry.start);
  const duplicate =
    entry && startTime && priorImport(rows, localId(id || entry.start), isoWithOffset(startTime));
  const saved = new Set(rows.map((w) => w.id));
  const term = query.trim().toLowerCase();
  const matches = term
    ? list.filter(
        (w) =>
          w.start.includes(term) ||
          w.title.toLowerCase().includes(term) ||
          w.sets.some((s) => s.name.toLowerCase().includes(term))
      )
    : list;
  const lifts = [...new Set(entry?.sets.map((s) => s.name))];
  const mismatch = lifts.some((name) => !(map.get(name) ?? match(name)));
  const blocked = busy || !entry?.sets.length || mismatch || !!(entry.excluded && !confirm);
  const reps = entry?.sets.reduce((sum, s) => sum + s.reps, 0) ?? 0;
  const durationOk =
    !!entry && Number.isInteger(+entry.minutes) && +entry.minutes >= 1 && +entry.minutes <= 600;
  function submit(template: boolean) {
    if (!entry) return;
    try {
      const { title, sets, minutes } = entry;
      if (!sets.length || sets.length > 300) throw Error('Choose a workout with 1–300 rep sets.');
      if (!title.trim() || title.trim().length > 80) throw Error('Use a name up to 80 characters.');
      const exercises = materialize(entry, map, privateNotes);
      if (
        exercises.some((x) => (x.note?.length ?? 0) > 400) ||
        (privateNotes && (entry.notes?.length ?? 0) > 2000)
      )
        throw Error('Notes exceed the limit. Leave private notes unchecked.');
      const data: Session = {
        title: title.trim(),
        performedAt: startTime ? isoWithOffset(startTime) : now(),
        category: 'strength',
        durationMin: +minutes,
        exercises,
        ...(privateNotes && entry.notes ? { notes: entry.notes } : {}),
      };
      if (template) {
        start(data);
        return;
      }
      if (duplicate) throw Error('Check your history first.');
      if (!startTime || +startTime > Date.parse(now())) throw Error('Enter when you trained, in local time.');
      if (!Number.isInteger(+minutes) || +minutes < 1 || +minutes > 600)
        throw Error('Enter a workout length of 1–600 minutes.');
      save(data, localId(id || entry.start));
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <Sheet name="Import from Hevy" close={close} busy={busy}>
      <div className="hv" key={entry ? 'review' : list.length ? 'file' : 'input'}>
        {!entry && !list.length && (
          <>
            <div className="hv-intro">
              <Badge sport="Strength" />
              <div>
                <strong>Open your workout in Hevy</strong>
                <p>Share → Copy Text → Workout Text</p>
              </div>
            </div>
            <label>
              <textarea
                ref={input}
                aria-label="Workout text or public link"
                value={text}
                rows={3}
                disabled={loading}
                spellCheck={false}
                autoCorrect="off"
                placeholder="Paste your workout here, including the date and sets"
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text/plain');
                  const el = e.currentTarget;
                  if (
                    pasted &&
                    el.selectionStart === 0 &&
                    el.selectionEnd === text.length &&
                    /^\s*Set\s*\d+\s*:/im.test(pasted)
                  ) {
                    e.preventDefault();
                    receive(pasted);
                  }
                }}
                onChange={(e) => {
                  write(e.target.value);
                  warn('');
                }}
              />
            </label>
            {publicId(text) && (
              <small>
                Checking this link sends the public workout ID to Repbound and Hevy. Workout Text works
                offline.
              </small>
            )}
            <button
              className="rb-main"
              disabled={loading}
              onClick={() => (text.trim() ? read() : clipboard())}
            >
              {loading
                ? 'Reading…'
                : !text.trim()
                  ? 'Paste workout'
                  : publicId(text)
                    ? 'Check public link'
                    : 'Review workout'}
            </button>
            <small>Review before saving. Pasted sets and CSV files stay on your device.</small>
            <label className="hv-file">
              Choose Hevy CSV
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={loading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void read(f);
                  e.target.value = '';
                }}
              />
            </label>
          </>
        )}
        {!entry && list.length > 0 && (
          <>
            <button onClick={() => show([])}>Choose another file</button>
            <h3>{list.length} workouts · choose one</h3>
            <label>
              Find a session
              <input
                type="search"
                placeholder="Workout, exercise or date"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {!matches.length && <p>No matches. Try a movement like squat.</p>}
            <div className="hv-list">
              {matches.map((w, i) => (
                <button
                  className="hv-session"
                  data-saved={saved.has(localId(w.start))}
                  key={i}
                  onClick={() => choose(w)}
                >
                  <span>
                    {w.title || 'Untitled session'}
                    {saved.has(localId(w.start)) ? ' · In history' : ''}
                  </span>
                  <small>
                    {w.start.replace('T', ' · ')} · {w.sets.length} {w.sets.length === 1 ? 'set' : 'sets'}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
        {entry && (
          <>
            <details className="hv-meta" open={editMeta} onToggle={(e) => edit(e.currentTarget.open)}>
              <summary>
                <span>
                  <strong>{entry.title || 'Name your workout'}</strong>
                  <small>
                    {startTime
                      ? startTime.toLocaleString('en-AU', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: false,
                        })
                      : 'Add the local start time'}
                  </small>
                </span>
                <b>{editMeta ? 'Done' : 'Edit'}</b>
              </summary>
              <label>
                Workout name
                <input
                  value={entry.title}
                  maxLength={80}
                  onChange={(e) => pick({ ...entry, title: e.target.value })}
                />
              </label>
              <label>
                Local start
                <input
                  type="datetime-local"
                  value={entry.start}
                  onChange={(e) => pick({ ...entry, start: e.target.value })}
                />
              </label>
            </details>
            {!entry.sets.length && (
              <p role="alert">No compatible rep sets here. Log timed or distance activities in Train.</p>
            )}
            {duplicate && (
              <p role="alert">
                Already recorded or close to “{duplicate.title || 'Strength'}”. Check Me → History before
                importing.
              </p>
            )}
            <div className="hv-tally">
              {lifts.length} {lifts.length === 1 ? 'exercise' : 'exercises'} · {entry.sets.length}{' '}
              {entry.sets.length === 1 ? 'set' : 'sets'} · {reps} reps
            </div>
            <div className="hv-moves">
              {lifts.map((name) => {
                const sets = entry.sets.filter((s) => s.name === name);
                const selected = map.get(name) ?? match(name);
                const matched =
                  options.find((o) => o.id === selected)?.name ??
                  customMatches(name).find((o) => o.id === selected)?.name;
                const byWeight: { label: string; reps: number[] }[] = [];
                for (const set of sets) {
                  const label = [
                    set.kind && set.kind !== 'normal' ? set.kind : '',
                    set.kg ? set.kg + ' kg ×' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  const prev = byWeight.at(-1);
                  if (prev && prev.label === label) prev.reps.push(set.reps);
                  else byWeight.push({ label, reps: [set.reps] });
                }
                return (
                  <details className="hv-lift" key={name} open={!selected || undefined}>
                    <summary>
                      <span>
                        <b>{matched?.startsWith('Custom ·') ? name : matched || name}</b>
                        <small>
                          {byWeight
                            .map((g) =>
                              g.label ? g.label + ' ' + g.reps.join(', ') : g.reps.join(', ') + ' reps'
                            )
                            .join(' · ')}
                        </small>
                      </span>
                      <i aria-hidden="true">›</i>
                    </summary>
                    <p>Hevy · {name}</p>
                    {!selected && (
                      <small>
                        {name.length > 56
                          ? 'Choose a matching movement.'
                          : 'Pick a match or keep this name as a custom lift.'}
                      </small>
                    )}
                    <select
                      aria-label={'Match ' + name}
                      value={selected}
                      onChange={(e) => {
                        remap(new Map(map).set(name, e.target.value));
                        warn('');
                      }}
                    >
                      <option value="">Choose a movement…</option>
                      {name.length <= 56 && (
                        <optgroup label="Keep this name · choose muscle">
                          {customMatches(name).map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Match a library movement">
                        {options.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </details>
                );
              })}
            </div>
            {!duplicate && (
              <div className="hv-duration">
                <b>{entry.minutes ? 'Duration in minutes' : 'How many minutes did you train?'}</b>
                <div>
                  {[30, 45, 60, 90].map((n) => (
                    <button
                      key={n}
                      aria-pressed={+entry.minutes === n}
                      onClick={() => {
                        pick({ ...entry, minutes: String(n) });
                        warn('');
                      }}
                    >
                      {n}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={600}
                    aria-label="Minutes"
                    inputMode="numeric"
                    placeholder="Other"
                    onFocus={(e) => e.currentTarget.select()}
                    value={entry.minutes}
                    onChange={(e) => {
                      pick({ ...entry, minutes: e.target.value });
                      warn('');
                    }}
                  />
                </div>
                {entry.minutes && !durationOk && <small>Enter 1–600 whole minutes.</small>}
              </div>
            )}
            {(entry.notes || entry.sets.some((s) => s.note)) && (
              <label className="rb-check">
                <input type="checkbox" checked={privateNotes} onChange={(e) => include(e.target.checked)} />
                Include private notes
              </label>
            )}
            {entry.excluded > 0 && (
              <label className="rb-check">
                <input type="checkbox" checked={confirm} onChange={(e) => ack(e.target.checked)} />
                Leave out {entry.excluded} unsupported or invalid sets
              </label>
            )}
            {entry.sets.some((s) => s.kind && s.kind !== 'normal') && (
              <small>Warm-ups count as sets. Set types stay in Hevy.</small>
            )}
            {notice || error ? <p role="alert">{notice || error}</p> : null}
            <div className="hv-actions">
              <button
                className="rb-main"
                disabled={blocked || !!duplicate || !durationOk || !startTime}
                onClick={() => submit(false)}
              >
                Save my completed workout
              </button>
              <div className="hv-bottom">
                <button
                  disabled={busy}
                  onClick={() => {
                    choose();
                    if (list.length === 1) show([]);
                  }}
                >
                  Back
                </button>
                <button disabled={blocked || resume} onClick={() => submit(true)}>
                  Start as new gym workout
                </button>
              </div>
            </div>
            {resume && <small>Finish your existing Gym draft to start another.</small>}
          </>
        )}
        {!entry && notice && <p role="alert">{notice}</p>}
      </div>
    </Sheet>
  );
}
