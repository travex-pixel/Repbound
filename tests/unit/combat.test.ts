import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { ATTRIBUTES, SIM_TICK_HZ } from '../../src/core/types';
import type { Loadout } from '../../src/core/types';
import { runBattle } from '../../src/core/combat/sim';
import { heroCombatStats, normaliseAttributes, normaliseForBalanced } from '../../src/core/combat/stats';
import { computeDamage, defenceMultiplier } from '../../src/core/combat/damage';
import { COMBAT_RULES } from '../../src/core/combat/rules';
import { ACTIVES, SIGNATURES, TACTICS, assertSane, attrs, hero, randomHero, setupOf } from './combat-helpers';

describe('combat stats and damage', () => {
  it('applies the design formulas and item bonuses', () => {
    const s = heroCombatStats({ attributes: attrs(10, 10, 10, 10, 10, 10), level: 5 }, []);
    const S = COMBAT_RULES.stats; // the formulas are the design; the coefficients are tuned in rules.ts
    expect(s.hp).toBe(Math.round(S.hp.base + 10 * S.hp.fortitude + 10 * S.hp.endurance + 5 * S.hp.level));
    expect(s.atk).toBeCloseTo(S.atk.base + 10 * S.atk.power + 10 * S.atk.dexterity + 5 * S.atk.level, 1);
    expect(s.def).toBeCloseTo(S.def.base + 10 * S.def.fortitude, 1);
    const withItem = heroCombatStats({ attributes: attrs(10, 10, 10, 10, 10, 10), level: 5 }, [
      { id: 'x', name: 'x', slot: 'arms', rarity: 'common', stats: { hp: 10, atk: 2, def: 1 }, description: '', layers: [], unlock: { kind: 'starter' } },
    ]);
    expect(withItem.hp).toBe(s.hp + 10);
    expect(withItem.atk).toBeCloseTo(s.atk + 2, 5);
    expect(withItem.def).toBeCloseTo(s.def + 1, 5);
  });
  it('caps crit and dodge', () => {
    const s = heroCombatStats({ attributes: attrs(0, 0, 100, 0, 100, 100), level: 1 }, []);
    expect(s.crit).toBeLessThanOrEqual(0.45);
    expect(s.dodge).toBeLessThanOrEqual(0.45);
  });
  it('defence multiplier is floored and damage is at least 1', () => {
    expect(defenceMultiplier(COMBAT_RULES.damage.defK)).toBeCloseTo(0.5, 5);
    expect(defenceMultiplier(10000)).toBe(0.15);
    expect(computeDamage({ attack: 0.1, power: 1, critChance: 0, critMult: 1.5, targetDefence: 500 }, new Rng(1)).amount).toBe(1);
  });
  it('balanced normalisation equalises attribute totals and keeps proportions', () => {
    const a = attrs(80, 10, 5, 60, 20, 3);
    const b = attrs(5, 5, 5, 5, 5, 5);
    const na = normaliseAttributes(a);
    const nb = normaliseAttributes(b);
    const sum = (x: typeof na) => ATTRIBUTES.reduce((s, k) => s + x[k], 0);
    expect(sum(na)).toBeCloseTo(240, 0);
    expect(sum(nb)).toBeCloseTo(240, 0);
    expect(na.power / na.fortitude).toBeCloseTo(8, 0);
    const lo: Loadout = { abilities: [], tactic: 'measured' };
    const specA = normaliseForBalanced(hero('A', a, 40, lo), a, 40);
    const specB = normaliseForBalanced(hero('B', b, 1, lo), b, 1);
    const kit = { id: 'kit', name: 'kit', slot: 'arms' as const, rarity: 'common' as const, stats: COMBAT_RULES.balanced.kit, description: '', layers: [], unlock: { kind: 'starter' as const } };
    expect(specA.stats).toEqual(heroCombatStats({ attributes: na, level: 15 }, [kit]));
    expect(specB.stats).toEqual(heroCombatStats({ attributes: nb, level: 15 }, [kit]));
  });
});

describe('runBattle', () => {
  const lo: Loadout = { abilities: ['ember-cleave', 'riposte'], signature: 'forgefall', tactic: 'measured' };
  const A = hero('A', attrs(30, 20, 20, 20, 20, 10), 10, lo);
  const B = hero('B', attrs(25, 25, 25, 15, 20, 10), 10, { ...lo, signature: 'tempest-rush', tactic: 'aggressive' }, 'rival');

  it('is deterministic: same setup, deep-equal result', () => {
    expect(runBattle(setupOf(A, B, 123))).toEqual(runBattle(setupOf(A, B, 123)));
  });
  it('a different seed gives different events', () => {
    expect(JSON.stringify(runBattle(setupOf(A, B, 1)).events)).not.toBe(JSON.stringify(runBattle(setupOf(A, B, 2)).events));
  });

  it('500 random fights are sane: bounded, no NaN, no crossing, windup before strike', () => {
    const rng = new Rng(2026);
    const fired = new Set<string>();
    const tactics = new Set<string>();
    let totalTicks = 0;
    for (let i = 0; i < 500; i++) {
      const loA: Loadout = {
        abilities: [ACTIVES[i % ACTIVES.length]!, ACTIVES[(i * 3 + 1) % ACTIVES.length]!],
        signature: SIGNATURES[i % SIGNATURES.length],
        tactic: TACTICS[i % 3]!,
      };
      const a = randomHero(rng, 'hero', loA);
      const b = randomHero(rng, 'rival');
      tactics.add(a.loadout.tactic).add(b.loadout.tactic);
      const r = runBattle(setupOf(a, b, 1000 + i));
      const errs = assertSane(r, a, b);
      expect(errs, `fight ${i}: ${errs.slice(0, 3).join('; ')}`).toEqual([]);
      totalTicks += r.ticks;
      for (const e of r.events) if ((e.type === 'ability' || e.type === 'signature') && e.move) fired.add(e.move.split('.')[1]!);
    }
    for (const id of [...ACTIVES, ...SIGNATURES]) expect(fired.has(id), `ability never fired: ${id}`).toBe(true);
    expect(tactics.size).toBe(3);
    // eslint-disable-next-line no-console
    console.log(`hero-vs-hero avg length over 500 random fights: ${(totalTicks / 500 / SIM_TICK_HZ).toFixed(1)} s`);
  });

  it('ends with ko + end when someone falls, and emits start first', () => {
    const r = runBattle(setupOf(A, B, 5));
    expect(r.events[0]!.type).toBe('start');
    const n = r.events.length;
    if (r.ticks < 1200) {
      expect(r.events[n - 2]!.type).toBe('ko');
      expect(r.events[n - 1]!.type).toBe('end');
    }
  });

  it('lotus-cascade cannot be dodged', () => {
    const lotus: Loadout = { abilities: [], signature: 'lotus-cascade', tactic: 'aggressive' };
    const dodger = hero('D', attrs(5, 5, 90, 5, 5, 5), 10, { abilities: [], tactic: 'defensive' }, 'rival');
    let strikes = 0;
    for (let s = 0; s < 40; s++) {
      const r = runBattle(setupOf(hero('L', attrs(40, 10, 10, 40, 10, 40), 10, lotus), dodger, s));
      for (let i = 0; i < r.events.length; i++) {
        const e = r.events[i]!;
        if (e.type === 'strike' && e.move === 'signature.lotus-cascade' && e.text !== 'miss') {
          strikes++;
          expect(r.events.slice(i + 1).find((x) => x.t === e.t && x.type === 'dodge' && x.move === 'signature.lotus-cascade')).toBeUndefined();
        }
      }
    }
    expect(strikes).toBeGreaterThan(0);
  });
});
