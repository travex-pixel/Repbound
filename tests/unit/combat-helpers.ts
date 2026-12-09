import { Rng } from '../../src/core/rng';
import { ATTRIBUTES, SIM_VERSION } from '../../src/core/types';
import type { Attributes, BattleEvent, BattleResult, BattleSetup, CombatantSpec, Loadout, Tactic } from '../../src/core/types';
import { heroCombatStats, heroCombatant } from '../../src/core/combat/stats';

export const TACTICS: Tactic[] = ['aggressive', 'measured', 'defensive'];
export const ACTIVES = ['forge-strike', 'ember-cleave', 'bulwark', 'gale-step', 'second-wind', 'riposte', 'centred-mind'];
export const SIGNATURES = ['forge-strike', 'forgefall', 'tempest-rush', 'lotus-cascade'];

export function attrs(p = 4, f = 4, a = 4, e = 4, d = 4, m = 4): Attributes {
  return { power: p, fortitude: f, agility: a, endurance: e, dexterity: d, mastery: m };
}

export function hero(name: string, attributes: Attributes, level: number, loadout: Loadout, id = 'hero'): CombatantSpec {
  return heroCombatant({ id, name, stats: heroCombatStats({ attributes, level }, []), loadout, weaponKind: 'sword' });
}

export function randomHero(rng: Rng, id: string, loadout?: Loadout): CombatantSpec {
  const at = {} as Attributes;
  for (const k of ATTRIBUTES) at[k] = rng.int(3, 90);
  const lo: Loadout = loadout ?? {
    abilities: [rng.pick(ACTIVES), rng.pick(ACTIVES)],
    signature: rng.pick(SIGNATURES),
    tactic: rng.pick(TACTICS),
  };
  return hero(id, at, rng.int(1, 30), lo, id);
}

export function setupOf(a: CombatantSpec, b: CombatantSpec, seed: number, mode: BattleSetup['mode'] = 'friendly'): BattleSetup {
  return { simVersion: SIM_VERSION, seed, mode, a, b, arenaId: 'proving-ring' };
}

/** Rebuild each fighter's x from move events, the way the renderer does. */
export function positionAt(events: BattleEvent[], side: 'a' | 'b', t: number, start: number): number {
  let x = start;
  for (const e of events) {
    if (e.t > t) break;
    if (e.type === 'move' && e.actor === side) {
      const dur = e.dur ?? 1;
      x = t >= e.t + dur ? e.x2! : e.x! + ((e.x2! - e.x!) * (t - e.t)) / dur;
    }
  }
  return x;
}

export function assertSane(r: BattleResult, a: CombatantSpec, b: CombatantSpec): string[] {
  const errs: string[] = [];
  const ev = r.events;
  if (ev[0]?.type !== 'start') errs.push('first not start');
  if (ev[ev.length - 1]?.type !== 'end') errs.push('last not end');
  if (r.ticks > 1200) errs.push('over 60s');
  const last: Record<string, string> = {};
  for (const e of ev) {
    for (const v of [e.hpA, e.hpB, e.staA, e.staB, e.x, e.x2, e.amount, e.dur]) if (v !== undefined && !Number.isFinite(v)) errs.push(`NaN in ${e.type}`);
    if ((e.hpA ?? 0) < 0 || (e.hpB ?? 0) < 0) errs.push('negative hp');
    if ((e.hpA ?? 0) > a.stats.hp + 1 || (e.hpB ?? 0) > b.stats.hp + 1) errs.push('hp above max');
    if (e.type === 'windup' && (e.dur === undefined || e.dur < 1)) errs.push('windup without dur');
    if (e.type === 'move') {
      for (const x of [e.x!, e.x2!]) if (x < 20 - 1e-6 || x > 175 + 1e-6) errs.push(`move out of bounds ${x}`);
    }
    const key = e.actor;
    if (e.type === 'windup') last[key] = 'windup';
    if (e.type === 'strike') {
      if (last[key] !== 'windup') errs.push(`strike without windup at t=${e.t}`);
      last[key] = 'strike';
    }
  }
  // no crossing / teleporting: sample every tick
  let prevA = 50;
  let prevB = 145;
  for (let t = 0; t <= r.ticks; t++) {
    const xa = positionAt(ev, 'a', t, 50);
    const xb = positionAt(ev, 'b', t, 145);
    if (xa >= xb - 4) errs.push(`fighters overlap at t=${t}: ${xa} ${xb}`);
    if (xa < 20 - 1e-6 || xb > 175 + 1e-6) errs.push('out of bounds');
    if (Math.abs(xa - prevA) > 40 || Math.abs(xb - prevB) > 40) errs.push(`teleport at t=${t}`);
    prevA = xa;
    prevB = xb;
  }
  return errs;
}
