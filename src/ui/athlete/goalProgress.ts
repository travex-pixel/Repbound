import type { Workout } from '../../core/types';
import { distances, type TrainingGoals, type Measure } from '../../core/workouts/goals';
import { nameOf } from './gym';
import { records, results, type RecordSeries } from './recordSeries';

export function getPlan(saved: TrainingGoals | undefined, legacy: number): TrainingGoals {
  return (
    saved ??
    (Number.isInteger(legacy) && legacy > 0 && legacy <= 7
      ? { weekly: { unit: 'days', target: legacy } }
      : {})
  );
}
export const goalName = (m: Measure) =>
  m.unit === 'km'
    ? m.id
    : nameOf(m.id) +
      (m.atKg ? ' at ' + m.atKg + ' kg' : m.assistanceKg ? ' · ' + m.assistanceKg + ' kg help' : '');
export const sameMeasure = (a: Measure, b: Measure) =>
  a.unit === b.unit && a.id === b.id && a.atKg === b.atKg && a.assistanceKg === b.assistanceKg;
export function measureFor(series: RecordSeries, weight?: number): Measure {
  if (series.unit === 'kg' && weight) return { id: series.id, unit: 'reps', atKg: weight };
  return {
    id: series.id,
    unit: series.unit,
    ...(series.assistanceKg ? { assistanceKg: series.assistanceKg } : {}),
  };
}
export function bestFor(series: RecordSeries[], m: Measure) {
  const match = series.find(
    (s) =>
      s.id === m.id && s.unit === (m.atKg ? 'kg' : m.unit) && (s.assistanceKg || 0) === (m.assistanceKg || 0)
  );
  return match ? results(match, m.atKg) : [];
}

export function goalProgress(plan: TrainingGoals, rows: Workout[], today: string) {
  const start = new Date(Date.parse(today.slice(0, 10)) - 6 * 86400000).toISOString().slice(0, 10);
  const valid = rows.filter(
    (w) => w.source.kind !== 'demo' && w.performedAt.slice(0, 10) <= today.slice(0, 10)
  );
  const recent = valid.filter((w) => w.performedAt.slice(0, 10) >= start);
  const dates = new Set(recent.map((w) => w.performedAt.slice(0, 10)));
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.parse(start) + 86400000 * i);
    return { label: 'SMTWTFS'[day.getUTCDay()], active: dates.has(day.toISOString().slice(0, 10)) };
  });
  const { weekly, personal } = plan;
  const weeklyValue =
    weekly?.unit === 'min'
      ? Math.round(recent.reduce((n, w) => n + w.durationMin, 0) * 100) / 100
      : dates.size;
  const samples = personal
    ? bestFor(records(valid, personal.unit === 'km' ? undefined : personal.id), personal)
    : [];
  const value = samples.reduce((max, s) => Math.max(max, s.value), 0);
  const first = personal && samples.find((s) => s.value >= personal.target);
  return { days, weeklyValue, value, first };
}

export function goalReaction(plan: TrainingGoals, rows: Workout[], today: string, id: string) {
  const { weekly, personal } = plan;
  if (!weekly && !personal) return;
  const after = goalProgress(plan, rows, today);
  const before = goalProgress(
    plan,
    rows.filter((w) => w.id !== id),
    today
  );
  if (personal && after.value > before.value && before.value < personal.target) {
    return {
      done: after.value >= personal.target,
      amount: after.value,
      unit: personal.unit,
      target: personal.target,
      label: goalName(personal),
    };
  }
  if (weekly && after.weeklyValue > before.weeklyValue && before.weeklyValue < weekly.target) {
    return {
      done: after.weeklyValue >= weekly.target,
      amount: after.weeklyValue,
      unit: weekly.unit,
      target: weekly.target,
      label: 'Last 7 days',
    };
  }
}
export function goalChoices(series: RecordSeries[]) {
  const items: Measure[] = [];
  function add(m: Measure) {
    if (!items.some((x) => sameMeasure(m, x))) items.push(m);
  }
  for (const s of series) {
    if (s.unit === 'kg') add(measureFor(s, s.samples.at(-1)!.value));
    add(measureFor(s));
  }
  for (const id of distances) add({ id, unit: 'km' });
  return items;
}
