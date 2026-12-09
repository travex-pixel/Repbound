// CI guard for the balance-lab smoke run. Exits 0 with a clear note when the lab (or its --smoke mode)
// does not exist yet; runs `npm run simulate:balance -- --smoke` once it does. The full lab runs weekly.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const lab = 'scripts/simulate-balance.ts';
if (!existsSync(lab)) {
  console.log(`sim-smoke: SKIPPED (${lab} not present; the balance lab has not landed). Exit 0 by design.`);
  process.exit(0);
}
if (!readFileSync(lab, 'utf8').includes('--smoke')) {
  console.log('sim-smoke: SKIPPED (the lab has no --smoke mode; refusing to run the full lab on every commit). Exit 0 by design.');
  process.exit(0);
}
const r = spawnSync('npm', ['run', 'simulate:balance', '--', '--smoke'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
