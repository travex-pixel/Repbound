// REPBOUND balance lab: headless, deterministic, seeded. `npm run simulate:balance`.
// Prints a summary, writes docs/BALANCE_REPORT.md and docs/balance/*.json, exits 1 if any tolerance fails.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES, RULES_VERSION } from '../src/core/progression';
import { COMBAT_RULES } from '../src/core/combat/rules';
import { SIM_VERSION } from '../src/core/types';
import { Tolerances, tolerancesTable, mdTable, passes } from './balance/report';
import { HORIZONS, runTraining } from './balance/training';
import { Agg, battleCount, median, runBalanced, runBoss, runEquipment, runFriendly, runSignatures, TACTICS } from './balance/combat';
import { runDemo } from './balance/demo';
import { CHANGES, FINDINGS } from './balance/changes';

if (process.argv.includes('--smoke')) {
  const { runSmoke } = await import('./balance/smoke'); // CI: small deterministic subset, writes nothing
  process.exit(runSmoke() ? 0 : 1);
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const t0 = Date.now();
const T = new Tolerances();
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
const SCALE = process.env.BALANCE_QUICK ? 0.25 : 1; // quick mode is for iteration only; the committed report is a full run
const n = (x: number) => Math.max(1, Math.round(x * SCALE));

// ── A. Training ──
const training = runTraining(T);
const tr = training.results;

// ── B. Combat ──
const boss = runBoss(n(100));
for (const tier of [1, 2, 3] as const) {
  const rows = boss.rows.filter((r) => r.tier === tier);
  const [lo, hi] = tier === 1 ? [0.7, 0.85] : tier === 2 ? [0.45, 0.65] : [0.4, 0.6];
  for (const t of TACTICS) {
    const rr = rows.filter((r) => r.tactic === t);
    T.check('Boss', `boss${tier}-${t}`, `Tier ${tier} (${tier === 1 ? 'L2' : tier === 2 ? 'L6-10' : 'L15-24'} heroes), ${t}: win rate`, mean(rr.map((r) => r.winRate)), lo, hi, '%');
  }
  T.check('Boss', `boss${tier}-median`, `Tier ${tier}: median fight length (s)`, median(boss.secs[tier]), 25, 50, 's');
}

const bal = runBalanced(n(40));
const sigs = runSignatures(n(10));
const archAvg = [...bal.byArch].map(([k, v]) => ({ k, v: v.w / v.n }));
const pairVals = [...bal.pair].map(([k, v]) => ({ k, v: v.w / v.n }));
T.check('Duels', 'pair-min', `Balanced duels: weakest archetype pairing (${pairVals.reduce((a, b) => (b.v < a.v ? b : a)).k.replace('|', ' vs ')})`, Math.min(...pairVals.map((p) => p.v)), 0.35, 0.65, '%');
T.check('Duels', 'pair-max', `Balanced duels: strongest archetype pairing (${pairVals.reduce((a, b) => (b.v > a.v ? b : a)).k.replace('|', ' vs ')})`, Math.max(...pairVals.map((p) => p.v)), 0.35, 0.65, '%');
T.check('Duels', 'arch-max', 'Highest archetype average win rate', Math.max(...archAvg.map((a) => a.v)), 0, 0.6, '%');
T.check('Duels', 'arch-min', 'Lowest archetype average win rate', Math.min(...archAvg.map((a) => a.v)), 0.4, 1, '%');
const tacAvg = [...bal.byTactic].map(([k, v]) => ({ k, v: v.w / v.n }));
T.check('Duels', 'tactic-max', 'Highest tactic average win rate', Math.max(...tacAvg.map((a) => a.v)), 0, 0.58, '%');
T.check('Duels', 'tactic-min', 'Lowest tactic average win rate', Math.min(...tacAvg.map((a) => a.v)), 0.42, 1, '%');
const sigAvg = [...sigs].map(([k, v]) => ({ k, v: v.w / v.n }));
T.check('Duels', 'sig-max', 'Highest signature win rate (no dominant signature)', Math.max(...sigAvg.map((a) => a.v)), 0, 0.6, '%');
T.check('Duels', 'sig-min', 'Lowest signature win rate', Math.min(...sigAvg.map((a) => a.v)), 0.4, 1, '%');
T.check('Duels', 'duel-median', 'Median balanced duel length (s)', median(bal.all.secs), 20, 45, 's');
T.check('Duels', 'crit-share', 'Crit share of damage dealt', bal.all.critDmg / bal.all.dmg, 0.1, 0.3, '%');

const fr = runFriendly([6, 10, 15, 20], n(8));
for (const g of fr.gap.filter((x) => x.level >= 10)) T.check('Friendly', `gap-${g.level}`, `Friendly: level ${g.level + 10} hero beats level ${g.level} hero`, g.rate, 0.8, 0.97, '%');
for (const e of fr.equal) {
  const vals = Object.values(e.byProfile);
  T.check('Friendly', `mirror-${e.level}`, `Equal level ${e.level}, identical heroes: left-hand seat wins`, e.mirror, 0.45, 0.55, '%');
  // A single (profile, level) cell is one discrete pair of heroes whose ability unlocks land a level apart, so it swings by
  // ten points with any constant; the per-profile average across levels is the stable measure, cells only need to avoid a rout.
  T.check('Friendly', `equal-min-${e.level}`, `Equal level ${e.level}: weakest single profile vs the rest`, Math.min(...vals), 0.3, 0.7, '%');
  T.check('Friendly', `equal-max-${e.level}`, `Equal level ${e.level}: strongest single profile vs the rest`, Math.max(...vals), 0.3, 0.7, '%');
}
const profNames = Object.keys(fr.equal[0].byProfile);
const profAvg = profNames.map((p) => ({ p, v: mean(fr.equal.map((e) => e.byProfile[p])) }));
T.check('Friendly', 'equal-avg-min', `Equal level (6 to 20): weakest profile's average vs the rest (${profAvg.reduce((a, b) => (b.v < a.v ? b : a)).p})`, Math.min(...profAvg.map((x) => x.v)), 0.4, 0.6, '%');
T.check('Friendly', 'equal-avg-max', `Equal level (6 to 20): strongest profile's average vs the rest (${profAvg.reduce((a, b) => (b.v > a.v ? b : a)).p})`, Math.max(...profAvg.map((x) => x.v)), 0.4, 0.6, '%');
const gear = runEquipment(20, n(20));
T.check('Equipment', 'gear', 'Best-in-slot vs starter kit at equal attributes (level 20)', mean(gear.map((g) => g.rate)), 0.55, 0.75, '%');

// ── C. Demo profiles ──
const demo = runDemo(T);

// ── Output ──
const seconds = (Date.now() - t0) / 1000;
const failed = T.failed;
const fmtRates = [...bal.rates].map(([id, v]) => [id, pct(v.dodge / v.strikes), pct(v.block / v.strikes), pct(v.counter / v.strikes), pct(v.winded / v.fights)]);
const bossTable = (tier: number) => {
  const rows = boss.rows.filter((r) => r.tier === tier);
  const heroes = [...new Set(rows.map((r) => r.hero))];
  return mdTable(['Hero', ...TACTICS, 'median s'], heroes.map((h) => {
    const rr = rows.filter((r) => r.hero === h);
    return [h, ...TACTICS.map((t) => pct(rr.find((r) => r.tactic === t)!.winRate)), median(rr.map((r) => r.medianSec)).toFixed(1)];
  }));
};
const ids = bal.kits.map((k) => k.id);
const pairTable = mdTable(['row beats col', ...ids], ids.map((a) => [a, ...ids.map((b) => (a === b ? '-' : pct(bal.pair.get(`${a}|${b}`)!.w / bal.pair.get(`${a}|${b}`)!.n)))]));
const snapRow = (id: string) => {
  const r = tr[id];
  return [r.label, ...HORIZONS.map((h) => `L${r.snaps[h].level} ${['Nov', 'Tra', 'For', 'Asc'][r.snaps[h].stage]} ${r.snaps[h].topRating}`), r.snaps[365].archetype,
    `${r.stageDays[1] ?? '-'} / ${r.stageDays[2] ?? '-'} / ${r.stageDays[3] ?? '-'}`, Math.round(r.snaps[365].xpPerSession), r.tierDays.slice(0, 9).join(' ') || '-'];
};
const detail = (id: string) => {
  const s = tr[id].snaps[365];
  const m = s.morphology;
  return [tr[id].label, `${s.familyTier.iron}/${s.familyTier.gale}/${s.familyTier.flow}`, `arm ${m.armMass.toFixed(2)} chest ${m.chestMass.toFixed(2)} leg ${m.legMass.toFixed(2)} lean ${m.leanness.toFixed(2)} post ${m.posture.toFixed(2)}`, s.itemUnlocks, Object.values(s.attributes).map((x) => Math.round(x)).join('/')];
};

const md = `# REPBOUND balance report

Generated by \`npm run simulate:balance\` (headless, deterministic, seeded; ${battleCount().toLocaleString('en-AU')} battles, ${seconds.toFixed(1)} s).
Rules ${RULES_VERSION}, sim ${SIM_VERSION}. Raw numbers: \`docs/balance/*.json\`. Do not edit by hand: re-run the lab.

## What was tested

- **Training** (\`scripts/balance/gen.ts\`): ${Object.keys(tr).length} deterministic profiles over 7, 30, 90 and 365 days through the real progression engine: beginner, strength athlete, bodybuilder, runner, racket player, bodyweight athlete, balanced hybrid, three two-family hybrids, returner, recovery weeks and its same-volume control, excessive volume, trivial spammer, duplicate logging.
- **Boss**: Anvilheart tiers 1 to 3 against heroes built from those profiles on the day they reach the target level (real attributes, earned items, a loadout per archetype), every tactic.
- **Balanced duels**: seven archetypes, every ordered pairing, 3 x 3 tactic pairs, with the balanced normalisation (equal attribute total, level 15, standard kit). A signature sweep puts each signature on every archetype body.
- **Friendly duels**: actual power: level gaps and equal levels across seven profiles; best-in-slot against the starter kit at equal attributes.
- **Demo profiles**: the five generated histories.

## TOLERANCES

${failed.length === 0 ? 'All lines PASS.' : `**${failed.length} line(s) FAIL.**`}

${tolerancesTable(T.list)}

## Training results

Cells: level, stage, top rating (best of six attributes). Stage days: first day Trained / Forged / Ascendant within 365 days (day 0 is the first day).

${mdTable(['Profile', '7 d', '30 d', '90 d', '365 d', 'Archetype 365 d', 'Stage days T/F/A', 'XP per paid session', 'Ability unlocks (cadence)'], Object.keys(tr).map(snapRow))}

Family tiers (iron/gale/flow), morphology, items unlocked and attribute ratings (power/fortitude/agility/endurance/dexterity/mastery) at 365 days:

${mdTable(['Profile', 'Tiers', 'Morphology', 'Items', 'Ratings'], Object.keys(tr).map(detail))}

Rekindle: ${training.extras.rekindle.returns} returns after 3+ weeks off; the first three sessions back earn ${training.extras.rekindle.ratio.toFixed(2)}x the next three. Duplicates: ${training.extras.duplicates.dupLines} of ${training.extras.duplicates.logged} logged entries were flagged as copies and earned nothing; total XP equals the single-logging athlete.

## Boss results (win rate by tactic)

Tier 1 (Dormant), level 2 heroes:

${bossTable(1)}

Tier 2 (Awakened), level 6 to 10 heroes:

${bossTable(2)}

Tier 3 (Unbound), level 15 to 24 heroes:

${bossTable(3)}

## Balanced duel results

Row archetype's score against the column archetype (both seatings, all tactic pairs):

${pairTable}

Archetype average: ${archAvg.map((a) => `${a.k} ${pct(a.v)}`).join(', ')}.
Tactic average: ${tacAvg.map((a) => `${a.k} ${pct(a.v)}`).join(', ')}.
Signature average: ${sigAvg.map((a) => `${a.k} ${pct(a.v)}`).join(', ')}.

Per-archetype defence rates (share of incoming strikes) and winded frequency (share of that archetype's fights with at least one Winded spell):

${mdTable(['Archetype', 'Dodge', 'Block', 'Counter', 'Winded'], fmtRates)}

Median duel ${median(bal.all.secs).toFixed(1)} s; ${pct(bal.all.windedFights / bal.all.n)} of duels had at least one Winded spell.

## Friendly duels and equipment

${mdTable(['Level gap of 10', 'Higher level wins', 'Battles'], fr.gap.map((g) => [`L${g.level + 10} vs L${g.level}`, pct(g.rate), g.n]))}

${mdTable(['Equal level', ...profNames, 'Mirror (seat bias)'], [...fr.equal.map((e) => [`L${e.level}`, ...Object.values(e.byProfile).map(pct), pct(e.mirror)]), ['Average', ...profAvg.map((x) => pct(x.v)), '-']])}

Best-in-slot vs starter kit, level 20: ${gear.map((g) => `${g.profile} ${pct(g.rate)}`).join(', ')}.

## Demo profiles

${mdTable(['Profile', 'Level', 'Stage', 'Archetype', 'Sessions', 'Iron / gale / flow share'], demo.map((d) => [d.id, d.level, d.stage, d.archetype, d.sessions, `${d.share.iron.toFixed(2)} / ${d.share.gale.toFixed(2)} / ${d.share.flow.toFixed(2)}`]))}

## What the lab found

${FINDINGS.map((f) => `- ${f}`).join('\n')}

## Changes

Every constant moved, before to after, with the reason. Rules and sim versions were not bumped: nothing has shipped, so no saved data has the old meaning.

${CHANGES}
`;

mkdirSync(resolve(ROOT, 'docs/balance'), { recursive: true });
writeFileSync(resolve(ROOT, 'docs/BALANCE_REPORT.md'), md);
const J = (name: string, data: unknown) => writeFileSync(resolve(ROOT, 'docs/balance', name), JSON.stringify(data, null, 1) + '\n');
J('training.json', { results: training.results, extras: training.extras });
J('boss.json', { rows: boss.rows, medianSec: Object.fromEntries([1, 2, 3].map((t) => [t, median(boss.secs[t])])) });
J('duels.json', {
  pairs: Object.fromEntries([...bal.pair].map(([k, v]) => [k, v.w / v.n])), archetypes: Object.fromEntries(archAvg.map((a) => [a.k, a.v])),
  tactics: Object.fromEntries(tacAvg.map((a) => [a.k, a.v])), signatures: Object.fromEntries(sigAvg.map((a) => [a.k, a.v])),
  rates: Object.fromEntries([...bal.rates].map(([k, v]) => [k, { dodge: v.dodge / v.strikes, block: v.block / v.strikes, counter: v.counter / v.strikes, windedFights: v.winded / v.fights }])),
  medianSec: median(bal.all.secs), critShare: bal.all.critDmg / bal.all.dmg,
});
J('friendly.json', { gap: fr.gap, equal: fr.equal, equipment: gear });
J('demo.json', demo);
J('tolerances.json', T.list.map((t) => ({ ...t, pass: passes(t) })));
J('rules-snapshot.json', { rulesVersion: RULES_VERSION, simVersion: SIM_VERSION, progression: RULES, combat: COMBAT_RULES });

console.log(`balance lab: ${battleCount().toLocaleString('en-AU')} battles, ${seconds.toFixed(1)} s, ${T.list.length - failed.length}/${T.list.length} tolerances pass`);
for (const f of failed) console.log(`  FAIL ${f.group}: ${f.label} = ${f.value} (target ${f.lo} to ${f.hi})`);
process.exit(failed.length ? 1 : 0);
