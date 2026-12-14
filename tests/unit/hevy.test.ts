import { expect, it } from 'vitest';
import { publicCsv } from '../../src/core/workouts/hevy-share';
import {
  csv,
  dateOf,
  match,
  materialize,
  pasted,
  publicId,
  customMatches,
} from '../../src/core/workouts/hevy';
import { begin, readDraft } from '../../src/ui/athlete/gym';
const headers =
  'title,start_time,end_time,description,exercise_title,exercise_notes,set_index,weight_kg,reps,duration_seconds';
const press =
  '"Push, A","Jan 5, 2026, 6:30 AM","Jan 5, 2026, 7:15 AM","Felt\nstrong",Bench Press (Barbell),"Keep ""steady""",0,42.5,8,';
const squat = 'Legs,"6 Jan 2026, 17:10","6 Jan 2026, 18:00",,Squat (Barbell),,0,80,10.0,';
it('groups CSV sessions, remembers local time, keeps notes opt-in and counts unsupported rows', () => {
  const [a, b] = csv(
    '\ufeff' +
      [
        headers,
        press,
        squat,
        press.replace(',0,42.5,8,', ',1,50,6,'),
        squat.replace('Squat (Barbell),,0,80,10.0,', 'Plank,,0,,,60'),
      ].join('\r\n')
  );
  expect(a).toMatchObject({ minutes: '50', start: '2026-01-06T17:10', excluded: 1 });
  expect(materialize(a, new Map(), false)).toEqual([{ exerciseId: 'squat', sets: 1, reps: 10, loadKg: 80 }]);
  expect(b).toMatchObject({
    minutes: '45',
    start: '2026-01-05T06:30',
    title: 'Push, A',
    notes: 'Felt\nstrong',
  });
  expect(materialize(b, new Map(), false)[0]).not.toHaveProperty('note');
  expect(materialize(b, new Map(), true)).toEqual([
    { exerciseId: 'bench-press', sets: 1, reps: 8, loadKg: 42.5, note: 'Keep "steady"' },
    { exerciseId: 'bench-press', sets: 1, reps: 6, loadKg: 50 },
  ]);
});
it('does not silently convert new equipment to a different PR or double-count malformed files', () => {
  expect(match('Bench Press (Machine)')).toBe('');
  expect(match('Bench Press (Dumbbell)')).toBe('dumbbell-bench-press');
  expect(match('Lateral Raise (Cable)')).not.toBe('lateral-raise');
  expect(() => csv([headers, press, press].join('\n'))).toThrow(/Repeated/);
  expect(() => csv([headers, press + 'too,many'].join('\n'))).toThrow();
  expect(() => csv([headers.replace('weight_kg', 'weight'), press].join('\n'))).toThrow();
  expect(dateOf('30 Feb 2026, 18:10')).toBeUndefined();
  expect(dateOf('2026-01-05T09:00:11+10:00')!.toISOString()).toBe('2026-01-04T23:00:11.000Z');
});
it('supports text in pounds, bodyweight and explicit custom lifts, with unchecked gym sets', () => {
  const s = pasted(
    'Arm day\nSunday, 5 Jan 2025 at 18:10\n45 min\nMy curl (Cable)\nSet 1: 100 lbs x 8\nSet 2: 90 lb × 6 @ 9\nPull Up\nSet 1: 5 reps'
  );
  expect(s).toMatchObject({ title: 'Arm day', minutes: '45', start: '2025-01-05T18:10' });
  expect(() => materialize(s, new Map(), false)).toThrow(/Match/);
  const exercises = materialize(
    s,
    new Map([['My curl (Cable)', customMatches('My curl (Cable)')[0].id]]),
    false
  );
  expect(exercises[0].loadKg).toBe(45.36);
  expect(exercises[2].exerciseId).toBe('pull-up');
  const draft = begin('test', '2026-01-01T10:00:00Z', {
    id: 'preview',
    name: s.title,
    category: 'strength',
    durationMin: 45,
    exercises,
    builtIn: false,
  });
  expect(readDraft(JSON.stringify(draft), 'test')?.blocks.flatMap((x) => x.rows.map((r) => r.done))).toEqual([
    false,
    false,
    false,
  ]);
  const assisted = pasted('Assisted Pull Up\nSet 1: -22 kg x 7');
  expect(materialize(assisted, new Map(), false)[0]).toMatchObject({ assistanceKg: 22 });
  expect(() => materialize(assisted, new Map([['Assisted Pull Up', 'pull-up']]), false)).toThrow(/negative/);
});
it('accepts exact public URLs, extracts only supported public fields, refuses private and mismatched data', () => {
  const link = 'https://hevy.com/workout/Example123';
  expect(publicId(link + '?utm=x')).toBe('Example123');
  for (const bad of [
    'http://hevy.com/workout/Example123',
    link + '/abc',
    link.replace('.com', '.com.example'),
    link.replace('.com', '.com@other.com'),
  ])
    expect(publicId(bad)).toBeUndefined();
  const page = (is_private = false) =>
    '<script id="__NEXT_DATA__">' +
    JSON.stringify({
      props: {
        pageProps: {
          workout: {
            short_id: 'Example123',
            is_private,
            title: 'Push',
            username: 'sensitive',
            start_time: 1700000000,
            end_time: 1700003600,
            exercises: [{ title: 'Bench press', notes: 'sensitive', sets: [{ weight_kg: 20, reps: 12 }] }],
          },
        },
      },
    }) +
    '</script>';
  const raw = publicCsv(page(), 'Example123');
  expect(raw).not.toContain('sensitive');
  expect(csv(raw)[0].minutes).toBe('60');
  expect(() => publicCsv(page(true), 'Example123')).toThrow();
  expect(() => publicCsv(page(), 'Other123')).toThrow();
  expect(() => publicCsv('<html/>', 'Example123')).toThrow();
});

it('recognises the Copy Text header, equipment-specific presses and footer without assuming a duration', () => {
  const text = [
    'Workout Text:',
    'Lunch session ☀️',
    'Friday, Feb 6, 2026 at 12:25',
    '',
    'Shoulder Press (Dumbbell)',
    'Set 1: 12 kg x 10',
    'Set 2: 10 kg x 11',
    '',
    'Incline Bench Press (Dumbbell)',
    'Set 1: 17.5 kg x 6',
    '@hevyapp',
    'https://hevy.com/workout/Example123',
  ].join('\r\n');
  const w = pasted(text);
  expect(w).toMatchObject({ title: 'Lunch session ☀️', start: '2026-02-06T12:25', minutes: '', excluded: 0 });
  expect(JSON.stringify(w)).not.toMatch(/hevyapp|Example123/);
  const result = materialize(w, new Map(), false);
  expect(result.map((s) => s.loadKg)).toEqual([12, 10, 17.5]);
  expect(result[0].exerciseId).toContain('Dumbbell shoulder press');
  expect(result[2].exerciseId).toContain('Incline dumbbell press');
  expect(match('Shoulder Press (Machine)')).toBe('');
  expect(match('Incline Bench Press (Barbell)')).toBe('incline-press');
  expect(() => pasted(text + '\n' + text)).toThrow(/one workout/);
});
