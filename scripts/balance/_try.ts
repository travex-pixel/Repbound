import { COMBAT_RULES } from '../../src/core/combat/rules';
for (const kv of (process.env.OV ?? '').split(',').filter(Boolean)) {
  const [path, v] = kv.split('=');
  const keys = path.split('.');
  let o: any = COMBAT_RULES;
  for (const k of keys.slice(0, -1)) o = o[k];
  o[keys[keys.length - 1]] = +v;
}
import { runBoss, runBalanced, runSignatures, runFriendly, runEquipment, battleCount, median } from './combat';
const only = (process.env.ONLY ?? 'boss,bal,sig,fr,eq').split(',');
const t0 = Date.now();
const lap = (n: string) => console.log(n, ((Date.now() - t0) / 1000).toFixed(1) + 's', battleCount());
const f = (x: number) => (x * 100).toFixed(0);
if (only.includes('boss')) {
  const b = runBoss(+(process.env.N ?? 40));
  for (const tier of [1, 2, 3]) {
    const rows = b.rows.filter((r) => r.tier === tier);
    console.log('tier', tier, ['aggressive', 'measured', 'defensive'].map((t) => { const rr = rows.filter((r) => r.tactic === t); return t.slice(0,3)+' '+f(rr.reduce((s, r) => s + r.winRate, 0) / rr.length)+' ['+f(Math.min(...rr.map(r=>r.winRate)))+'-'+f(Math.max(...rr.map(r=>r.winRate)))+']'; }).join('  '), ' median s', median(b.secs[tier]).toFixed(1));
    if (process.env.V) for (const r of rows) console.log('   ', r.hero, r.tactic, r.winRate.toFixed(2), r.medianSec);
  }
  lap('boss');
}
if (only.includes('bal')) {
  const r = runBalanced(+(process.env.NB ?? 12));
  console.log('kits', r.kits.map((k) => k.id + '=' + k.archetype).join(' '));
  const ids = r.kits.map((k) => k.id);
  console.log('pairs (row vs col, row score %)');
  console.log(' '.repeat(10) + ids.map((i) => i.slice(0, 9).padStart(10)).join(''));
  for (const a of ids) console.log(a.padEnd(10) + ids.map((b) => (a === b ? '-' : f(r.pair.get(`${a}|${b}`)!.w / r.pair.get(`${a}|${b}`)!.n)).padStart(10)).join(''));
  console.log('arch avg', [...r.byArch].map(([k, v]) => k + ' ' + f(v.w / v.n)).join(', '));
  console.log('tactic avg', [...r.byTactic].map(([k, v]) => k + ' ' + f(v.w / v.n)).join(', '));
  console.log('median s', median(r.all.secs).toFixed(1), 'crit share', f(r.all.critDmg / r.all.dmg), 'winded fights', f(r.all.windedFights / r.all.n), 'timeouts?', r.all.secs.filter((s) => s >= 59.9).length);
  console.log('rates', [...r.rates].map(([k, v]) => `${k}: dodge ${f(v.dodge / v.strikes)} blk ${f(v.block / v.strikes)} ctr ${f(v.counter / v.strikes)}`).join(' | '));
  lap('bal');
}
if (only.includes('sig')) { const s = runSignatures(+(process.env.NS ?? 4)); console.log('sig', [...s].map(([k, v]) => k + ' ' + f(v.w / v.n)).join(', ')); lap('sig'); }
if (only.includes('fr')) {
  const r = runFriendly([6, 10, 15, 20], +(process.env.NF ?? 3));
  console.log('gap10', r.gap.map((g) => `L${g.level}→${g.level + 10}: ${f(g.rate)}`).join('  '));
  for (const e of r.equal) console.log('equal L' + e.level, f(e.mean), Object.entries(e.byProfile).map(([k, v]) => k + ' ' + f(v)).join(', '));
  lap('fr');
}
if (only.includes('eq')) { const r = runEquipment(20, +(process.env.NE ?? 6)); console.log('gear', r.map((x) => x.profile + ' ' + f(x.rate)).join(', ')); lap('eq'); }
