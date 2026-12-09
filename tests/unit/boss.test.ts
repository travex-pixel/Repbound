import { describe, expect, it } from 'vitest';
import type { Loadout } from '../../src/core/types';
import { bossCombatant } from '../../src/core/combat/stats';
import { runBattle } from '../../src/core/combat/sim';
import { assertSane, attrs, hero, setupOf } from './combat-helpers';

const lo: Loadout = { abilities: ['forge-strike'], signature: 'forge-strike', tactic: 'measured' };
const lvl2 = () => hero('Hero', attrs(8, 6, 4, 4, 4, 4), 2, lo);
const strong = () => hero('Hero', attrs(60, 50, 40, 40, 40, 30), 20, lo);

describe('boss Anvilheart', () => {
  it('builds tiered specs and rejects unknown ids', () => {
    expect(bossCombatant('anvilheart', 1).stats.hp).toBeLessThan(bossCombatant('anvilheart', 3).stats.hp);
    expect(bossCombatant('anvilheart', 2).kind).toBe('boss');
    expect(() => bossCombatant('nope', 1)).toThrow();
  });

  it('fights are sane, boss windups are telegraphs, phase events come in order 2 then 3', () => {
    let sawPhase3 = false;
    const moves = new Set<string>();
    for (let seed = 0; seed < 150; seed++) {
      const boss = bossCombatant('anvilheart', 2);
      const h = seed % 2 ? strong() : lvl2();
      const r = runBattle(setupOf(h, boss, seed, 'boss'));
      expect(assertSane(r, h, boss), `seed ${seed}`).toEqual([]);
      const phases = r.events.filter((e) => e.type === 'phase').map((e) => e.phase);
      expect(phases).toEqual(phases.length === 2 ? [2, 3] : phases.length === 1 ? [2] : []);
      if (phases.length === 2) sawPhase3 = true;
      let prevPhase = 1;
      for (const e of r.events) {
        if (e.actor === 'b' && e.type === 'windup') {
          expect(e.move!.startsWith('boss.')).toBe(true);
          expect(e.dur).toBeGreaterThan(0);
          moves.add(e.move!);
          if (e.move === 'boss.forgequake') expect(prevPhase).toBeGreaterThanOrEqual(2);
          if (e.move === 'boss.barrage') expect(prevPhase).toBe(3);
        }
        if (e.type === 'phase') prevPhase = e.phase!;
        // bosses do not dodge or block
        if (e.actor === 'b') expect(e.type === 'dodge' || e.type === 'block').toBe(false);
      }
    }
    expect(sawPhase3).toBe(true);
    for (const m of ['boss.hammerfall', 'boss.sweep', 'boss.runebolt', 'boss.forgequake', 'boss.barrage']) expect(moves.has(m), m).toBe(true);
  });

  it('forgequake is never blocked; boss is staggered only by heavy hits in phase 2 or later', () => {
    for (let seed = 0; seed < 100; seed++) {
      const h = strong();
      const r = runBattle(setupOf(h, bossCombatant('anvilheart', 2), seed, 'boss'));
      let phase = 1;
      for (const e of r.events) {
        if (e.type === 'phase') phase = e.phase!;
        if (e.type === 'block') expect(e.move).not.toBe('boss.forgequake');
        if (e.type === 'stagger' && e.actor === 'b') expect(phase).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('level-2 hero vs tier 1: win rate sits in a wide sanity band (balance lab tunes it)', () => {
    const N = 300;
    let wins = 0;
    let ticks = 0;
    for (let seed = 0; seed < N; seed++) {
      const r = runBattle(setupOf(lvl2(), bossCombatant('anvilheart', 1), seed, 'boss'));
      if (r.winner === 'a') wins++;
      ticks += r.ticks;
    }
    const rate = wins / N;
    // eslint-disable-next-line no-console
    console.log(`tier-1 win rate (L2 hero, forge strike, measured, ${N} seeds): ${(rate * 100).toFixed(1)}%, avg ${(ticks / N / 20).toFixed(1)} s`);
    expect(rate).toBeGreaterThanOrEqual(0.2);
    expect(rate).toBeLessThanOrEqual(0.98);
  });
});
