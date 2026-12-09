// `--smoke`: a few-second deterministic subset for CI. Nothing is written to docs/. Returns true when all hold.
import { computeProgress } from '../../src/core/progression';
import { generate, START_MS, type TrainingProfileId } from './gen';
import { median, runBalanced, runBoss } from './combat';
import { Tolerances, passes } from './report';

const dayOf = (iso: string) => Math.floor((Date.parse(iso) - START_MS) / 86_400_000);

function training(T: Tolerances) {
  const out: Record<string, unknown> = {};
  const xp: Record<string, number> = {};
  for (const id of ['beginner', 'athlete', 'excessive', 'spammer', 'duplicates'] as TrainingProfileId[]) {
    const full = generate(id, 30);
    for (const days of [7, 30]) {
      const p = computeProgress(full.filter((w) => dayOf(w.performedAt) < days));
      out[`${id}@${days}`] = { level: p.level, stage: p.stage, xp: p.forgeXp, arch: p.archetype.id, attrs: p.attributes };
      if (days === 30) xp[id] = p.forgeXp;
    }
  }
  const at = (id: string, d: number) => (out[`${id}@${d}`] as { level: number; stage: number });
  T.check('Smoke', 'beginner-30', 'Beginner is Trained (stage 1) by day 30', at('beginner', 30).stage, 1, 1);
  T.check('Smoke', 'athlete-30', 'Athlete is Trained, not yet Forged, at day 30', at('athlete', 30).stage, 1, 1);
  T.check('Smoke', 'levels-grow', 'Athlete level at 30 d exceeds 7 d', at('athlete', 30).level - at('athlete', 7).level, 1, 99);
  T.check('Smoke', 'excessive', 'Excessive XP / athlete XP at 30 d', xp.excessive / xp.athlete, 0, 1.35);
  T.check('Smoke', 'spam', 'Spammer XP', xp.spammer, 0, 0);
  T.check('Smoke', 'dup', 'Duplicates add no XP', xp.duplicates - xp.athlete, 0, 0);
  return out;
}

function combat(T: Tolerances) {
  const bal = runBalanced(2);
  const boss = runBoss(3);
  T.check('Smoke', 'duel-median', 'Median balanced duel (s)', median(bal.all.secs), 20, 45, 's');
  T.check('Smoke', 'crit-share', 'Crit share of damage', bal.all.critDmg / bal.all.dmg, 0.1, 0.3, '%');
  T.check('Smoke', 'all-finish', 'Every duel has a result (draws share)', bal.all.draws / bal.all.n, 0, 0.02, '%');
  for (const tier of [1, 2, 3]) T.check('Smoke', `boss${tier}-median`, `Tier ${tier} median fight (s)`, median(boss.secs[tier]), 25, 50, 's');
  return { pairs: [...bal.pair].map(([k, v]) => [k, v.w, v.n]), boss: boss.rows.map((r) => [r.hero, r.tactic, r.winRate, r.medianSec]) };
}

export function runSmoke(): boolean {
  const t0 = Date.now();
  const once = () => {
    const T = new Tolerances();
    const data = { training: training(T), combat: combat(T) };
    return { T, json: JSON.stringify(data) };
  };
  const a = once();
  const b = once();
  const deterministic = a.json === b.json;
  const failed = a.T.failed;
  console.log(`balance smoke: ${a.T.list.length - failed.length}/${a.T.list.length} invariants hold, deterministic across two runs: ${deterministic}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const f of failed) console.log(`  FAIL ${f.label} = ${f.value} (target ${f.lo} to ${f.hi})`);
  void passes;
  return failed.length === 0 && deterministic;
}
