// Combat lab: thousands of seeded battles through the real simulator.
import type { BattleResult, CombatantSpec, DuelMode, Tactic, Loadout, ItemDef } from '../../src/core/types';
import { SIM_VERSION } from '../../src/core/types';
import { hashSeed } from '../../src/core/rng';
import { runBattle } from '../../src/core/combat/sim';
import { bossCombatant, heroCombatStats, heroCombatant, normaliseForBalanced } from '../../src/core/combat/stats';
import { TICK } from './util';
import { bestInSlot, familyOrder, heroAtLevel, loadoutFor, specFor, starterSet, type Hero } from './heroes';
import type { TrainingProfileId } from './gen';
import { computeProgress } from '../../src/core/progression';
import { generate } from './gen';

export const TACTICS: Tactic[] = ['aggressive', 'measured', 'defensive'];

// ── per-battle analysis ──
export interface Side {
  dmg: number; critDmg: number; strikesIn: number; dodges: number; blocks: number; counters: number; winded: number; sigs: number;
}
export interface Fight { winner: 'a' | 'b' | 'draw'; sec: number; a: Side; b: Side }

export function analyse(r: BattleResult): Fight {
  const mk = (): Side => ({ dmg: 0, critDmg: 0, strikesIn: 0, dodges: 0, blocks: 0, counters: 0, winded: 0, sigs: 0 });
  const S = { a: mk(), b: mk() };
  for (const e of r.events) {
    const att = e.actor, def = e.actor === 'a' ? 'b' : 'a';
    if (e.type === 'hit') {
      S[att].dmg += e.amount ?? 0;
      if (e.crit) S[att].critDmg += e.amount ?? 0;
    } else if (e.type === 'block') { // actor is the defender
      S[e.actor].blocks++;
      S[def].dmg += e.amount ?? 0;
    } else if (e.type === 'strike' && e.text !== 'miss' && e.target) S[e.target].strikesIn++;
    else if (e.type === 'dodge') S[e.actor].dodges++;
    else if (e.type === 'counter') S[e.actor].counters++;
    else if (e.type === 'stamina-low') S[e.actor].winded++;
    else if (e.type === 'signature') S[e.actor].sigs++;
  }
  return { winner: r.winner, sec: r.ticks / TICK, a: S.a, b: S.b };
}

export function fight(a: CombatantSpec, b: CombatantSpec, seed: number, mode: DuelMode): Fight {
  return analyse(runBattle({ simVersion: SIM_VERSION, seed, mode, a, b, arenaId: 'proving-ring' }));
}

export const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((p, q) => p - q);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Running aggregate of fights from side A's point of view. */
export class Agg {
  n = 0; wins = 0; draws = 0; secs: number[] = [];
  dmg = 0; critDmg = 0; winded = 0; windedFights = 0;
  add(f: Fight): void {
    this.n++;
    if (f.winner === 'a') this.wins++;
    else if (f.winner === 'draw') this.draws++;
    this.secs.push(f.sec);
    this.dmg += f.a.dmg + f.b.dmg;
    this.critDmg += f.a.critDmg + f.b.critDmg;
    const w = f.a.winded + f.b.winded;
    this.winded += w;
    if (w > 0) this.windedFights++;
  }
  get rate(): number { return this.n ? (this.wins + 0.5 * this.draws) / this.n : 0; }
}

let battles = 0;
export const battleCount = () => battles;
const run = (a: CombatantSpec, b: CombatantSpec, seed: number, mode: DuelMode): Fight => { battles++; return fight(a, b, seed, mode); };

// ───────────────────────── Boss ─────────────────────────

export interface BossRow { tier: 1 | 2 | 3; hero: string; level: number; tactic: Tactic; n: number; winRate: number; medianSec: number }

const BOSS_PLAN: { tier: 1 | 2 | 3; levels: number[]; profiles: TrainingProfileId[] }[] = [
  { tier: 1, levels: [2], profiles: ['beginner', 'runner', 'bodyweight', 'racket', 'hybrid', 'athlete'] },
  { tier: 2, levels: [6, 8, 10], profiles: ['beginner', 'athlete', 'runner', 'racket', 'bodyweight', 'hybrid'] },
  { tier: 3, levels: [15, 18, 21, 24], profiles: ['athlete', 'runner', 'hybrid', 'bodybuilder', 'bodyweight', 'racket'] },
];

export function runBoss(perCell: number): { rows: BossRow[]; secs: Record<number, number[]> } {
  const rows: BossRow[] = [];
  const secs: Record<number, number[]> = { 1: [], 2: [], 3: [] };
  for (const plan of BOSS_PLAN) {
    const boss = bossCombatant('anvilheart', plan.tier);
    for (const profile of plan.profiles) for (const level of plan.levels) {
      const h = heroAtLevel(profile, level);
      if (!h) continue;
      for (const tactic of TACTICS) {
        const spec = specFor(h, tactic);
        const agg = new Agg();
        for (let i = 0; i < perCell; i++) {
          const f = run(spec, boss, hashSeed('boss', plan.tier, h.label, tactic, i), 'boss');
          agg.add(f);
          secs[plan.tier].push(f.sec);
        }
        rows.push({ tier: plan.tier, hero: h.label, level: h.level, tactic, n: agg.n, winRate: agg.rate, medianSec: median(agg.secs) });
      }
    }
  }
  return { rows, secs };
}

// ───────────────────────── Balanced duels ─────────────────────────

export const ARCHETYPES: { id: string; profile: TrainingProfileId }[] = [
  { id: 'iron', profile: 'athlete' },
  { id: 'gale', profile: 'runner' },
  { id: 'flow', profile: 'bodyweight' },
  { id: 'gale+iron', profile: 'gale-iron' },
  { id: 'flow+iron', profile: 'flow-iron' },
  { id: 'flow+gale', profile: 'flow-gale' },
  { id: 'balanced', profile: 'hybrid' },
];

export interface ArchKit { id: string; attrs: Hero['progress']['attributes']; order: ReturnType<typeof familyOrder>; pure: boolean; archetype: string }

export function archetypeKits(): ArchKit[] {
  return ARCHETYPES.map((a) => {
    const pr = computeProgress(generate(a.profile, 365));
    return { id: a.id, attrs: pr.attributes, order: familyOrder(pr.familyShare), pure: a.id === 'iron' || a.id === 'gale' || a.id === 'flow', archetype: pr.archetype.id };
  });
}

function balancedSpec(k: ArchKit, tactic: Tactic, signature?: string): CombatantSpec {
  const lo: Loadout = { ...loadoutFor(k.order, k.pure, tactic) };
  if (signature) lo.signature = signature;
  const base = heroCombatant({ id: k.id, name: k.id, stats: heroCombatStats({ attributes: k.attrs, level: 1 }, []), loadout: lo, weaponKind: 'sword' });
  return normaliseForBalanced(base, k.attrs, 15);
}

export interface SideRates { dodge: number; block: number; counter: number; n: number }

export function runBalanced(seeds: number) {
  const kits = archetypeKits();
  const pair = new Map<string, { w: number; n: number }>(); // "A|B": A's score against B, both seatings pooled
  const byArch = new Map<string, { w: number; n: number }>();
  const byTactic = new Map<string, { w: number; n: number }>();
  const rates = new Map<string, { strikes: number; dodge: number; block: number; counter: number; fights: number; winded: number }>();
  const all = new Agg();
  const bump = (m: Map<string, { w: number; n: number }>, key: string, score: number) => {
    const c = m.get(key) ?? { w: 0, n: 0 };
    c.w += score; c.n++; m.set(key, c);
  };
  for (const A of kits) for (const B of kits) for (const ta of TACTICS) for (const tb of TACTICS) {
    const a = balancedSpec(A, ta), b = balancedSpec(B, tb);
    for (let i = 0; i < seeds; i++) {
      const f = run(a, b, hashSeed('bal', A.id, B.id, ta, tb, i), 'balanced');
      all.add(f);
      const sa = f.winner === 'a' ? 1 : f.winner === 'draw' ? 0.5 : 0;
      if (A.id !== B.id) {
        bump(pair, `${A.id}|${B.id}`, sa);
        bump(pair, `${B.id}|${A.id}`, 1 - sa);
        bump(byArch, A.id, sa); bump(byArch, B.id, 1 - sa);
      }
      bump(byTactic, ta, sa); bump(byTactic, tb, 1 - sa);
      for (const [id, s] of [[A.id, f.a], [B.id, f.b]] as const) {
        const r = rates.get(id) ?? { strikes: 0, dodge: 0, block: 0, counter: 0, fights: 0, winded: 0 };
        r.strikes += s.strikesIn; r.dodge += s.dodges; r.block += s.blocks; r.counter += s.counters; r.fights++; r.winded += s.winded > 0 ? 1 : 0;
        rates.set(id, r);
      }
    }
  }
  return { kits, all, pair, byArch, byTactic, rates };
}

/** Signature sweep: each signature on each archetype body against every archetype's default loadout. */
export function runSignatures(seeds: number) {
  const kits = archetypeKits();
  const SIGS = ['forge-strike', 'forgefall', 'tempest-rush', 'lotus-cascade'];
  const out = new Map<string, { w: number; n: number }>();
  for (const sig of SIGS) for (const A of kits) for (const B of kits) for (const t of TACTICS) {
    const a = balancedSpec(A, t, sig), b = balancedSpec(B, 'measured');
    for (let i = 0; i < seeds; i++) {
      const f = run(a, b, hashSeed('sig', sig, A.id, B.id, t, i), 'balanced');
      const c = out.get(sig) ?? { w: 0, n: 0 };
      c.w += f.winner === 'a' ? 1 : f.winner === 'draw' ? 0.5 : 0; c.n++; out.set(sig, c);
    }
  }
  return out;
}

// ───────────────────────── Friendly duels (actual power) ─────────────────────────

const FRIEND_PROFILES: TrainingProfileId[] = ['athlete', 'runner', 'bodyweight', 'racket', 'hybrid', 'gale-iron', 'flow-iron'];

export function runFriendly(levels: number[], seeds: number) {
  const gap: { level: number; rate: number; n: number }[] = [];
  const equal: { level: number; byProfile: Record<string, number>; mean: number; mirror: number; n: number }[] = [];
  for (const L of levels) {
    // equal level: each profile's average result against all the others
    const prof: Record<string, { w: number; n: number }> = {};
    for (const P of FRIEND_PROFILES) for (const Q of FRIEND_PROFILES) {
      if (P === Q) continue;
      const hp = heroAtLevel(P, L), hq = heroAtLevel(Q, L);
      if (!hp || !hq) continue;
      for (const t of TACTICS) {
        const a = specFor(hp, t), b = specFor(hq, t);
        for (let i = 0; i < seeds; i++) {
          const f = run(a, b, hashSeed('eq', P, Q, L, t, i), 'friendly');
          const c = prof[P] ?? (prof[P] = { w: 0, n: 0 });
          c.w += f.winner === 'a' ? 1 : f.winner === 'draw' ? 0.5 : 0; c.n++;
        }
      }
    }
    // mirror: identical heroes, so any deviation from 50% is seating bias
    const mir = { w: 0, n: 0 };
    for (const P of FRIEND_PROFILES) {
      const hp = heroAtLevel(P, L);
      if (!hp) continue;
      for (const t of TACTICS) {
        const a = specFor(hp, t, 'a'), b = specFor(hp, t, 'b');
        for (let i = 0; i < seeds * 12; i++) {
          const f = run(a, b, hashSeed('mir', P, L, t, i), 'friendly');
          mir.w += f.winner === 'a' ? 1 : f.winner === 'draw' ? 0.5 : 0; mir.n++;
        }
      }
    }
    const byProfile = Object.fromEntries(Object.entries(prof).map(([k, v]) => [k, v.w / v.n]));
    const vals = Object.values(byProfile);
    equal.push({ level: L, byProfile, mean: vals.reduce((s, v) => s + v, 0) / (vals.length || 1), mirror: mir.w / (mir.n || 1), n: Object.values(prof).reduce((s, v) => s + v.n, 0) });
    // gap of 10: higher level (any profile) against lower (any other profile), both seatings
    const agg = { w: 0, n: 0 };
    for (const P of FRIEND_PROFILES) for (const Q of FRIEND_PROFILES) {
      const hi = heroAtLevel(P, L + 10), lo = heroAtLevel(Q, L);
      if (!hi || !lo) continue;
      for (const t of TACTICS) {
        const H = specFor(hi, t), Lo = specFor(lo, t);
        for (let i = 0; i < seeds; i++) {
          const f1 = run(H, Lo, hashSeed('gap1', P, Q, L, t, i), 'friendly');
          const f2 = run(Lo, H, hashSeed('gap2', P, Q, L, t, i), 'friendly');
          agg.w += (f1.winner === 'a' ? 1 : f1.winner === 'draw' ? 0.5 : 0) + (f2.winner === 'b' ? 1 : f2.winner === 'draw' ? 0.5 : 0);
          agg.n += 2;
        }
      }
    }
    if (agg.n) gap.push({ level: L, rate: agg.w / agg.n, n: agg.n });
  }
  return { gap, equal };
}

// ───────────────────────── Equipment ─────────────────────────

export function runEquipment(level: number, seeds: number) {
  const bis = bestInSlot(), starters = starterSet();
  const rows: { profile: string; rate: number; n: number }[] = [];
  for (const P of FRIEND_PROFILES) {
    const h = heroAtLevel(P, level);
    if (!h) continue;
    let w = 0, n = 0;
    for (const t of TACTICS) {
      const withGear = specFor(h, t, 'gear', bis as ItemDef[]);
      const without = specFor(h, t, 'plain', starters);
      for (let i = 0; i < seeds; i++) {
        const f1 = run(withGear, without, hashSeed('eq1', P, t, i), 'friendly');
        const f2 = run(without, withGear, hashSeed('eq2', P, t, i), 'friendly');
        w += (f1.winner === 'a' ? 1 : f1.winner === 'draw' ? 0.5 : 0) + (f2.winner === 'b' ? 1 : f2.winner === 'draw' ? 0.5 : 0);
        n += 2;
      }
    }
    rows.push({ profile: P, rate: w / n, n });
  }
  return rows;
}
