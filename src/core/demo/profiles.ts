// Deterministic demo histories. Each profile is a generated workout ledger relative to a supplied nowIso;
// the real progression engine turns it into a hero. Same (id, nowIso) always gives identical output.
import type {
  ExerciseSet, Hero, Loadout, SaveData, Workout,
} from '../types';
import { newSave } from '../save/schema';

export type DemoProfileId = 'day1' | 'iron-week2' | 'gale-developed' | 'flow-developed' | 'hybrid-advanced';

export interface DemoProfile {
  id: DemoProfileId;
  label: string;
  blurb: string;
  hero: Hero;
  workouts: Workout[];
  loadout: Loadout;
  /** bossId ('anvilheart:<tier>') → ISO of first defeat. */
  bossesDefeated?: Record<string, string>;
}

// ── Local seeded PRNG (mulberry32, public domain). Kept inline: src/core/rng.ts is owned elsewhere. ──
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ── Local time as "wall clock ms" (UTC fields hold the local wall time), so no timezone lookups. ──
const DAY = 86400000;
interface Clock { wall: number; offset: string }

function parseNow(nowIso: string): Clock {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.exec(nowIso);
  if (!m) throw new Error(`demo: nowIso must be an ISO date-time, got "${nowIso}"`);
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0);
  return { wall, offset: m[7] ?? 'Z' };
}
const p2 = (n: number) => String(n).padStart(2, '0');
function fmt(wall: number, offset: string): string {
  const d = new Date(wall);
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:00${offset}`;
}
const dayStart = (wall: number) => Math.floor(wall / DAY) * DAY;

class Builder {
  readonly workouts: Workout[] = [];
  constructor(private readonly profile: string, private readonly clock: Clock) {}

  /** Add a session `daysAgo` days back at hour:minute local; never later than now. */
  add(daysAgo: number, hour: number, minute: number, w: Omit<Workout, 'id' | 'performedAt' | 'loggedAt' | 'source'>): void {
    let wall = dayStart(this.clock.wall) - daysAgo * DAY + (hour * 60 + minute) * 60000;
    if (wall > this.clock.wall - 20 * 60000) wall = Math.max(dayStart(this.clock.wall), this.clock.wall - 45 * 60000);
    const at = fmt(wall, this.clock.offset);
    this.workouts.push({
      ...w,
      id: `demo-${this.profile}-${this.workouts.length + 1}`,
      performedAt: at,
      loggedAt: at,
      source: { kind: 'demo' },
    });
  }
  /** Chronological order (oldest first) with ids renumbered to match. */
  done(): Workout[] {
    const sorted = [...this.workouts].sort((a, b) => a.performedAt.localeCompare(b.performedAt));
    return sorted.map((w, i) => ({ ...w, id: `demo-${this.profile}-${i + 1}` }));
  }
}

const weekday = (clock: Clock, daysAgo: number) => new Date(dayStart(clock.wall) - daysAgo * DAY).getUTCDay(); // 0 = Sunday
const r1 = (n: number) => Math.round(n * 10) / 10;
const ex = (exerciseId: string, sets: number, reps: number, loadKg?: number): ExerciseSet =>
  loadKg === undefined ? { exerciseId, sets, reps } : { exerciseId, sets, reps, loadKg };
const round25 = (kg: number) => Math.round(kg / 2.5) * 2.5;

// ── Profiles ──

function day1(clock: Clock): DemoProfile {
  const b = new Builder('day1', clock);
  b.add(0, 18, 0, {
    category: 'strength', title: 'First full-body session', durationMin: 30, rpe: 6, region: 'full',
    exercises: [ex('goblet-squat', 3, 10, 16), ex('dumbbell-bench-press', 3, 10, 12), ex('dumbbell-row', 3, 10, 12)],
  });
  const workouts = b.done();
  return {
    id: 'day1', label: 'Day One', blurb: 'A brand-new hero after a single 30-minute strength session.',
    hero: { name: 'Wren', appearance: { frame: 'male', skinTone: 2, hairColor: 3, hairStyle: 1, build: 0.45, eyeColor: 2 }, createdAt: workouts[0].performedAt },
    workouts, loadout: { abilities: [], signature: 'forge-strike', tactic: 'measured' },
  };
}

function ironWeek2(clock: Clock, rng: () => number): DemoProfile {
  const b = new Builder('iron-week2', clock);
  // 6 sessions in 14 days: upper/lower split, loads rising 2.5 kg a time.
  const days = [13, 11, 9, 6, 4, 2];
  days.forEach((d, i) => {
    const step = Math.floor(i / 2);
    const upper = i % 2 === 0;
    const hour = 17 + Math.floor(rng() * 3);
    if (upper) {
      b.add(d, hour, 15, {
        category: 'strength', title: 'Upper', region: 'upper', durationMin: 50 + step * 5, rpe: 7,
        exercises: [ex('bench-press', 4, 6, round25(50 + step * 5)), ex('row', 4, 8, round25(45 + step * 5)),
          ex('overhead-press', 3, 8, round25(30 + step * 2.5)), ex('lat-pulldown', 3, 10, round25(40 + step * 2.5))],
      });
    } else {
      b.add(d, hour, 15, {
        category: 'strength', title: 'Lower', region: 'lower', durationMin: 55 + step * 5, rpe: 7.5,
        exercises: [ex('squat', 4, 6, round25(60 + step * 5)), ex('romanian-deadlift', 3, 8, round25(60 + step * 5)),
          ex('leg-press', 3, 10, round25(100 + step * 10)), ex('calf-raise', 3, 12, round25(40))],
      });
    }
  });
  const workouts = b.done();
  return {
    id: 'iron-week2', label: 'Iron, Week Two', blurb: 'Six lifting sessions in a fortnight, split upper and lower, loads creeping up.',
    hero: { name: 'Brann', appearance: { frame: 'male', skinTone: 4, hairColor: 1, hairStyle: 3, build: 0.7, eyeColor: 1 }, createdAt: workouts[0].performedAt },
    workouts, loadout: { abilities: ['ember-cleave'], signature: 'forge-strike', tactic: 'aggressive' },
    bossesDefeated: { 'anvilheart:1': workouts[workouts.length - 1].performedAt },
  };
}

function galeDeveloped(clock: Clock, rng: () => number): DemoProfile {
  const b = new Builder('gale-developed', clock);
  const span = 120;
  for (let d = span; d >= 0; d--) {
    const wd = weekday(clock, d);
    const fatigue = rng();
    const progress = (span - d) / span; // fitter over time
    const pace = 6.3 - 0.9 * progress + rng() * 0.3; // min/km
    const hour = 6 + Math.floor(rng() * 2);
    if ((wd === 2 || wd === 4 || wd === 6) && fatigue > 0.12) {
      const km = r1(5 + 3 * progress + rng() * 2);
      b.add(d, hour, 30, { category: 'run', title: 'Easy run', distanceKm: km, durationMin: Math.round(km * pace), rpe: 6 });
    } else if (wd === 0 && fatigue > 0.15) {
      const km = r1(9 + 6 * progress + rng() * 3);
      b.add(d, 8, 0, { category: 'run', title: 'Long run', distanceKm: km, durationMin: Math.round(km * (pace + 0.3)), rpe: 6.5 });
    } else if (wd === 3 && fatigue > 0.2) {
      const km = r1(22 + rng() * 14);
      b.add(d, 17, 30, { category: 'cycle', title: 'Evening ride', distanceKm: km, durationMin: Math.round(km * 2.6), rpe: 6 });
    } else if (wd === 1 && fatigue > 0.1) {
      const km = r1(1.2 + rng() * 0.8);
      b.add(d, 12, 15, { category: 'swim', title: 'Lane swim', distanceKm: km, durationMin: Math.round(km * 27), rpe: 6 });
    }
  }
  const workouts = b.done();
  return {
    id: 'gale-developed', label: 'Gale, Four Months In',
    blurb: 'Four months of running, riding and a weekly swim: lean, quick and fond of the horizon.',
    hero: { name: 'Sorrel', appearance: { frame: 'female', skinTone: 1, hairColor: 5, hairStyle: 4, build: 0.3, eyeColor: 4 }, createdAt: workouts[0].performedAt },
    workouts, loadout: { abilities: ['gale-step', 'second-wind'], signature: 'tempest-rush', tactic: 'aggressive' },
    bossesDefeated: { 'anvilheart:1': workouts[Math.min(12, workouts.length - 1)].performedAt },
  };
}

function flowDeveloped(clock: Clock, rng: () => number): DemoProfile {
  const b = new Builder('flow-developed', clock);
  const span = 120;
  for (let d = span; d >= 0; d--) {
    const wd = weekday(clock, d);
    const roll = rng();
    const progress = (span - d) / span;
    if ((wd === 1 || wd === 3 || wd === 5) && roll > 0.1) {
      const reps = Math.round(6 + 8 * progress);
      b.add(d, 18, 0, {
        category: 'bodyweight', title: 'Calisthenics', region: 'full', durationMin: 45, rpe: 7,
        exercises: [ex('push-up', 4, reps + 4), ex('pull-up', 4, Math.max(3, Math.round(reps / 2))),
          ex('dip', 3, Math.max(4, Math.round(reps / 2) + 2)), ex('bodyweight-squat', 3, 15)],
      });
    } else if ((wd === 2 || wd === 6) && roll > 0.08) {
      b.add(d, 7, 0, { category: 'mobility', title: 'Yoga flow', durationMin: 40 + Math.floor(rng() * 4) * 5, rpe: 4 });
    } else if (wd === 0 && roll > 0.2) {
      b.add(d, 10, 0, { category: 'bodyweight', title: 'Bouldering', durationMin: 90, rpe: 7, region: 'full' });
    }
  }
  const workouts = b.done();
  return {
    id: 'flow-developed', label: 'Flow, Four Months In',
    blurb: 'Calisthenics, yoga and climbing: balanced, strong in the wrists and unhurried.',
    hero: { name: 'Isha', appearance: { frame: 'female', skinTone: 3, hairColor: 0, hairStyle: 2, build: 0.4, eyeColor: 0 }, createdAt: workouts[0].performedAt },
    workouts, loadout: { abilities: ['riposte', 'centred-mind'], signature: 'lotus-cascade', tactic: 'defensive' },
    bossesDefeated: { 'anvilheart:1': workouts[Math.min(14, workouts.length - 1)].performedAt },
  };
}

function hybridAdvanced(clock: Clock, rng: () => number): DemoProfile {
  const b = new Builder('hybrid-advanced', clock);
  const span = 300;
  for (let d = span; d >= 0; d--) {
    const wd = weekday(clock, d);
    const weekIdx = Math.floor((span - d) / 7);
    const deload = weekIdx % 8 === 7; // every eighth week eases off
    const roll = rng();
    if (roll < 0.07) continue; // life happens
    const progress = (span - d) / span;
    if (wd === 1 || wd === 3 || (wd === 5 && progress < 0.1)) {
      const load = (kg: number) => round25(kg * (1 + 0.35 * progress) * (deload ? 0.85 : 1));
      const day = wd === 1 ? 'Squat day' : wd === 3 ? 'Press day' : 'Pull day';
      const exercises = wd === 1
        ? [ex('squat', 5, 5, load(90)), ex('romanian-deadlift', 3, 8, load(80)), ex('leg-press', 3, 10, load(140))]
        : wd === 3
          ? [ex('bench-press', 5, 5, load(70)), ex('overhead-press', 4, 6, load(45)), ex('dip', 3, 10)]
          : [ex('deadlift', 4, 5, load(110)), ex('row', 4, 8, load(65)), ex('pull-up', 4, 8)];
      b.add(d, 6, 30, {
        category: 'strength', title: day, region: wd === 1 ? 'lower' : 'upper',
        durationMin: deload ? 45 : 60 + Math.floor(rng() * 3) * 5, rpe: deload ? 6 : 7.5, exercises,
      });
    } else if (wd === 2 || wd === 6 || wd === 5) {
      const km = r1((wd === 6 ? 10 : wd === 5 ? 8 : 6) * (deload ? 0.7 : 1) + rng() * 1.5);
      const pace = 5.6 - 0.4 * progress + rng() * 0.3;
      b.add(d, 7, 0, { category: 'run', title: wd === 6 ? 'Long run' : 'Tempo run', distanceKm: km, durationMin: Math.round(km * pace), rpe: wd === 6 ? 6 : 7 });
    } else if (wd === 4 && !deload) {
      b.add(d, 19, 0, { category: 'sport', title: 'Martial arts class', durationMin: 75, rpe: 7 });
    }
  }
  const workouts = b.done();
  const last = workouts[workouts.length - 1].performedAt;
  return {
    id: 'hybrid-advanced', label: 'Hybrid, Ten Months In',
    blurb: 'Ten months of lifting, running and martial arts: a seasoned all-rounder with three tiers of Anvilheart behind them.',
    hero: { name: 'Kestrel', appearance: { frame: 'male', skinTone: 5, hairColor: 2, hairStyle: 5, build: 0.6, eyeColor: 3 }, createdAt: workouts[0].performedAt },
    workouts, loadout: { abilities: ['bulwark', 'gale-step'], signature: 'forgefall', tactic: 'measured' },
    bossesDefeated: {
      'anvilheart:1': workouts[Math.min(10, workouts.length - 1)].performedAt,
      'anvilheart:2': workouts[Math.floor(workouts.length * 0.4)].performedAt,
      'anvilheart:3': last,
    },
  };
}

export const DEMO_PROFILE_IDS: readonly DemoProfileId[] = ['day1', 'iron-week2', 'gale-developed', 'flow-developed', 'hybrid-advanced'];

/** Generate one demo profile relative to `nowIso` (e.g. 2026-12-09T07:30:00+10:00). Deterministic. */
export function generateDemoProfile(id: DemoProfileId, nowIso: string): DemoProfile {
  const clock = parseNow(nowIso);
  const rng = mulberry32(hashStr(`repbound-demo:${id}`));
  switch (id) {
    case 'day1': return day1(clock);
    case 'iron-week2': return ironWeek2(clock, rng);
    case 'gale-developed': return galeDeveloped(clock, rng);
    case 'flow-developed': return flowDeveloped(clock, rng);
    case 'hybrid-advanced': return hybridAdvanced(clock, rng);
  }
}

export function generateAllDemoProfiles(nowIso: string): DemoProfile[] {
  return DEMO_PROFILE_IDS.map((id) => generateDemoProfile(id, nowIso));
}

/** A SaveData for slot `demo:<id>`: starters equipped, workouts and loadout filled in. Progression items
 *  are added by the state layer (syncProgressionItems) once progress is computed. */
export function saveFromDemo(profile: DemoProfile, nowIso: string): SaveData {
  const base = newSave(`demo:${profile.id}`, profile.hero, nowIso);
  return {
    ...base,
    onboarded: true,
    workouts: profile.workouts,
    loadout: profile.loadout,
    bossesDefeated: profile.bossesDefeated ?? {},
  };
}
