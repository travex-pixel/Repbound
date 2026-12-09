import { runBattle } from './sim';
import type { BattleSetup } from '../types';
import { SIM_TICK_HZ } from '../types';

/** Win rate of side `a` (draws count as losses) and mean battle length in seconds, over the given seeds. */
export function forecast(setup: Omit<BattleSetup, 'seed'>, seeds: readonly number[]): { winRate: number; avgSeconds: number } {
  if (seeds.length === 0) return { winRate: 0, avgSeconds: 0 };
  let wins = 0;
  let ticks = 0;
  for (const seed of seeds) {
    const r = runBattle({ ...setup, seed });
    if (r.winner === 'a') wins++;
    ticks += r.ticks;
  }
  return { winRate: wins / seeds.length, avgSeconds: ticks / seeds.length / SIM_TICK_HZ };
}
