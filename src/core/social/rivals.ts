// Simulated rivals for local play. Each is a deterministic generated workout ledger run through the REAL
// engine (progress → unlocked items → best items → look → combat stats → combatant), so a rival is a genuine
// game character, not a stat block. Always labelled simulated. The card never carries workouts.
import type { ExerciseSet, Hero, HeroAppearance, Loadout, PublicHeroCard, Workout } from '../types';
import { Rng, hashSeed } from '../rng';
import { cardFromLedger } from './card';

export interface RivalProfile {
  card: PublicHeroCard;
  tagline: string;
}

// ── Time: UTC fields hold local wall time (no timezone lookups), as in demo/profiles.ts ──
const DAY = 86400000;
const p2 = (n: number) => String(n).padStart(2, '0');

interface Clock { wall: number; offset: string }

function parseNow(nowIso: string): Clock {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.exec(nowIso);
  if (!m) throw new Error(`rivals: nowIso must be an ISO date-time, got "${nowIso}"`);
  return { wall: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0), offset: m[7] ?? 'Z' };
}
const dayStart = (wall: number) => Math.floor(wall / DAY) * DAY;
function fmt(wall: number, offset: string): string {
  const d = new Date(wall);
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:00${offset}`;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const round25 = (kg: number) => Math.round(kg / 2.5) * 2.5;
const ex = (exerciseId: string, sets: number, reps: number, loadKg?: number): ExerciseSet =>
  loadKg === undefined ? { exerciseId, sets, reps } : { exerciseId, sets, reps, loadKg };

type Body = Omit<Workout, 'id' | 'performedAt' | 'loggedAt' | 'source'>;

class Ledger {
  private readonly rows: { wall: number; body: Body }[] = [];
  constructor(private readonly key: string, private readonly clock: Clock) {}
  add(daysAgo: number, hour: number, minute: number, body: Body): void {
    let wall = dayStart(this.clock.wall) - daysAgo * DAY + (hour * 60 + minute) * 60000;
    if (wall > this.clock.wall - 20 * 60000) wall = Math.max(dayStart(this.clock.wall), this.clock.wall - 45 * 60000);
    this.rows.push({ wall, body });
  }
  done(): Workout[] {
    return [...this.rows].sort((a, b) => a.wall - b.wall).map((r, i) => {
      const at = fmt(r.wall, this.clock.offset);
      return { ...r.body, id: `sim-${this.key}-${i + 1}`, performedAt: at, loggedAt: at, source: { kind: 'demo' } as const };
    });
  }
}

const weekday = (clock: Clock, daysAgo: number) => new Date(dayStart(clock.wall) - daysAgo * DAY).getUTCDay(); // 0 = Sunday

// ── Rival definitions ──

interface RivalDef {
  key: string;
  name: string;
  tagline: string;
  appearance: HeroAppearance;
  loadout: Loadout;
  /** Days of history. */
  span: number;
  generate(l: Ledger, clock: Clock, rng: Rng): void;
}

const DEFS: RivalDef[] = [
  {
    key: 'mara', name: 'Mara Quill', span: 300,
    tagline: 'Marathon season never really ends. Slow to start, impossible to shake.',
    appearance: { frame: 'female', skinTone: 4, hairColor: 0, hairStyle: 4, build: 0.3, eyeColor: 0 },
    loadout: { abilities: ['gale-step', 'second-wind'], signature: 'tempest-rush', tactic: 'aggressive' },
    generate(l, clock, rng) {
      for (let d = 300; d >= 0; d--) {
        const wd = weekday(clock, d);
        const prog = (300 - d) / 300;
        const deload = Math.floor((300 - d) / 7) % 4 === 3;
        const roll = rng.next();
        const pace = 5.9 - 0.6 * prog + rng.next() * 0.25;
        if ([1, 3, 5].includes(wd) && roll > 0.08) {
          const km = r1((7 + 5 * prog + rng.next() * 2) * (deload ? 0.7 : 1));
          l.add(d, 6, 15, { category: 'run', title: 'Steady run', distanceKm: km, durationMin: Math.round(km * pace), rpe: 6 });
        } else if (wd === 0 && roll > 0.1) {
          const km = r1((14 + 14 * prog + rng.next() * 3) * (deload ? 0.65 : 1));
          l.add(d, 7, 30, { category: 'run', title: 'Long run', distanceKm: km, durationMin: Math.round(km * (pace + 0.3)), rpe: 6.5 });
        } else if (wd === 2 && roll > 0.3) {
          l.add(d, 18, 0, { category: 'strength', title: 'Runner strength', region: 'lower', durationMin: 35, rpe: 6,
            exercises: [ex('goblet-squat', 3, 10, 20), ex('romanian-deadlift', 3, 8, 40), ex('calf-raise', 3, 15, 20)] });
        }
      }
    },
  },
  {
    key: 'hale', name: 'Tobias Hale', span: 210,
    tagline: 'Chalk, a barbell and a very long rest between sets.',
    appearance: { frame: 'male', skinTone: 1, hairColor: 2, hairStyle: 1, build: 0.85, eyeColor: 3 },
    loadout: { abilities: ['ember-cleave', 'bulwark'], signature: 'forgefall', tactic: 'aggressive' },
    generate(l, clock, rng) {
      for (let d = 210; d >= 0; d--) {
        const wd = weekday(clock, d);
        const prog = (210 - d) / 210;
        const deload = Math.floor((210 - d) / 7) % 5 === 4;
        if (rng.next() < 0.08) continue;
        const load = (kg: number) => round25(kg * (1 + 0.45 * prog) * (deload ? 0.85 : 1));
        if (wd === 1) {
          l.add(d, 17, 30, { category: 'strength', title: 'Squat day', region: 'lower', durationMin: 75, rpe: 8,
            exercises: [ex('squat', 5, 5, load(100)), ex('leg-press', 3, 10, load(150)), ex('calf-raise', 3, 12, load(50))] });
        } else if (wd === 3) {
          l.add(d, 17, 30, { category: 'strength', title: 'Bench day', region: 'upper', durationMin: 70, rpe: 8,
            exercises: [ex('bench-press', 5, 5, load(80)), ex('overhead-press', 4, 6, load(50)), ex('tricep-extension', 3, 12, load(25))] });
        } else if (wd === 5) {
          l.add(d, 17, 30, { category: 'strength', title: 'Deadlift day', region: 'full', durationMin: 75, rpe: 8,
            exercises: [ex('deadlift', 4, 4, load(130)), ex('row', 4, 8, load(70)), ex('bicep-curl', 3, 12, load(15))] });
        } else if (wd === 6 && rng.next() > 0.6) {
          l.add(d, 10, 0, { category: 'walk', title: 'Recovery walk', distanceKm: 4, durationMin: 50, rpe: 3 });
        }
      }
    },
  },
  {
    key: 'linh', name: 'Linh Arrowood', span: 150,
    tagline: 'Boulders by day, yoga by candlelight. Wrists of steel.',
    appearance: { frame: 'female', skinTone: 2, hairColor: 1, hairStyle: 2, build: 0.4, eyeColor: 1 },
    loadout: { abilities: ['riposte', 'centred-mind'], signature: 'lotus-cascade', tactic: 'defensive' },
    generate(l, clock, rng) {
      for (let d = 150; d >= 0; d--) {
        const wd = weekday(clock, d);
        const prog = (150 - d) / 150;
        const roll = rng.next();
        if ([1, 4].includes(wd) && roll > 0.1) {
          l.add(d, 18, 30, { category: 'bodyweight', title: 'Bouldering', region: 'full', durationMin: 90, rpe: 7 });
        } else if ([2, 6].includes(wd) && roll > 0.08) {
          l.add(d, 7, 0, { category: 'mobility', title: 'Yoga flow', durationMin: 45 + rng.int(0, 3) * 5, rpe: 4 });
        } else if (wd === 0 && roll > 0.3) {
          const reps = Math.round(5 + 7 * prog);
          l.add(d, 10, 0, { category: 'bodyweight', title: 'Pull and hold', region: 'full', durationMin: 45, rpe: 7,
            exercises: [ex('pull-up', 4, reps), ex('l-sit', 3, 5), ex('push-up', 3, reps + 6)] });
        }
      }
    },
  },
  {
    key: 'jory', name: 'Jory Vance', span: 240,
    tagline: 'Baseline rallies, serve volleys and a stubborn backhand.',
    appearance: { frame: 'male', skinTone: 0, hairColor: 4, hairStyle: 0, build: 0.5, eyeColor: 2 },
    loadout: { abilities: ['gale-step', 'riposte'], signature: 'forge-strike', tactic: 'measured' },
    generate(l, clock, rng) {
      for (let d = 240; d >= 0; d--) {
        const wd = weekday(clock, d);
        const roll = rng.next();
        if ([2, 4].includes(wd) && roll > 0.1) {
          l.add(d, 19, 0, { category: 'racket', title: 'Tennis match', durationMin: 75 + rng.int(0, 3) * 5, rpe: 7 });
        } else if (wd === 6 && roll > 0.15) {
          l.add(d, 9, 0, { category: 'racket', title: 'Coached lesson', durationMin: 60, rpe: 6.5 });
        } else if (wd === 1 && roll > 0.4) {
          l.add(d, 7, 0, { category: 'mobility', title: 'Hip and shoulder mobility', durationMin: 30, rpe: 3 });
        } else if (wd === 0 && roll > 0.45) {
          const km = r1(5 + rng.next() * 2);
          l.add(d, 8, 0, { category: 'run', title: 'Easy run', distanceKm: km, durationMin: Math.round(km * 6), rpe: 5.5 });
        }
      }
    },
  },
  {
    key: 'rook', name: 'Rook Delacroix', span: 180,
    tagline: 'Mixed-modal madness: a barbell, a rope and a very loud timer.',
    appearance: { frame: 'female', skinTone: 5, hairColor: 3, hairStyle: 5, build: 0.65, eyeColor: 4 },
    loadout: { abilities: ['bulwark', 'gale-step'], signature: 'forgefall', tactic: 'aggressive' },
    generate(l, clock, rng) {
      for (let d = 180; d >= 0; d--) {
        const wd = weekday(clock, d);
        const prog = (180 - d) / 180;
        const roll = rng.next();
        if (roll < 0.1) continue;
        if ([1, 4].includes(wd)) {
          l.add(d, 6, 30, { category: 'strength', title: 'Strength block', region: wd === 3 ? 'upper' : 'full', durationMin: 60, rpe: 7.5,
            exercises: wd === 1
              ? [ex('squat', 5, 5, round25(70 + 25 * prog)), ex('romanian-deadlift', 3, 8, round25(70 + 20 * prog))]
              : wd === 3
                ? [ex('overhead-press', 5, 5, round25(35 + 15 * prog)), ex('pull-up', 4, 8), ex('dip', 3, 10)]
                : [ex('deadlift', 4, 5, round25(90 + 30 * prog)), ex('kettlebell-swing', 4, 15, 24), ex('burpee', 3, 12)] });
        } else if ([2, 3, 5].includes(wd)) {
          const km = r1(6 + 4 * prog + rng.next() * 2);
          l.add(d, 6, 30, { category: 'run', title: 'Intervals and a row', distanceKm: km, durationMin: Math.round(km * 5.4), rpe: 7.5 });
        } else if (wd === 0 && roll > 0.3) {
          l.add(d, 9, 0, { category: 'sport', title: 'Team conditioning class', durationMin: 60, rpe: 8 });
        }
      }
    },
  },
  {
    key: 'pip', name: 'Pip Ashdown', span: 14,
    tagline: 'Back after a long break. Two weeks in, still smiling, mostly.',
    appearance: { frame: 'male', skinTone: 3, hairColor: 5, hairStyle: 3, build: 0.55, eyeColor: 5 },
    loadout: { abilities: [], signature: 'forge-strike', tactic: 'defensive' },
    generate(l, _clock, rng) {
      const days = [13, 11, 8, 6, 3, 1];
      days.forEach((d, i) => {
        if (i === 0 || i === 2 || i === 4) {
          l.add(d, 7, 30, { category: 'mobility', title: 'Gentle yoga', durationMin: 40, rpe: 3 });
        } else if (i === 5) {
          l.add(d, 18, 0, { category: 'walk', title: 'Brisk walk', distanceKm: r1(3.5 + rng.next()), durationMin: 40, rpe: 4 });
        } else {
          l.add(d, 18, 0, { category: 'strength', title: 'Light full-body', region: 'full', durationMin: 30, rpe: 5,
            exercises: [ex('goblet-squat', 2, 10, 8 + i), ex('dumbbell-bench-press', 2, 10, 6), ex('dumbbell-row', 2, 10, 8)] });
        }
      });
    },
  },
];

/** The six simulated rivals relative to `nowIso`. Deterministic: same nowIso, identical output. */
export function simulatedRivals(nowIso: string): RivalProfile[] {
  const clock = parseNow(nowIso);
  return DEFS.map((def) => {
    const ledger = new Ledger(def.key, clock);
    def.generate(ledger, clock, new Rng(hashSeed('repbound-rival', def.key)));
    const workouts = ledger.done();
    const hero: Hero = { name: def.name, appearance: def.appearance, createdAt: workouts[0]?.performedAt ?? nowIso };
    const card = cardFromLedger({ playerId: `sim:${def.key}`, hero, workouts, loadout: def.loadout, simulated: true, nowIso });
    return { card, tagline: def.tagline };
  });
}
