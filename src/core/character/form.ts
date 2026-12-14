// Athlete presentation only. Rebuild from the ledger's capped region credits.
// Keep the raw lifetime curve and all records intact for Classic and replays.
import { DETAIL, MUSCLE_GROUPS, type Morphology, type Target, type Workout } from '../types';
import { parent } from '../workouts/muscles';
import { PHYSIQUE, type RegionCredit } from './physique';

export const FORM = { grace: 7, dailyLoss: 2.5, floor: 30, dailyReturn: 15, fullCredit: 6 } as const;
// Keep half-point changes visible without exposing raw fractional credits.
export const displayForm = (rate: number) => Math.round(rate * 10) / 10;
const targets = [...MUSCLE_GROUPS, ...DETAIL];
const dayNumber = (iso: string) => Date.parse(iso.slice(0, 10) + 'T00:00:00Z') / 86400000;
type Track = { bank: number; day: number; form: number };
function retained(t: Track, day: number) {
  return Math.max(FORM.floor, t.form - FORM.dailyLoss * Math.max(0, day - t.day - FORM.grace));
}
const blank = () => Object.fromEntries(targets.map((k) => [k, 0])) as Record<Target, number>;
export function formHistory(rows: Workout[], regions: ReadonlyMap<string, RegionCredit>, today: string) {
  // One return per local training date, even with split sessions or a change of time zone.
  const dates = new Map<number, RegionCredit>();
  for (const w of rows) {
    const credit = regions.get(w.id);
    if (!credit) continue;
    const day = dayNumber(w.performedAt);
    const total = dates.get(day) ?? {};
    for (const k of targets) if (credit[k]) total[k] = (total[k] ?? 0) + credit[k]!;
    dates.set(day, total);
  }
  const tracks = new Map<Target, Track>();
  function snapshot(day: number) {
    const earned = blank(),
      active = blank(),
      rate = blank(),
      size = blank();
    for (const [k, t] of tracks) {
      const amount = (t.bank * retained(t, day)) / 100;
      earned[k] += t.bank;
      active[k] += amount;
      // A broad log has no invented detail. Fine credits contribute to their
      // parent silhouette exactly once, weighted by actual credited work.
      const g = parent(k);
      if (g !== k) {
        earned[g] += t.bank;
        active[g] += amount;
      }
    }
    for (const k of targets) {
      if (!earned[k]) continue;
      rate[k] = Math.min(100, (100 * active[k]) / earned[k]);
      size[k] = ((1 - Math.exp(-earned[k] / PHYSIQUE.sizeK)) * rate[k]) / 100;
    }
    // One attainable day for the entire athlete, never a composite of region highs.
    const total = MUSCLE_GROUPS.reduce((sum, g) => sum + size[g], 0);
    return { day, rate, size, total };
  }
  const start = snapshot(0);
  let peak = start;
  const series: (typeof start)[] = [];
  function restUntil(end: number) {
    if (!series.length) return;
    const from = series.at(-1)!.day;
    if (end <= from) return;
    const turns = new Set([end]);
    for (const t of tracks.values()) {
      const rest = t.day + FORM.grace;
      const floor = rest + Math.ceil((t.form - FORM.floor) / FORM.dailyLoss);
      for (const n of [rest, floor]) if (n > from && n < end) turns.add(n);
    }
    for (const n of [...turns].sort((a, b) => a - b)) series.push(snapshot(n));
  }
  for (const [day, credit] of [...dates].sort(([a], [b]) => a - b)) {
    // Include the end of the rest window and the low point before a comeback.
    restUntil(day - 1);
    for (const k of targets) {
      const value = credit[k];
      if (!value) continue;
      const prev = tracks.get(k);
      const form = prev
        ? Math.min(100, retained(prev, day) + FORM.dailyReturn * Math.min(1, value / FORM.fullCredit))
        : 100;
      tracks.set(k, { day, form, bank: (prev?.bank ?? 0) + value });
    }
    const point = snapshot(day);
    series.push(point);
    if (point.total > peak.total) peak = point;
  }
  const current = snapshot(Math.max(dayNumber(today), series.at(-1)?.day ?? -Infinity));
  restUntil(current.day);
  return { start, peak, current, series };
}

export type FormPoint = ReturnType<typeof formHistory>['current'];
export const dateOfForm = (point: FormPoint) => new Date(point.day * 86400000).toISOString().slice(0, 10);
export function showForm(m: Morphology, point: FormPoint): Morphology {
  if (!m.muscles) return m;
  const { size, definition, detail } = m.muscles;
  const muscles = {
    ...m.muscles,
    size: { ...size },
    definition: { ...definition },
    detail: detail && { ...detail },
  };
  // The portrait takes square roots for early growth. Apply form again
  // at the paint boundary to keep a long break legible on a phone.
  const paint = (k: Target) => point.size[k] * (point.rate[k] / 100);
  for (const g of MUSCLE_GROUPS) {
    muscles.size[g] = paint(g);
    muscles.definition[g] = definition[g] * (point.rate[g] ? point.rate[g] / 100 : 1);
  }
  if (muscles.detail) for (const k of DETAIL) muscles.detail[k] = paint(k);
  return { ...m, muscles };
}
