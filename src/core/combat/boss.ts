// Anvilheart, the Hollow Guardian: phases and move set (docs/GAME_DESIGN.md "Boss").
import type { Rng } from '../rng';
import { COMBAT_RULES as R } from './rules';
import type { Plan } from './plan';

export const BOSS_ID = 'anvilheart';
export const BOSS_MOVE_NAMES: ReadonlyMap<string, string> = new Map([
  ['hammerfall', 'Hammerfall'], ['sweep', 'Sweep'], ['runebolt', 'Runebolt'],
  ['forgequake', 'Forgequake'], ['barrage', 'Barrage'],
]);

export function bossPhaseForHp(frac: number): 1 | 2 | 3 {
  if (frac < R.boss.phase3At) return 3;
  if (frac < R.boss.phase2At) return 2;
  return 1;
}

const base = (): Plan => ({
  move: '', kind: 'boss', hits: [1], windup: 1, hitWindupTicks: 6, recover: 0.5, stamina: 0, heavy: false,
  ignoreDef: 0, unblockable: false, noDodge: false, noCounter: false,
  reach: R.bossRange, hitReach: R.bossRange + R.hitReachSlack, knock: 0,
});

export function bossPlan(move: 'hammerfall' | 'sweep' | 'runebolt' | 'forgequake' | 'barrage'): Plan {
  const B = R.boss;
  switch (move) {
    case 'hammerfall':
      return { ...base(), move: 'boss.hammerfall', hits: [B.hammerfall.power], windup: B.hammerfall.windup, recover: B.hammerfall.recover, heavy: true, knock: 12 };
    case 'sweep':
      return { ...base(), move: 'boss.sweep', hits: [B.sweep.power], windup: B.sweep.windup, recover: B.sweep.recover, knock: 4 };
    case 'runebolt':
      return { ...base(), move: 'boss.runebolt', hits: [B.runebolt.power], windup: B.runebolt.windup, recover: B.runebolt.recover, reach: 150, hitReach: 200 };
    case 'forgequake':
      return { ...base(), move: 'boss.forgequake', hits: [B.forgequake.power], windup: B.forgequake.windup, recover: B.forgequake.recover, heavy: true, unblockable: true, reach: B.forgequake.reach, hitReach: B.forgequake.reach + R.hitReachSlack, knock: 8 };
    case 'barrage':
      return { ...base(), move: 'boss.barrage', hits: Array(B.barrage.hits).fill(B.barrage.power), windup: B.barrage.windup, hitWindupTicks: B.barrage.hitWindupTicks, recover: B.barrage.recover, lungeGap: R.bossRange - R.approachSlack, knock: 3 };
  }
}

export type BossChoice = { plan: Plan } | { approach: true } | { wait: true };

/** Choose the boss's next action. `dist` is the current gap to the hero. */
export function chooseBossAction(phase: 1 | 2 | 3, dist: number, runeReady: boolean, rng: Rng): BossChoice {
  const B = R.boss;
  if (dist > R.bossRange) {
    if (runeReady && rng.chance(B.runebolt.chance)) return { plan: bossPlan('runebolt') };
    return { approach: true };
  }
  const opts: { w: number; plan?: Plan }[] = [
    { w: B.weights.hammerfall, plan: bossPlan('hammerfall') },
    { w: B.weights.sweep, plan: bossPlan('sweep') },
  ];
  if (phase >= 2) opts.push({ w: B.weights.forgequake, plan: bossPlan('forgequake') });
  if (phase >= 3) opts.push({ w: B.weights.barrage, plan: bossPlan('barrage') });
  opts.push({ w: B.weights.wait });
  const total = opts.reduce((s, o) => s + o.w, 0);
  let roll = rng.next() * total;
  for (const o of opts) {
    roll -= o.w;
    if (roll < 0) return o.plan ? { plan: o.plan } : { wait: true };
  }
  return { wait: true };
}
