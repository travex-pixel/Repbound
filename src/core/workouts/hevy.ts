import type { ExerciseSet, Workout } from '../types';
import { EXERCISES } from './catalog';
import { DETAIL, MUSCLE_GROUPS } from '../types';
import { additions, identity, equipment, movement } from './library';
export type Lift = { name: string; reps: number; kg?: number; note?: string; kind?: string };
export type Entry = {
  title: string;
  start: string;
  minutes: string;
  sets: Lift[];
  notes?: string;
  excluded: number;
};
export const options = [
  ...EXERCISES.map((e) => ({ id: e.id, name: e.name })),
  ...additions.flatMap((id) => {
    const [name, , track] = movement(id)!;
    return track === 'Metres' || track === 'Seconds' ? [] : [{ id, name }];
  }),
];
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const aliases = new Map(options.map((o) => [key(o.name), o.id]));
for (const [n, id] of Object.entries({
  squat: 'squat',
  benchpressdumbbell: 'dumbbell-bench-press',
  rowdumbbell: 'dumbbell-row',
  bentoverrow: 'row',
  bicepscurl: 'bicep-curl',
  tricepspushdown: 'tricep-extension',
  triceppushdown: 'tricep-extension',
  inclinebenchpress: 'incline-press',
  seatedlegcurl: 'leg-curl',
  lyinglegcurl: 'leg-curl',
  latpulldown: 'lat-pulldown',
  shoulderpress: 'overhead-press',
}))
  aliases.set(n, id);
// Hevy puts the implement in brackets, sometimes with a different word order.
const liftNames: Record<string, string> = {
  inclinebenchpressdumbbell: 'Incline dumbbell press',
  inclinepressdumbbell: 'Incline dumbbell press',
  dumbbellinclinebenchpress: 'Incline dumbbell press',
  overheadpressdumbbell: 'Dumbbell shoulder press',
};
export function match(name: string) {
  const s = name.replace(/\s+/g, ' ').trim();
  const prefix = s.replace(
    /^(.+) \((Barbell|Dumbbell|Machine|Cable|Bodyweight|Kettlebell|Band)\)$/i,
    '$2 $1'
  );
  const exact = key(s);
  const direct =
    aliases.get(exact) ??
    aliases.get(key(prefix)) ??
    (Object.hasOwn(liftNames, exact) ? aliases.get(key(liftNames[exact])) : undefined);
  if (direct) return direct;
  // Never conflate equipment-specific records just because the base title matches.
  const base = s.replace(/ \([^)]+\)$/, '');
  const id = aliases.get(key(base));
  if (!id) return '';
  const tool = s.slice(base.length + 2, -1).toLowerCase();
  if (movement(id)?.[1].toLowerCase() === tool) return id;
  if (tool === 'bodyweight' && EXERCISES.some((e) => e.id === id && e.category === 'bodyweight')) return id;
  const valid: Record<string, string[]> = {
    barbell: [
      'squat',
      'deadlift',
      'bench-press',
      'incline-press',
      'overhead-press',
      'row',
      'front-squat',
      'romanian-deadlift',
      'hip-thrust',
    ],
    dumbbell: ['lateral-raise', 'bicep-curl', 'goblet-squat'],
    cable: ['lat-pulldown', 'face-pull', 'tricep-extension'],
    machine: ['leg-press', 'leg-curl'],
  };
  return Object.hasOwn(valid, tool) && valid[tool].includes(id) ? id : '';
}
export function customMatches(name: string) {
  if (!name.trim() || name.length > 56) return [];
  const tool = equipment.find((e) => name.toLowerCase().endsWith('(' + e.toLowerCase() + ')')) ?? 'Other';
  return [...DETAIL, ...MUSCLE_GROUPS].map((region) => ({
    id: identity(name, tool, 'Weight', region),
    name: 'Custom · ' + (region === 'upperBack' ? 'upper back' : region),
  }));
}
export const fromHevy = (w: Workout) => w.source.kind === 'external' && w.source.provider === 'hevy';
export const localId = (start: string) => 'hevy:' + start.slice(0, 16);
// Keep this rule identical in preview and at the final write boundary. The original
// export key survives a corrected date. The proximity check also catches manual logs.
export function priorImport(rows: Workout[], originalId: string, start: string) {
  const at = Date.parse(start);
  return rows.find(
    (w) =>
      w.id === originalId ||
      w.id === localId(start) ||
      (['strength', 'bodyweight'].includes(w.category) && Math.abs(Date.parse(w.performedAt) - at) <= 600000)
  );
}
export const publicId = (s: string) =>
  /^https:\/\/(?:www\.)?hevy\.com\/workout\/([A-Za-z0-9_-]{5,64})\/?(?:[?#][^\s]*)?$/.exec(s.trim())?.[1];
export const maxFile = 5_000_000;
function fail(msg: string): never {
  throw Error(msg);
}
function grid(text: string) {
  const lines: string[][] = [];
  let field = '',
    row: string[] = [],
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n';
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (!quoted && field) fail('Unexpected quote in CSV. Use the original export.');
      else quoted = !quoted;
    } else if (!quoted && (c === ',' || c === '\n' || c === '\r')) {
      row.push(field.trim());
      field = '';
      if (row.length > 64) fail('Too many columns.');
      if (c !== ',') {
        if (row.some(Boolean)) lines.push(row);
        row = [];
      }
    } else field += c;
    if (lines.length > 30000 || field.length > 16000) fail('Choose a smaller export.');
  }
  if (quoted) fail('The file ends inside a quoted field.');
  return lines;
}
const pad = (n: number) => String(n).padStart(2, '0');
function local(d: Date) {
  return (
    d.getFullYear() +
    '-' +
    pad(d.getMonth() + 1) +
    '-' +
    pad(d.getDate()) +
    'T' +
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes())
  );
}
export function dateOf(s: string) {
  const m =
    /^(?:(\d{1,2}) ([a-z]+)|([a-z]+) (\d{1,2})),? (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(
      s
    );
  if (m) {
    const day = +(m[1] || m[4]),
      month = 'jan feb mar apr may jun jul aug sep oct nov dec'
        .split(' ')
        .indexOf((m[2] || m[3]).slice(0, 3).toLowerCase());
    if (month < 0 || +m[6] > (m[9] ? 12 : 23) || (m[9] && +m[6] === 0)) return;
    s =
      m[5] +
      '-' +
      pad(month + 1) +
      '-' +
      pad(day) +
      'T' +
      pad(m[9] ? (+m[6] % 12) + (/pm/i.test(m[9]) ? 12 : 0) : +m[6]) +
      ':' +
      m[7] +
      ':' +
      (m[8] || '00');
  }
  s = s.replace(' ', 'T');
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)?$/.test(s)) return;
  const d = new Date(s);
  if (
    !Number.isFinite(d.getTime()) ||
    new Date(s.slice(0, 10) + 'T00:00:00Z').toISOString().slice(0, 10) !== s.slice(0, 10)
  )
    return;
  if (!/(Z|[+-]\d\d:\d\d)$/.test(s) && local(d) !== s.slice(0, 16)) return;
  return d;
}
function session(title: string, a: string, b: string): Entry {
  const start = dateOf(a),
    end = dateOf(b);
  const minutes = start && end ? Math.round((+end - +start) / 60000) : 0;
  return {
    title,
    start: start ? local(start) : '',
    minutes: minutes > 0 ? String(minutes) : '',
    sets: [],
    excluded: 0,
  };
}
function add(w: Entry, name: string, rep: string, load: string, lbs: boolean, kind = '', note = '') {
  if (
    !name ||
    !/^\d+(?:\.0+)?$/.test(rep) ||
    +rep < 1 ||
    +rep > 100 ||
    (load && !/^-?\d+(?:\.\d+)?$/.test(load))
  ) {
    w.excluded++;
    return;
  }
  const kg = lbs ? Math.round(+load * 45.359237) / 100 : +load;
  if (Math.abs(kg) > 500) {
    w.excluded++;
    return;
  }
  if (w.sets.length >= 300) fail('Too many sets in one workout.');
  w.sets.push({ name, reps: +rep, ...(load ? { kg } : {}), kind, note });
}
export function csv(text: string): Entry[] {
  if (text.length > maxFile) fail('Choose a file under 5 MB.');
  const [head, ...rows] = grid(text.replace(/^\uFEFF/, ''));
  const keys = head?.map((x) => x.toLowerCase());
  if (
    !keys ||
    !['title', 'start_time', 'end_time', 'exercise_title', 'reps'].every((k) => keys.includes(k)) ||
    new Set(keys).size !== keys.length ||
    keys.includes('weight_kg') === keys.includes('weight_lbs')
  )
    fail('Choose a Hevy workout export with a weight_kg or weight_lbs column.');
  const lbs = keys.includes('weight_lbs');
  const groups = new Map<string, Entry>();
  const indexes = new Set<string>();
  for (const row of rows) {
    if (row.length !== keys.length) fail('A CSV row is incomplete. Use the original file.');
    const val = (k: string) => row[keys.indexOf(k)] ?? '';
    const start = val('start_time'),
      title = val('title');
    if (!start) fail('Missing start time in this export.');
    const id = JSON.stringify([start, title, val('end_time')]);
    if (!groups.has(id)) {
      const w = session(title, start, val('end_time'));
      if (!w.start) fail('Unsupported date. Try pasting the workout text instead.');
      w.notes = val('description');
      groups.set(id, w);
    }
    const w = groups.get(id)!;
    const index = val('set_index');
    if (index) {
      const rowKey = JSON.stringify([id, val('exercise_title'), index]);
      if (indexes.has(rowKey))
        fail('Repeated set numbers for one exercise. Check the file or paste this session as text.');
      indexes.add(rowKey);
    }
    if (['distance_km', 'distance_miles', 'distance_meters', 'duration_seconds'].some((k) => +val(k) !== 0)) {
      w.excluded++;
      continue;
    }
    add(
      w,
      val('exercise_title'),
      val('reps'),
      val(lbs ? 'weight_lbs' : 'weight_kg'),
      lbs,
      val('set_type'),
      val('exercise_notes')
    );
  }
  if (!groups.size) fail('There are no workouts here.');
  if (groups.size > 3000) fail('Choose a file with fewer than 3,000 workouts.');
  return [...groups.values()].sort((a, b) => b.start.localeCompare(a.start));
}
export function pasted(text: string): Entry {
  if (text.length > 32000) fail('Paste a single workout.');
  const w = session('Hevy workout', '', '');
  let name = '',
    title = false;
  for (const line of text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (/^https?:|^@|^Hevy$|^workout text:$/i.test(line)) continue;
    const time = /^(?:duration\s*:?\s*)?(?:(\d+)\s*h\s*)?(\d+)\s*(?:min|m|minutes)$/i.exec(line);
    if (time) {
      w.minutes = String(+(time[1] || 0) * 60 + +time[2]);
      continue;
    }
    const date = dateOf(
      line
        .replace(/\s+/g, ' ')
        .replace(/^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,? /i, '')
        .replace(' at ', ', ')
    );
    if (date) {
      if (w.start || w.sets.length) fail('Paste one workout at a time.');
      w.start = local(date);
      continue;
    }
    const m =
      /^(?:set\s*\d+|[wdf])\s*:\s*(?:(-?\d+(?:[.,]\d+)?)\s*(kg|lbs?)\s*[×x]\s*)?(\d+)(?:\s*reps?)?(?:\s*@.*)?$/i.exec(
        line
      );
    if (m) {
      add(w, name, m[3], (m[1] || '').replace(',', '.'), /^lb/i.test(m[2] || ''));
      continue;
    }
    if (/^(?:set\s*\d+|[wdf])\s*:/i.test(line)) {
      w.excluded++;
      continue;
    }
    if (!title && name && !w.sets.length) {
      w.title = name;
      title = true;
    }
    name = line;
  }
  if (!w.sets.length)
    fail('Paste the exercise name followed by lines like “Set 1: 60 kg x 8”, or choose your CSV.');
  return w;
}
export function materialize(w: Entry, mapping: Map<string, string>, notes: boolean): ExerciseSet[] {
  const result: ExerciseSet[] = [];
  const seen = new Set<string>();
  for (const s of w.sets) {
    const id = mapping.get(s.name) ?? match(s.name);
    if (!id || (!options.some((o) => o.id === id) && !customMatches(s.name).some((o) => o.id === id)))
      fail('Match every movement before continuing.');
    const track = movement(id)?.[2];
    const weight = s.kg ?? 0;
    if (weight < 0 && track !== 'Assisted') fail('Match negative weights to an assisted movement.');
    if (weight && track === 'Reps') fail('Choose a weighted movement for ' + s.name + '.');
    const noteKey = JSON.stringify([s.name, s.note]);
    const note = notes && s.note && !seen.has(noteKey) ? s.note : '';
    if (note) seen.add(noteKey);
    result.push({
      exerciseId: id,
      sets: 1,
      reps: s.reps,
      ...(weight ? (track === 'Assisted' ? { assistanceKg: Math.abs(weight) } : { loadKg: weight }) : {}),
      ...(note ? { note } : {}),
    });
  }
  return result;
}
