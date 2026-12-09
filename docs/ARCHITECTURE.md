# REPBOUND — architecture

Stack (directive 2; decisions D12–D18 in `docs/DECISIONS.md`): **Next.js 16 App Router + React 19 +
TypeScript (strict) + PixiJS v8 + Tailwind CSS v4**, IndexedDB saves (`idb`), Serwist PWA, Supabase
contracts (optional; Local Demo Mode without credentials), Vitest, Playwright. The game is one client
boundary: `app/page.tsx` → `app/GameClient.tsx` (`'use client'`, `dynamic(..., { ssr: false })`) →
`src/ui/GameRoot.tsx`, so the server render is only a static boot screen and nothing touching the canvas,
IndexedDB, audio or `window` runs on the server. No AI, no paid service at runtime.

```
app/                 routes: / (game), /artist-preview (Studio), /dev/[lab] (rig and env labs),
                     /api/dev/assets-index (dev-only asset rescan), manifest.ts; layout + Tailwind tokens;
                     PWA: sw.ts (Serwist), pwa/rules.ts (NetworkOnly for /api, Supabase, Authorization),
                     serwist/[path] (serves the worker), SwRegister.tsx, ~offline
src/core/            PURE game logic. No DOM, no Date.now(), no Math.random(). Unit-tested headless.
  types.ts           shared contracts (orchestrator-owned)
  rng.ts             mulberry32 + fork (ported from ASCEND)
  time.ts            local-day / ISO-week helpers from ISO strings (timezone-offset aware)
  workouts/          catalogue, templates, validation, effort maths, WorkoutSourceAdapter registry
  progression/       rules.ts (versioned constants), engine.ts computeProgress(), vitality.ts, rewards diff
  character/         archetype + titles, morphology, look.ts (HeroLook from progress + equipment)
  items/             item + ability catalogue (data), inventory/equip rules, artist item registration
  combat/            rules.ts, stats.ts, sim.ts runBattle() (20 Hz, event log), boss.ts, normalise, forecast
  social/            simulated rivals, challenges, PublicHeroCard, SocialBackend (local impl), resolve (server)
  demo/              seeded demo profiles = generated workout histories run through the real engine
  save/              schema, migrations, sanitiser, SaveStore over a synchronous StorageLike
src/state/           GameStore (actions, derived state), clock, React bindings,
                     persistentStorage.ts (IndexedDB mirror + write-behind), outbox.ts, boot.ts
src/render/
  pixi/              GameCanvas (the one Pixi app), quality presets, texture ownership, Director,
                     world.ts (EnvView, HeroActor, BossActor, FxLayer), framing.ts (docked floor, D20),
                     scenes/ (Hearth, Arena)
  engine/            camera, hit-stop, flash, particles, pixel font, post pass (threshold + ink outline)
  rig/               skeleton, pose channels, clips, HeroRig, part painters, movement style
  env/               Canvas2D environment painters as depth layers: sanctuary tiers, arena variants
  boss/              Anvilheart rig and painters
  scenes/sequence.ts pure pacing for the Forge and battle playback (tested headless)
src/assets/          registry (fetches the generated index), indexer (node), schema, sprite adapter
src/audio/           synth (ported from ASCEND), mixer budgets, SFX player
src/net/             optional Supabase: config (Local Demo Mode when unset), client, SupabaseSocialBackend,
                     link.ts (planLink: never merge, never upload demo), sync.ts (queue after linking,
                     drain while signed in and online), startSync.ts (loaded only in a configured build)
src/ui/              React shell: HUD, tabs (Hearth, Train, Arena, Friends), sheets, onboarding, forge overlay,
                     settings (Graphics, Account), useAppUpdate (new-version prompt)
src/studio/          Artist Studio (/artist-preview)
public/assets/       artist-owned files: equipment/<id>/item.json + PNGs, characters/hero/parts.json, …
scripts/             asset-index.ts, validate-assets.ts, new-item.ts, pixels-to-png.ts, simulate-balance.ts,
                     check-refs.sh
supabase/            migrations (schema + RLS), edge functions (submit-workouts, resolve-challenge)
tests/unit           Vitest (core, save, persistence, assets, render pure parts, silhouettes in Chromium)
tests/e2e            Playwright (journey, viewports, stress, visual, studio, PWA)
```

Runtime boot (`GameRoot`): open storage (IndexedDB → localStorage → memory, with a visible warning for
memory) → GameStore and outbox → register them for `src/net` (and, only in a configured build, start
sync) → load the asset index and register artist items (+ preload item and body-part PNGs) → create the
Pixi director → render GameApp. Boot is shared across React Strict Mode's double effects.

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
