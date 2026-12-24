import type { Workout } from '../../core/types';
import { nameOf } from './gym';
import { sportOf } from './model';

type Unit = 'kg' | 'km' | 'reps' | 'm' | 's';
type SetLine = { count: number; amount: number; load: number };
type Sample = { day: string; value: number; lines: SetLine[] };
export type RecordSeries = {
  id: string;
  assistanceKg?: number;
  label: string;
  unit: Unit;
  samples: Sample[];
};

// One point per completed session in timeline order. Never combine assisted
// work with external load, or use the placeholder reps in a timed exercise.
export function records(rows: Workout[], exercise?: string) {
  const entries = new Map<string, RecordSeries>();
  for (const w of rows) {
    if (w.source.kind === 'demo') continue;
    const day = w.performedAt.slice(0, 10);
    const session = new Map<string, Sample>();
    function point(id: string, label: string, unit: Unit, assistanceKg?: number) {
      const key = JSON.stringify([id, unit, assistanceKg || 0]);
      let sample = session.get(key);
      if (!sample) {
        sample = { day, value: 0, lines: [] };
        session.set(key, sample);
        if (!entries.has(key)) entries.set(key, { id, assistanceKg, label, unit, samples: [] });
        entries.get(key)!.samples.push(sample);
      }
      return sample;
    }
    for (const set of w.exercises ?? []) {
      const id = set.exerciseId;
      if (exercise && id !== exercise) continue;
      const unit = set.seconds ? 's' : set.metres ? 'm' : set.loadKg ? 'kg' : 'reps';
      const assist = set.assistanceKg ? ' · ' + set.assistanceKg + ' kg help' : '';
      const p = point(id, nameOf(id) + assist, unit, set.assistanceKg);
      const amount = set.seconds ?? set.metres ?? set.reps;
      p.lines.push({ count: set.sets, amount, load: set.loadKg ?? 0 });
      p.value = unit === 'kg' ? Math.max(p.value, set.loadKg!) : p.value + set.sets * amount;
    }
    if (!exercise && w.distanceKm) {
      const sport = sportOf(w);
      point(sport, sport, 'km').value = w.distanceKm;
    }
  }
  return [...entries.values()].sort((a, b) => b.samples.at(-1)!.day.localeCompare(a.samples.at(-1)!.day));
}

export function results(series: RecordSeries, load?: number) {
  if (!load || series.unit !== 'kg') return series.samples;
  return series.samples.flatMap(({ day, lines }) => {
    const selected = lines.filter((l) => l.load === load);
    const value = selected.reduce((n, l) => n + l.amount * l.count, 0);
    return value ? [{ day, lines: selected, value }] : [];
  });
}

export function lastMonth(samples: Sample[], today: string) {
  const days = (day: string) => Date.parse(day.slice(0, 10)) / 86400000;
  const end = days(today);
  return samples.filter((s) => days(s.day) > end - 30 && days(s.day) <= end);
}

export function plot(samples: Sample[]) {
  const best = samples.reduce((a, b) => (a.value >= b.value ? a : b));
  const low = samples.reduce((a, b) => Math.min(a, b.value), Infinity);
  const span = best.value - low;
  const points = samples.map(({ value }, i) => ({
    x: samples.length === 1 ? 0.5 : i / (samples.length - 1),
    y: span ? (best.value - value) / span : 0.5,
  }));
  return { best, points, low };
}

export function detail(sample: Sample, unit: Unit) {
  const rows = sample.lines.filter((l) => unit !== 'kg' || l.load === sample.value);
  const count = rows.reduce((sum, l) => sum + l.count, 0);
  if (!count) return '';
  const total = rows.reduce((sum, l) => sum + l.count * l.amount, 0);
  const breakdown =
    count <= 5 ? rows.flatMap((l) => Array<number>(l.count).fill(l.amount)).join(' + ') : total;
  return (
    count + ' set' + (count === 1 ? '' : 's') + ' · ' + breakdown + ' ' + (unit === 'kg' ? 'reps' : unit)
  );
}
