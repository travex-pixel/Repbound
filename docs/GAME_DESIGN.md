# REPBOUND — game design (v1 rules)

> Historical Classic reference. For current Athlete scope and navigation, see [AGENTS.md](../AGENTS.md).

The tunable numbers below are the **starting** values; the balance lab (`npm run simulate:balance`)
tunes them and `docs/BALANCE_REPORT.md` records every change. Code constants live in one file per
module (`src/core/progression/rules.ts`, `src/core/combat/rules.ts`) and carry a version number.

## World

Every person carries a dormant **inner forge**. Effort in the real world stokes it; the forge shapes the
hero you become. You start as an ordinary adventurer with a bedroll and a campfire at the edge of the
**Emberwilds**. Places: **The Hearth** (your sanctuary), **The Forge** (where effort becomes change),
**The Proving Ring** (arena: rivals and bosses), **The Emberwilds** (where the first boss waits).
First boss: **Anvilheart, the Hollow Guardian** — a training construct the old forge-wardens built to test
heroes, abandoned and cracked, its core still burning.

Lore lives in item descriptions, titles and sanctuary details. No campaign text walls.

## Loop

Train → Log → Forge → Evolve → Battle → Return. Logging takes < 20 s for a template. The Forge
sequence is ≤ 4 s for an ordinary workout (skippable with one tap), longer only for milestones
(level-up 2 s extra, stage evolution 6 s, all skippable).

## Effort

For each workout, **raw minutes** `m`:
- default `durationMin`;
- strength/bodyweight with exercises: `max(durationMin, 2.5 × totalSets)`;
- run/walk/cycle/swim with distance but tiny duration: `max(durationMin, distance × pace)` where pace min/km
  is run 6, walk 11, cycle 2.5, swim 25 (protects against unit mistakes, never inflates honest logs).

**Intensity** `I = 0.5 + 0.1 × rpe` (rpe default 6 → 1.1; clamp rpe 1..10). Walk and mobility cap rpe at 7.

**Session curve** (diminishing returns inside one session):
`E(m) = m` for `m ≤ 45`; `45 + 40 × (1 − e^(−(m−45)/40))` beyond (asymptote 85).
Sessions under **8 minutes** earn no XP (line `too-short`) but still count as activity for vitality.

`effort = E(m) × I × categoryScale` with categoryScale: walk 0.6, mobility 0.5, others 1.0.

**Daily limit.** Credited effort per local calendar day: first 100 units full, 100–160 at 50%, beyond 160
nothing (line `daily-limit`: "Your hero is spent for today; more won't add more. Rest is training too.").
**Weekly limit** (ISO week): first 260 full, 260–420 at 50%, beyond 420 nothing (balance lab: a 6×60 week is ~430 effort, so extra volume stops paying).
**Duplicates.** Same category, `performedAt` within 10 min of another entry and duration within ±10% →
the later entry earns nothing (line `duplicate`). Ids are idempotency keys: re-adding the same id is a no-op.
**Trivial spam.** The 4th and later sessions on one day are credited at 50%, the 6th+ at 0.

**Bonuses.**
- Rest bonus: each full rest day after a training day adds +10% to the next session, max +20% (rewards rest).
- Rekindle: after ≥ 21 days away, the next 3 sessions get +50%. Never a penalty for being away.
- Personal best: a strength/bodyweight exercise whose top load beats the previous best gets +15% on that
  session (relative to yourself: a beginner's PBs count as much as an elite's).
- Consistency (Mastery only): see attributes.

`xp = effort × 10` (forge XP, integer, rounded down per workout).

## Attributes

Each workout splits `effort` into attribute XP by category weights (rows sum to 1):

| category | power | fortitude | agility | endurance | dexterity |
|---|---|---|---|---|---|
| strength | .50 | .35 | .00 | .05 | .10 |
| run | .05 | .10 | .35 | .50 | .00 |
| walk | .00 | .15 | .15 | .70 | .00 |
| cycle | .20 | .10 | .15 | .55 | .00 |
| swim | .10 | .15 | .15 | .45 | .15 |
| bodyweight | .25 | .20 | .10 | .10 | .35 |
| racket | .05 | .00 | .40 | .20 | .35 |
| sport | .15 | .10 | .35 | .25 | .15 |
| mobility | .00 | .25 | .10 | .05 | .60 |

Strength region tweaks: `lower` moves 0.05 from power to endurance and feeds `legMass`; `upper` feeds
`armMass`/`chestMass`; `full` (or untagged) splits half and half.

**Mastery XP** comes from consistency, not volume: +6 for the first credited session of a day, +12 bonus
once per ISO week with ≥ 3 active days, +4 per distinct category used in a week (max 3 categories).

**Rating** shown to players (0–100, bounded, concave): `rating = 3 + 97 × x / (x + K)` with `K = 4000` per
attribute (Mastery `K = 2300`): every hero starts at 3 and every session's gain is visible. `x` is attribute XP in effort units.
Lifting twice as much does not double anything: load only matters through personal bests.

## Hero level and stages

Cumulative forge XP for level `L`: `XP(L) = 480 × (L − 1)^1.6` (XP already ×10). No level cap.

| Stage | Level | Typical time (3×45 min/week) |
|---|---|---|
| 0 Novice | 1 | day 1 |
| 1 Trained | 4 | ~2 weeks (day 11) |
| 2 Forged | 12 | ~3 months (day 95) |
| 3 Ascendant | 25 | ~11 months (day 338) |

Sanctuary: Camp (L1–3), Hut (L4–11), Training Hall (L12–24), Champion's Keep (L25+).

## Families, archetypes, morphology

Family points per workout = `effort × weight`:

| category | iron | gale | flow |
|---|---|---|---|
| strength | 1 | 0 | 0 |
| run | 0 | 1 | 0 |
| walk | 0 | .8 | .2 |
| cycle | .2 | .8 | 0 |
| swim | 0 | .6 | .4 |
| bodyweight | .3 | 0 | .7 |
| racket | 0 | .5 | .5 |
| sport | .25 | .5 | .25 |
| mobility | 0 | 0 | 1 |

**Family tier** (lifetime points, never decays): tier 1 at 150, tier 2 at 900, tier 3 at 3000.
**Focus share** = recency-weighted points (half-life 42 days) blended 70/30 with lifetime shares.
**Archetype**: top share ≥ 0.55 → pure; else smallest share ≥ 0.22 → balanced; else hybrid of top two.
Changing training shifts the archetype over weeks; tiers, items, abilities and titles already earned stay.

| Archetype | Class | Stage titles (Novice → Ascendant) |
|---|---|---|
| iron | Ironclad | Novice · Trained · Forged · Titan |
| gale | Windrunner | Novice · Runner · Windrunner · Stormblade |
| flow | Lotus Adept | Novice · Disciple · Kinetic Adept · Flow Master |
| gale+iron | Stormbreaker | Novice · Brawler · Stormbreaker · Thunderborn |
| flow+iron | Iron Monk | Novice · Initiate · Iron Monk · Mountain Sage |
| flow+gale | Bladedancer | Novice · Skirmisher · Bladedancer · Tempest Dancer |
| balanced | Wayfarer | Novice · Wayfarer · Pathwarden · Paragon |

**Morphology** (each 0..1, `1 − e^(−p/K)`; all bounded; purely fictional):
- armMass, chestMass: upper-region strength effort + 0.4 × bodyweight effort, K = 1400
- legMass: lower-region strength + 0.5 × cycle + 0.25 × run, K = 1600
- shoulderWidth: 0.6 × armMass + 0.4 × power share
- leanness: run + swim + cycle + racket + sport effort, K = 2500
- posture: flow points + mastery XP, K = 2000
`full` strength sessions count half upper, half lower; untagged strength counts as full.
The hero's base build (appearance.build) is cosmetic and neutral; morphology adds on top, capped.

## Physique (per muscle group)

`morphology.muscles` holds `size` and `definition` (0..1) for nine groups. The six aggregate morphology fields are unchanged. Code: `src/core/workouts/muscles.ts` (weights), `src/core/character/physique.ts` (accumulator, tuning in `PHYSIQUE`), called once per credited workout from `replayLedger`.

- Stimulus per group = the workout's effort after the engine's daily cap (not the weekly XP cap: that paces levelling, and the physique has its own per-group weekly cap below) x the workout's muscle share x a category size factor (strength 1, endurance 0.5, walk 0.3, mobility 0.2). Shares come from per-exercise weights that sum to 1; sets are weighted by sets x reps x a load factor bounded to 1..1.5, never raw kg. Unknown exercises and workouts without exercises use category and region defaults.
- Size = 1 - exp(-stimulus / 1700). Each group banks at most 140 stimulus per ISO week (about 3-4 solid sessions), so extra sessions add nothing. A group trained again within 20 hours loses half the overlapping credit.
- Definition = 0.55 x lean + 0.25 x consistency + 0.20 x the group's size. Lean is 1 - exp(-aerobic effort / 3000), with aerobic effort (run, cycle, swim, racket, sport, walk) capped at 175 per week; consistency is 1 - exp(-active weeks / 40). Only effort within the daily cap counts.
- Size and definition are cumulative and never fall; rest costs nothing. Inserting a session earlier in history can still change later engine rest bonuses, which is the engine's behaviour, not the physique model's.
- Measured on synthetic 3-sessions-a-week histories (`tests/unit/physique.test.ts`): arms size 0.25+ at 4 weeks, 0.63 at 12, 0.99 at 52. These are game numbers, not exercise science.

## Abilities

Core (everyone): **Forge Strike** (charged heavy blow). Family abilities unlock by family tier:

| Family | Tier 1 | Tier 2 | Tier 3 (signature) |
|---|---|---|---|
| Iron | Ember Cleave (heavy, armour-breaking) | Bulwark (blocks restore stamina) | Forgefall (leaping slam) |
| Gale | Gale Step (dodge → quick strike) | Second Wind (stamina surge at 30%) | Tempest Rush (five-hit dash) |
| Flow | Riposte (counter stance) | Centred Mind (crit after dodge) | Lotus Cascade (precise flurry) |

Loadout: 2 ability slots + 1 signature (tier 3, or Forge Strike as the default signature) + tactic.

## Combat stats (from attributes A, level L, items)

```
hp      = 2760 + 8.0·FOR + 6.0·END + 4·L + items
atk     = 222 + 0.60·POW + 1.26·DEX + 0.4·L + items
def     = 90 + 0.98·FOR + items                      (damage × K/(K+def), K = 465, floor 0.15)
spd     = 1 + 0.0074·AGI                           (action timing ÷ spd)
crit    = min(0.45, 0.04 + 0.0031·DEX + 0.0006·MAS)
critMult= 1.5 + 0.0062·DEX
dodge   = min(0.45, 0.105 + 0.0045·AGI)
block   = min(0.40, 0.07 + 0.0036·FOR)
counter = min(0.35, 0.0185 + 0.0017·DEX + 0.0007·MAS)
stamina = 100 + 0.88·END;  regen = 9 + 0.041·END per s
sigRate = 1 + 0.017·MAS
```

The numbers above are the lab-tuned values (`docs/BALANCE_REPORT.md`, "Changes"); `src/core/combat/rules.ts` is the
source of truth. They are large because item bonuses are flat: scaling hero stats keeps gear meaningful (about two
duels in three for best-in-slot) rather than decisive. The boss tier stats there are the lab's too.

**Balanced duels** rescale both fighters' attributes to the same total (240) keeping each hero's
proportions, set level 15 and use only item rarity-normalised stats, so builds matter and volume does not.

## The duel (sim rules v1)

Tick rate 20 Hz. Arena is a 1-D line (units ≈ internal pixels): left fighter starts at x = 40, right at 150.
Melee range 26 (boss 34). Actions: approach (move speed 60 u/s × spd), light attack (windup 0.35 s,
power 1.0, stamina 8), heavy (windup 0.8 s, power 1.9, stamina 20, staggers), abilities, signature
(charge 100), recover 0.35 s. Tactic changes action weights and dodge/block willingness.

On a strike's contact tick the defender rolls, in order: **dodge** (needs ≥ 12 stamina, not in windup of a
heavy; cost 12; hops back 14), **block** (cost 10; damage × 0.35), else **hit**. After a dodge or block,
**counter** may trigger (fast strike, power 0.8, cannot be countered). Crit rolls on hits and counters.
Damage = `atk × power × crit? × 0.57 × K/(K+def) × (0.92..1.08)`, minimum 1, rounded.
Stamina below 20 → "winded": actions 20% slower, no dodges. Stagger: heavy hits and crits on heavy
moves stagger for 0.5 s. Signature charges with time (`2/s × sigRate`) and hits dealt (+6) and taken (+4).
Timeout at 60 s: winner by remaining hp %. Target battle length 20–45 s.

## Boss: Anvilheart, the Hollow Guardian

Phase 1 (100–60% hp): **Hammerfall** (overhead slam, windup 1.1 s, power 2.2, telegraphed),
**Grinding Sweep** (windup 0.7 s, power 1.3), **Rune Bolt** (ranged, if the hero is out of range).
Phase 2 (< 60%): chest plate cracks, core exposed (takes +15% damage); adds **Forgequake** (shockwave,
windup 1.3 s, power 1.8, unblockable, dodge only); attacks 15% faster.
Phase 3 (< 25%): **Molten Barrage** (three-hit combo) and enrage glow; defence −30%.
Defeat: cracks spread, core flares and implodes, body collapses to rubble; drops **Anvilheart Core**
and the reward item **Emberheart Gauntlets** on first defeat.
**Boss tiers** (same moves, scaled stats; seeded, never rigged):
I *Dormant* — target: a level-2 hero (one workout) wins ~70–85% with any loadout. First defeat drops
**Emberheart Gauntlets** and the **Anvilheart Core** trophy.
II *Awakened* — unlocks at level 6; target L6–10 heroes win ~45–65%. Drops **Anvilbreaker** (hammer).
III *Unbound* — unlocks at level 15; target L15–24 heroes win ~40–60%. Drops a Champion's Keep banner.
Losing costs nothing: "Anvilheart is testing you. Train, and return." Retry at once with a new seed.
