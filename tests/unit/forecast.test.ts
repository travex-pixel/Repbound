import { describe, expect, it } from 'vitest';
import { forecast } from '../../src/core/combat/forecast';
import { runBattle } from '../../src/core/combat/sim';
import { bossCombatant } from '../../src/core/combat/stats';
import { SIM_VERSION } from '../../src/core/types';
import { attrs, hero, setupOf } from './combat-helpers';

describe('forecast', () => {
  const lo = { abilities: [], tactic: 'measured' as const };
  const a = hero('A', attrs(8, 6), 2, lo);
  const boss = bossCombatant('anvilheart', 1);
  const { seed: _s, ...base } = setupOf(a, boss, 0, 'boss');
  const seeds = Array.from({ length: 40 }, (_, i) => i);

  it('matches the battles it runs and is deterministic', () => {
    const f = forecast(base, seeds);
    let wins = 0;
    let ticks = 0;
    for (const seed of seeds) {
      const r = runBattle({ ...base, seed, simVersion: SIM_VERSION });
      if (r.winner === 'a') wins++;
      ticks += r.ticks;
    }
    expect(f.winRate).toBeCloseTo(wins / seeds.length, 10);
    expect(f.avgSeconds).toBeCloseTo(ticks / seeds.length / 20, 10);
    expect(forecast(base, seeds)).toEqual(f);
  });
  it('handles no seeds', () => {
    expect(forecast(base, [])).toEqual({ winRate: 0, avgSeconds: 0 });
  });
  it('a far stronger hero forecasts a higher win rate', () => {
    const strong = hero('S', attrs(60, 50, 40, 40, 40, 30), 20, lo);
    expect(forecast({ ...base, a: strong }, seeds).winRate).toBeGreaterThan(forecast(base, seeds).winRate);
  });
});
