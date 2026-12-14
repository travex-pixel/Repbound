import { apex, pad, pace, flightMs } from '../ui/athlete/hurdles';
import { DETAIL, MUSCLE_GROUPS, type HeroAppearance, type Morphology } from '../core/types';
import { sanitizeAppearance } from '../core/character/appearance';

export type Mode = 'Fair Play' | 'Athlete';
export type Runner = {
  v: 1;
  renderer: 1;
  alias: string;
  look: HeroAppearance;
  morph: Morphology;
  edge: number;
  source: 'self-reported';
};
const limit = (value: number) => Math.max(0, Math.min(1, value));
export function snapshot(
  alias: string,
  look: HeroAppearance,
  morph: Morphology,
  points: number,
  mode: Mode
): Runner {
  return readRunner({
    v: 1,
    renderer: 1,
    alias,
    look,
    morph,
    edge: mode === 'Athlete' ? Math.round(10 * limit(points / 500)) : 0,
  });
}
// Public visual data only. Never spread player-supplied objects onto the wire.
export function readRunner(value: unknown): Runner {
  const r = value as Runner;
  if (
    r?.v !== 1 ||
    r.renderer !== 1 ||
    !r.morph ||
    !r.look ||
    typeof r.alias !== 'string' ||
    !Number.isInteger(r.edge) ||
    r.edge < 0 ||
    r.edge > 10
  )
    throw Error('Unsupported athlete. Make a new invite.');
  const num = (v: number) => {
    if (!Number.isFinite(v)) throw Error('Missing appearance');
    return Math.round(limit(v) * 1000) / 1000;
  };
  const m = r.morph,
    mu = m.muscles;
  const morph: Morphology = {
    armMass: num(m.armMass),
    legMass: num(m.legMass),
    chestMass: num(m.chestMass),
    shoulderWidth: num(m.shoulderWidth),
    leanness: num(m.leanness),
    posture: num(m.posture),
  };
  if (mu) {
    const map = <K extends string>(keys: readonly K[], a: Record<K, number>) =>
      Object.fromEntries(keys.map((k) => [k, num(a?.[k])])) as Record<K, number>;
    morph.muscles = {
      size: map(MUSCLE_GROUPS, mu.size),
      definition: map(MUSCLE_GROUPS, mu.definition),
      ...(mu.detail ? { detail: map(DETAIL, mu.detail) } : {}),
    };
  }
  return {
    v: 1,
    renderer: 1,
    source: 'self-reported',
    alias:
      r.alias
        .replace(/[^\p{L}\p{N} ._-]/gu, '')
        .trim()
        .slice(0, 16) || 'Guest',
    look: sanitizeAppearance(r.look),
    morph,
    edge: r.edge,
  };
}
export const count = 14;
export const gates = Array.from({ length: count }, (_, i) =>
  Math.round(
    1850 + Array.from({ length: i }, (_, k) => pace(k % 9) + [0, 145, -75][k % 3]).reduce((n, a) => n + a, 0)
  )
);
export const length = gates.at(-1)! + 900;
export const takeoff = (i: number) => gates[i] - apex;
export const windowMs = (i: number, edge: number) => pad(i % 9) * (1 + edge / 100);
export function canJump(times: number[], at: number) {
  return (
    Number.isInteger(at) && at >= 0 && at < gates.at(-1)! && at - (times.at(-1) ?? -flightMs) >= flightMs
  );
}
export function marks(times: number[], edge: number, now = length) {
  let score = 0,
    clears = 0,
    gold = 0,
    last = '',
    chain = 0;
  for (let i = 0; i < count && gates[i] <= now; i++) {
    const diff = Math.abs((times.find((t) => Math.abs(t - takeoff(i)) < apex) ?? -1e5) - takeoff(i));
    if (diff <= windowMs(i, edge)) {
      clears++;
      chain++;
      if (diff <= pad(i % 9) * 0.36) {
        score += 3;
        gold++;
        last = 'Perfect';
      } else {
        score += 2;
        last = 'Clear';
      }
    } else {
      last = 'Clipped';
      chain = 0;
    }
  }
  return { score, clears, gold, last, chain };
}
export type Lane = { id: string; runner: Runner; jumps: number[]; ready: boolean; kudos: string[] };
export type Room = {
  code: string;
  mode: Mode;
  start: number;
  now: number;
  heat: number;
  lanes: Lane[];
  waiting: { id: string; alias: string }[];
  host: boolean;
  self: string;
  spectator: boolean;
};
export function link(mode: Mode, lane: Lane) {
  const text = JSON.stringify({ v: 1, mode, runner: lane.runner, jumps: lane.jumps });
  return (
    '#heat=' +
    btoa(String.fromCharCode(...new TextEncoder().encode(text)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
  );
}
export function invite(hash: string) {
  if (hash.length > 5500 || !hash.startsWith('#heat=')) throw Error('Invalid race link');
  const x = JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(atob(hash.slice(6).replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
    )
  );
  if (
    x.v !== 1 ||
    !['Fair Play', 'Athlete'].includes(x.mode) ||
    !Array.isArray(x.jumps) ||
    x.jumps.length > 40
  )
    throw Error('Unsupported race');
  const runner = readRunner(x.runner);
  if (x.mode === 'Fair Play') runner.edge = 0;
  const jumps: number[] = [];
  for (const t of x.jumps) {
    if (!canJump(jumps, t)) throw Error('Invalid timing');
    jumps.push(t);
  }
  return { mode: x.mode as Mode, lane: { runner, jumps, id: 'rival', kudos: [], ready: true } as Lane };
}
