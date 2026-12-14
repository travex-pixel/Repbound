import { useState } from 'react';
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
  const [text, write] = useState(''),
    [notice, warn] = useState(''),
    [loading, load] = useState(false);
  const [list, show] = useState<Entry[]>([]),
    [entry, pick] = useState<Entry>();
  const [map, remap] = useState(new Map<string, string>()),
    [privateNotes, include] = useState(false);
  const [confirm, ack] = useState(false);
  const [query, search] = useState('');
  const [id, stamp] = useState('');
  function choose(item?: Entry) {
    pick(item);
    stamp(item?.start || '');
    remap(new Map());
    include(false);
    ack(false);
    warn('');
  }
  async function read(file?: File) {
    warn('');
    load(true);
    try {
      if (file && file.size > maxFile) throw Error('Choose an export under 5 MB.');
      let raw = file ? await file.text() : text.trim();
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
      <div className="hv">
        {!entry && !list.length && (
          <>
            <div className="hv-intro">
              <Badge sport="Strength" />
              <div>
                <strong>Bring your sets across</strong>
                <p>One strength session at a time.</p>
              </div>
            </div>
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
            <small>Hevy → Settings → Export data. Files and pasted sets stay on this device.</small>
            <label>
              Or paste a public link or workout text
              <textarea
                value={text}
                disabled={loading}
                rows={4}
                placeholder={'Bench Press (Barbell)\nSet 1: 60 kg x 8\nSet 2: 60 kg x 6'}
                onChange={(e) => {
                  write(e.target.value);
                  warn('');
                }}
              />
            </label>
            {publicId(text) && (
              <small>
                Checking a link sends just the public workout ID to Repbound and Hevy. Some pages require a
                CSV.
              </small>
            )}
            <button
              className={text ? 'rb-main' : ''}
              disabled={!text.trim() || loading}
              onClick={() => read()}
            >
              {loading ? 'Reading…' : publicId(text) ? 'Check public link' : 'Review workout'}
            </button>
            <small>No login or automatic sync.</small>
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
            <div className="hv-intro">
              <Badge sport="Strength" />
              <div>
                <strong>Review your workout</strong>
                <p>
                  {entry.sets.length} {entry.sets.length === 1 ? 'set' : 'sets'} · kg · local time
                </p>
              </div>
            </div>
            {!entry.sets.length && (
              <p role="alert">No compatible rep sets here. Log timed or distance activities in Train.</p>
            )}
            <label>
              Workout name
              <input
                value={entry.title}
                maxLength={80}
                onChange={(e) => pick({ ...entry, title: e.target.value })}
              />
            </label>
            <div className="hv-pair">
              <label>
                Start
                <input
                  type="datetime-local"
                  value={entry.start}
                  onChange={(e) => pick({ ...entry, start: e.target.value })}
                />
              </label>
              <label>
                Minutes
                <input
                  type="number"
                  inputMode="numeric"
                  value={entry.minutes}
                  onChange={(e) => pick({ ...entry, minutes: e.target.value })}
                />
              </label>
            </div>
            {duplicate && (
              <p role="alert">
                Already recorded or close to “{duplicate.title || 'Strength'}”. Check Me → History before
                importing.
              </p>
            )}
            <div className="hv-list">
              {[...new Set(entry.sets.map((x) => x.name))].map((name) => {
                const sets = entry.sets.filter((s) => s.name === name);
                const selected = map.get(name) ?? match(name);
                return (
                  <div className="hv-lift" key={name}>
                    <b>{name}</b>
                    <p>
                      {sets
                        .map((x) =>
                          [
                            x.kind && x.kind !== 'normal' ? x.kind : '',
                            x.kg ? x.kg + ' kg ×' : '',
                            x.reps + ' reps',
                          ]
                            .filter(Boolean)
                            .join(' ')
                        )
                        .join('  ·  ')}
                    </p>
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
                  </div>
                );
              })}
            </div>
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
            <small>Warm-ups count as sets. Set types, supersets and RPE stay in Hevy.</small>
            {notice || error ? <p role="alert">{notice || error}</p> : null}
            <div className="hv-actions">
              <button
                className="rb-main"
                disabled={busy || !!duplicate || !entry.sets.length || (!!entry.excluded && !confirm)}
                onClick={() => submit(false)}
              >
                Save my completed workout
              </button>
              <button
                disabled={busy || resume || !entry.sets.length || (!!entry.excluded && !confirm)}
                onClick={() => submit(true)}
              >
                Start as new gym workout
              </button>
            </div>
            <small>
              {resume
                ? 'Finish your existing Gym draft to start a new one.'
                : 'Start opens unchecked sets. Only save training you completed.'}
            </small>
            <button
              onClick={() => {
                choose();
                if (list.length === 1) show([]);
              }}
            >
              Back
            </button>
          </>
        )}
        {!entry && notice && <p role="alert">{notice}</p>}
      </div>
    </Sheet>
  );
}
