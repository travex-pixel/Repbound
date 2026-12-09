# REPBOUND — architecture

Lowest-complexity stack that reaches the quality bar (decisions D1–D6 in `docs/DECISIONS.md`):
**Vite + React 19 + TypeScript (strict) + a low-resolution Canvas2D pixel renderer**, Web Audio
synthesis, localStorage saves, Vitest, Playwright. Static build; deploys anywhere (Vercel-compatible).
No runtime network, no AI, no paid service. Optional multiplayer contracts target Supabase.

```
src/core/            PURE game logic. No DOM, no Date.now(), no Math.random(). Unit-tested headless.
  types.ts           shared contracts (orchestrator-owned)
  rng.ts             mulberry32 + fork (ported from ASCEND)
  time.ts            local-day / ISO-week helpers from ISO strings (timezone-offset aware)
  workouts/          catalogue, templates, validation, effort maths, WorkoutSourceAdapter registry
  progression/       rules.ts (versioned constants), engine.ts computeProgress(), vitality.ts, rewards diff
  character/         archetype + titles, morphology, look.ts (HeroLook from progress + equipment)
  items/             item + ability catalogue (data), inventory/equip rules, stat aggregation
  combat/            rules.ts, stats.ts (CombatStats), sim.ts runBattle(), boss.ts, normalise.ts, forecast.ts
  social/            rivals (simulated), challenges, PublicHeroCard, SocialBackend interface (local impl)
  demo/              seeded demo profiles = generated workout histories run through the real engine
  save/              schema, migrations, sanitiser, SaveStore (localStorage + backup), slots
src/state/           game store: SaveData + derived ProgressState; actions (log, edit, delete, equip, fight)
src/render/          Canvas2D renderer (browser only)
  engine/            Stage (low-res canvas, loop, pause when hidden, DPR-free), camera, hitstop, particles, light
  rig/               skeleton, pose channels, clips, HeroRig (draws HeroLook), part painters, sprite parts
  scenes/            SanctuaryScene, ForgeScene (reward), BattleScene (plays BattleResult events), StudioScene
  env/               environment painters: sanctuary tiers, arena, sky
  boss/              Anvilheart rig and painters
src/assets/          asset registry: bundles assets/**/*.json + PNGs via import.meta.glob, procedural fallbacks
src/audio/           synth (ported from ASCEND), mixer budgets, SFX player
src/ui/              React: App shell, tabs (Home, Train, Arena, Friends), sheets, onboarding, reward overlay
src/studio/          Artist Studio React app (/artist-preview/)
assets/              characters/ equipment/ environments/ ui/ vfx/ audio/ templates/ — artist-owned, data-driven
scripts/             validate-assets.mjs, simulate-balance.ts, check-refs.sh, png tools
supabase/            optional backend: migrations (schema + RLS), edge function contracts
tests/unit           Vitest (core logic, save migrations, asset validator)
tests/e2e            Playwright (journeys, viewports, studio, stress)
```

## Module contracts (exports other modules rely on)

```ts
// src/core/rng.ts
export class Rng { constructor(seed: number); next(): number; int(lo, hi): number; chance(p): boolean;
  pick<T>(a: T[]): T; fork(label: string): Rng; get state(): number }
export function hashSeed(...parts: (string | number)[]): number

// src/core/workouts
export const EXERCISES: ExerciseDef[]          // { id, name, category, region, bodyweight?: boolean }
export const BUILT_IN_TEMPLATES: WorkoutTemplate[]
export function validateWorkout(w: unknown): { ok: true; workout: Workout } | { ok: false; errors: string[] }
export function workoutFromTemplate(t, performedAt: string, id: string): Workout

// src/core/progression
export const RULES_VERSION: number
export function computeProgress(workouts: Workout[], opts?: { rulesVersion?: number }): ProgressState
export function computeVitality(workouts: Workout[], nowIso: string): VitalityInfo
export function diffProgress(before: ProgressState, after: ProgressState): ProgressDiff  // for reward sequences
export function levelForXp(xp: number): { level: number; progress: number }

// src/core/character
export function deriveArchetype(share: FamilyRecord): Archetype
export function buildHeroLook(hero: Hero, progress: ProgressState, equipped: ItemDef[]): HeroLook

// src/core/items
export const ITEMS: ItemDef[]; export const ABILITIES: AbilityDef[]
export function itemUnlocksFor(progress: ProgressState): string[]   // item ids earned by progression
export function availableAbilities(progress: ProgressState): AbilityDef[]
export function equipItem(save: SaveData, uid: string): SaveData     // pure; validates slot + ownership

// src/core/combat
export function heroCombatStats(progress: ProgressState, items: ItemDef[]): CombatStats
export function heroCombatant(save, progress): CombatantSpec
export function bossCombatant(bossId: string, tier: number): CombatantSpec
export function normaliseForBalanced(spec: CombatantSpec, progress: ProgressState): CombatantSpec
export function runBattle(setup: BattleSetup): BattleResult         // deterministic: same setup → same events
export function forecast(setupWithoutSeed, seeds: number[]): { winRate: number; avgSeconds: number }

// src/core/save
export function migrate(raw: unknown): { save: SaveData; repaired: string[]; readOnly: boolean }
export function newSave(slot: string, hero: Hero, nowIso: string): SaveData
export interface SaveStore { load(slot): SaveData | null; save(data: SaveData): void; listSlots(): string[] }

// src/render
export class Stage { constructor(host: HTMLElement, opts); setScene(s: Scene); destroy() }
export interface Scene { enter(stage); update(dt: number); draw(ctx: CanvasRenderingContext2D); exit(); onTap?(x, y) }
export class HeroRig { constructor(look: HeroLook, assets: AssetRegistry); setLook(look); play(clip, opts?);
  update(dt); draw(ctx, x, y, facing: 1 | -1); anchors(): Record<BoneId, {x, y, angle}> }
```

## Rules that keep the boundaries honest

- `src/core/**` imports nothing from `src/render`, `src/ui`, `src/state`, the DOM or Node APIs.
  Time arrives as ISO strings; randomness as a seed.
- Progression is recomputed from the workout ledger (`computeProgress`). Edits and deletes therefore
  recompute rewards transparently, duplicate ids cannot double-reward, and a rules version bump re-derives
  everyone the same way. Only battle loot is stored as inventory.
- The renderer only reads `HeroLook` and `BattleResult.events`; it never decides outcomes.
- Gameplay code never names an asset path: items reference sprite ids; manifests map ids to files.
- Saves are versioned (`SAVE_SCHEMA`); every bump ships a migration and a test.
