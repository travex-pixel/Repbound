// REPBOUND shared domain contracts.
// Every module codes against these types. Pure data only: no DOM, no rendering, no I/O.
// Change a type here only as an orchestrator decision (docs/DECISIONS.md), never inside a feature task.

// ───────────────────────────── Workouts ─────────────────────────────

/** Activity categories the logger supports. Each maps to attribute and family weights (docs/GAME_DESIGN.md). */
export type ActivityCategory =
  | 'strength' // resistance training: sets, reps, load
  | 'run'
  | 'walk'
  | 'cycle'
  | 'swim'
  | 'bodyweight' // calisthenics, climbing, gymnastics
  | 'racket' // tennis, squash, badminton, padel, table tennis
  | 'sport' // team sports, martial arts, general sporting activity
  | 'mobility'; // yoga, stretching, recovery sessions

export type BodyRegion = 'upper' | 'lower' | 'full' | 'core';

/** One resistance or bodyweight exercise inside a session. */
export interface ExerciseSet {
  note?: string;
  assistanceKg?: number;
  seconds?: number;
  metres?: number;
  exerciseId: string; // from the exercise catalogue (src/core/workouts/catalog.ts)
  sets: number; // working sets, 1..20
  reps: number; // reps per set, 1..100
  loadKg?: number; // external load per rep; omit for bodyweight
}

/** Where a workout came from. Manual entries are self-reported and never called verified. */
export type WorkoutSource =
  | { kind: 'manual' }
  | { kind: 'demo' } // generated for seeded demonstration profiles
  | { kind: 'external'; provider: string; externalId: string; verified: boolean };

/** The canonical ledger entry. Progression is a pure function of the list of these. */
export interface Workout {
  id: string; // stable unique id (idempotency key)
  /** ISO date-time the session happened (local time with offset, e.g. 2026-12-09T07:30:00+10:00). */
  performedAt: string;
  /** ISO date-time the entry was created or last edited. Used for audit only, never for rewards. */
  loggedAt: string;
  category: ActivityCategory;
  title?: string; // free text, e.g. "Push day"
  durationMin: number; // 1..600
  /** Perceived effort 1..10 (RPE). Optional; default 6. */
  rpe?: number;
  distanceKm?: number; // run, walk, cycle, swim
  exercises?: ExerciseSet[]; // strength, bodyweight
  targets?: Target[]; // quick strength only, in selection order
  region?: BodyRegion; // override; otherwise derived from exercises
  notes?: string;
  source: WorkoutSource;
  templateId?: string;
}

/** Future integrations implement this (Apple Health, Health Connect, Strava). Not implemented in v1. */
export interface WorkoutSourceAdapter {
  readonly id: string; // 'manual' | 'apple-health' | 'health-connect' | 'strava' ...
  readonly displayName: string;
  readonly verifiesActivity: boolean;
  isAvailable(): Promise<boolean>;
  /** Fetch sessions since a point in time, mapped to REPBOUND workouts with source.kind 'external'. */
  fetchSince(sinceIso: string): Promise<Workout[]>;
}

export interface WorkoutTemplate {
  description?: string;
  id: string;
  name: string;
  category: ActivityCategory;
  durationMin: number;
  rpe?: number;
  distanceKm?: number;
  exercises?: ExerciseSet[];
  region?: BodyRegion;
  builtIn: boolean;
}

// ───────────────────────────── Progression ─────────────────────────────

export type AttributeId = 'power' | 'fortitude' | 'agility' | 'endurance' | 'dexterity' | 'mastery';
export const ATTRIBUTES: readonly AttributeId[] = ['power', 'fortitude', 'agility', 'endurance', 'dexterity', 'mastery'];

export type FamilyId = 'iron' | 'gale' | 'flow';
export const FAMILIES: readonly FamilyId[] = ['iron', 'gale', 'flow'];

export type Attributes = Record<AttributeId, number>;
export type FamilyRecord = Record<FamilyId, number>;

/** 0 Novice, 1 Trained, 2 Forged, 3 Ascendant. Names vary by archetype (see archetype titles). */
export type Stage = 0 | 1 | 2 | 3;

export type ArchetypeKind = 'pure' | 'hybrid' | 'balanced';
export interface Archetype {
  kind: ArchetypeKind;
  primary: FamilyId; // dominant family (for balanced: the largest share)
  secondary?: FamilyId; // hybrids only
  /** Stable id, e.g. 'iron', 'iron+gale', 'balanced'. Order of a hybrid is alphabetical-insensitive: iron+gale == gale+iron → 'gale+iron' sorted. */
  id: string;
  className: string; // e.g. "Stormbreaker"
  stageTitle: string; // e.g. "Windrunner" (family + stage specific)
}

/** Bounded, fictional body-shape parameters, each 0..1. Never a prediction of the player's real body. */
export interface Morphology {
  armMass: number; // upper-body resistance
  chestMass: number; // upper-body resistance + fortitude
  legMass: number; // lower-body resistance, cycling, running power
  shoulderWidth: number; // power, upper-body
  leanness: number; // sustained aerobic work: defined, lighter frame
  posture: number; // flow / mastery: upright, balanced, centred stance
  /**
   * Per-muscle-group development from exercise-specific history (src/core/character/physique.ts).
   * Absent on progress computed before the physique model: read it with muscleMorphOf().
   */
  muscles?: Physique;
}

/** Muscle groups the hero's physique tracks. Fictional, bounded game attributes. */
export const MUSCLE_GROUPS = ['arms', 'forearms', 'shoulders', 'chest', 'back', 'core', 'glutes', 'thighs', 'calves'] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export type MuscleRecord = Record<MuscleGroup, number>;

/** Each value 0..1. Size is developed volume; definition is how crisply the stylised shape lines read. */
export const DETAIL = ['biceps','triceps','lats','upperBack','traps','quads','hamstrings'] as const
export type Detail = typeof DETAIL[number]
export type Target = MuscleGroup | Detail
export interface Physique {
  detail?: Record<Detail,number>
  size: MuscleRecord;
  definition: MuscleRecord;
}

export type VitalityState =
  | 'energised' // trained in the last ~2 days
  | 'rested' // rested 1-3 days after training: rest bonus active
  | 'restless' // 5+ days since activity: gentle nudges only, nothing lost
  | 'dormant' // 21+ days: sleeps by the hearth; one workout rekindles; nothing lost
  | 'weary'; // heavy volume recently: hero suggests rest; extra volume earns little

/** One line of a workout's reward breakdown, shown to the player for transparency. */
export interface RewardLine {
  kind: 'base' | 'intensity' | 'personal-best' | 'rest-bonus' | 'rekindle-bonus' | 'daily-limit' | 'weekly-limit' | 'too-short' | 'duplicate' | 'consistency';
  label: string; // human readable, e.g. "Daily limit reached: extra volume earns no more today"
  multiplier?: number;
}

/** What one workout contributed after all rules (caps, diminishing returns, bonuses). */
export interface WorkoutReward {
  workoutId: string;
  effort: number; // credited effort units (~1 per moderate minute) after caps
  xp: number; // forge XP credited (drives hero level)
  attributeXp: Attributes; // per-attribute XP credited
  familyPoints: FamilyRecord;
  lines: RewardLine[];
  personalBests: { exerciseId: string; previousBestKg: number; newBestKg: number }[];
}

export type UnlockKind = 'item' | 'ability' | 'title' | 'sanctuary' | 'stage';
export interface Unlock {
  kind: UnlockKind;
  id: string; // item id, ability id, title id, sanctuary tier id, or stage number as string
  /** The workout whose credit crossed the threshold (for reward sequences). */
  atWorkoutId: string;
}

/** Everything derived from the workout ledger. Pure function of (workouts, rulesVersion). */
export interface ProgressState {
  rulesVersion: number;
  forgeXp: number;
  level: number; // hero level ≥ 1
  levelProgress: number; // 0..1 toward next level
  stage: Stage;
  attributes: Attributes; // displayed rating 0..100 each (bounded)
  attributeXp: Attributes; // accumulated raw XP per attribute
  familyPoints: FamilyRecord; // lifetime, never decays
  familyTier: FamilyRecord; // 0..3 per family, from lifetime points, never decays
  /** Current focus shares (recency-weighted), sum to 1. Drives archetype; may shift over time. */
  familyShare: FamilyRecord;
  archetype: Archetype;
  morphology: Morphology;
  rewards: WorkoutReward[]; // one per credited workout, in chronological order
  unlocks: Unlock[]; // chronological; derived, so edits/deletes recompute them transparently
  sanctuaryTier: number; // 0 Camp, 1 Hut, 2 Training Hall, 3 Champion's Keep
  personalBests: Record<string, number>; // exerciseId → best kg (single-set load)
  totals: { sessions: number; minutes: number; activeDays: number; byCategory: Record<ActivityCategory, number> };
}

/** The care/vitality state at a point in time (depends on "now", so kept apart from ProgressState). */
export interface VitalityInfo {
  state: VitalityState;
  daysSinceActivity: number | null;
  restBonus: number; // 0..0.2 multiplier bonus for the next session
  rekindleSessionsLeft: number; // after dormancy, bonus sessions remaining
  message: string; // short, kind, never shaming
}

// ───────────────────────────── Items and equipment ─────────────────────────────

export type EquipSlot = 'weapon' | 'head' | 'body' | 'arms' | 'legs' | 'feet' | 'back';
export const EQUIP_SLOTS: readonly EquipSlot[] = ['weapon', 'head', 'body', 'arms', 'legs', 'feet', 'back'];

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type CombatStatId = 'hp' | 'atk' | 'def' | 'spd' | 'crit' | 'dodge' | 'stamina';
export type StatBonus = Partial<Record<CombatStatId, number>>;

/** Rig bones parts can attach to. */
export type BoneId =
  | 'root' | 'pelvis' | 'chest' | 'neck' | 'head'
  | 'upperArmF' | 'forearmF' | 'handF' | 'upperArmB' | 'forearmB' | 'handB'
  | 'thighF' | 'shinF' | 'footF' | 'thighB' | 'shinB' | 'footB'
  | 'weapon' | 'cape';

/** One visual layer of an item, attached to a bone. Data, loaded from asset manifests. */
export interface PartLayer {
  bone: BoneId;
  /** Asset id of a sprite: 'png:<path under /assets>' or 'proc:<painterId>' for procedural placeholders. */
  sprite: string;
  /** Draw depth relative to the bone's body part: negative behind it, positive in front. */
  z: number;
  /** Scale with morphology on the bone's thickness axis (true for armour, false for rigid weapons). */
  morph?: boolean;
  tint?: string; // optional palette tint hex for procedural parts
}

export interface ItemDef {
  id: string;
  name: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  family?: FamilyId;
  stats: StatBonus;
  description: string; // one or two lines of flavour
  layers: PartLayer[];
  /** How it is earned. Items never come from payment. */
  unlock:
    | { kind: 'starter' }
    | { kind: 'level'; level: number }
    | { kind: 'familyTier'; family: FamilyId; tier: number }
    | { kind: 'boss'; bossId: string }
    | { kind: 'milestone'; id: string };
  /** Weapon only: how attacks look and feel. */
  weaponKind?: 'sword' | 'hammer' | 'axe' | 'twinblades' | 'staff' | 'fists';
}

export interface OwnedItem {
  uid: string; // deterministic: `${itemId}#${n}`
  itemId: string;
  acquiredAt: string; // ISO
  source: 'starter' | 'progression' | 'boss' | 'pipeline-demo';
}

// ───────────────────────────── Abilities and loadout ─────────────────────────────

export type AbilityId = string;
export interface AbilityDef {
  id: AbilityId;
  name: string;
  family: FamilyId | 'core';
  tier: number; // family tier needed (core: 0)
  description: string;
  kind: 'active' | 'passive' | 'signature';
}

export type Tactic = 'aggressive' | 'measured' | 'defensive';

export interface Loadout {
  abilities: AbilityId[]; // up to 2 actives/passives
  signature?: AbilityId; // one signature move, if unlocked
  tactic: Tactic;
}

// ───────────────────────────── Hero ─────────────────────────────

export type BodyFrame = 'male' | 'female';
export type TrainingTop = 'singlet' | 'tee' | 'sports-top' | 'none';
export type TrainingBottom = 'shorts' | 'leggings' | 'trousers';

/** Training clothes worn in the sanctuary and on inspection. Combat always shows equipped gear. */
export const KIT_IDS=['founders','midnight','race','court','sakura','varsity','lagoon','solstice','noel'] as const;
export type KitId = typeof KIT_IDS[number];
export interface StyleLocker {
  retreat?: import('./character/retreat').Retreat;
  owned: KitId[];
  relay?: true;
  looks?: (TrainingWear | null)[];
}
export const GROWTH_STYLES = ['Toned', 'Athletic', 'Muscular', 'Powerful', 'Natural'] as const;
export type GrowthStyle = (typeof GROWTH_STYLES)[number];
export const CUTS = [
  'zip',
  'hood',
  'loose',
  'asymmetric',
  'compression',
  'wrap',
  'rib',
  'shrug',
  'pace',
  'club',
  'drop',
  'tank',
  'halo',
  'surf',
  'varsity',
  'flight',
  'racer',
  'sash',
  'studio',
  'contour',
  'speed',
  'courtline',
] as const;
export const HEMS = ['flare', 'high', 'pleats', 'liner', 'track', 'wrap', 'mesh', 'split'] as const;
export interface TrainingWear {
  cut?: (typeof CUTS)[number];
  hem?: (typeof HEMS)[number];
  shield?: boolean;
  sling?: boolean;
  pendant?: boolean;
  gauntlet?: boolean;
  hoops?: boolean;
  tie?: boolean;
  warmers?: boolean;
  chain?: boolean;
  towel?: boolean;
  bag?: boolean;
  halfTights?: boolean;
  trouserColor?: number;
  jersey?:KitId;
  shorts?:KitId;
  trainers?:KitId;
  lakeKit?: number; // Seasonal overlays keep the underlying kit intact.
  lakeBand?: number;
  headwear?: 'cap' | 'band' | 'visor' | 'reverse' | 'scarf';
  shades?: boolean;
  headset?: boolean;
  watch?: boolean;
  sleeves?: boolean;
  belt?: boolean;
  socks?: boolean;
  stud?: boolean;
  jacket?: boolean;
  shoeStyle?: 0 | 1 | 2 | 3 | 4 | 5;
  pearls?: boolean;
  glacier?: boolean;
  shoes?: number; // trainer palette, default matches top
  band?: number; // optional cosmetic trim
  top: TrainingTop;
  bottom: TrainingBottom;
  color: number; // index into the wear palette
}

/**
 * Player-chosen look. Indices are taken modulo the renderer's option counts, so any non-negative
 * integer is valid. Fields marked optional are filled by the save sanitiser: read through
 * appearanceOf() (src/core/character/appearance.ts) rather than directly.
 */
export interface HeroAppearance {
  growthStyle?: GrowthStyle; // Athlete-only rendering preference, independent of gear and training.
  skinTone: number; // index into the skin palette
  hairColor: number; // index into the hair palette
  hairStyle: number; // index into the frame's hair styles
  build: number; // 0..1 base frame, purely cosmetic and neutral (no build is "better")
  eyeColor: number;
  frame?: BodyFrame; // body and face construction; each frame is painted separately
  height?: number; // 0..1, 0.5 neutral; a small, cosmetic stature offset
  faceShape?: number; // index into the frame's face shapes (jaw, cheek, chin)
  eyeShape?: number;
  browStyle?: number;
  noseStyle?: number;
  mouthStyle?: number;
  facialHair?: number; // 0 none; drawn only on the male frame
  mark?: number; // 0 none; freckles, scar, beauty mark...
  wear?: TrainingWear;
}

export interface PetLook {
  head?: 'bow' | 'santa' | 'sun';
  neck?: 'lei' | 'tie' | 'scarf';
}
export interface LakeVisits {
  styles?: Record<number, PetLook>;
  count: number;
  lastDay: string;
  active: number | null;
  book?: { month: number; stamps: number }[];
  lights?: number;
  coat?: number;
}

export interface Keepsake {
  id: string;
  personal?: { name: string; date: string; kind: 'medal' | 'cup' };
  pixels?: string;
}

export interface Hero {
  awards?: Keepsake[];
  locker?: StyleLocker;
  lake?: LakeVisits;
  name: string;
  appearance: HeroAppearance;
  createdAt: string;
}

/** Everything the renderer needs to draw a hero. Built by src/core/character/look.ts. */
export interface HeroLook {
  appearance: HeroAppearance;
  morphology: Morphology;
  stage: Stage;
  archetypeId: string;
  primaryFamily: FamilyId;
  /** Accent palette key derived from the archetype: 'iron' | 'gale' | 'flow' | hybrid ids. */
  palette: string;
  layers: PartLayer[]; // from equipped items only; the renderer adds the stage base outfit from stage + palette
  weaponKind: NonNullable<ItemDef['weaponKind']>;
  aura: number; // 0..1 presence effect strength (stage and mastery)
  /**
   * What the hero wears. 'gear' (default when absent): stage outfit plus equipped layers.
   * 'training': appearance.wear instead of the stage outfit; no item layers, no weapon.
   * 'minimal': the reference outfit for physique inspection (shorts, plus a sports top on the
   * female frame); no layers, no weapon, no aura. buildHeroLook applies these rules.
   */
  dress?: HeroDress;
}

export type HeroDress = 'gear' | 'training' | 'minimal';

// ───────────────────────────── Combat ─────────────────────────────

export const SIM_VERSION = 1;

/** Fully resolved combat numbers for one fighter. Built from progression + items + loadout. */
export interface CombatStats {
  hp: number;
  atk: number;
  def: number;
  spd: number; // action speed multiplier, 1 = baseline
  crit: number; // 0..0.5
  critMult: number; // e.g. 1.6
  dodge: number; // 0..0.5
  counter: number; // 0..0.4 chance to counter after a dodge or block
  block: number; // 0..0.5 chance to block (fortitude)
  stamina: number; // max stamina
  staminaRegen: number; // per second
  signatureRate: number; // signature charge per second of combat and per hit
}

export interface CombatantSpec {
  id: string; // 'hero', a friend id, or a boss id
  name: string;
  kind: 'hero' | 'boss';
  stats: CombatStats;
  loadout: Loadout;
  weaponKind: NonNullable<ItemDef['weaponKind']>;
  /** Present for heroes so replays can redraw them exactly. */
  look?: HeroLook;
  bossId?: string;
}

export type DuelMode = 'boss' | 'friendly' | 'balanced';

/** Everything needed to reproduce a battle exactly. Stored with every battle record. */
export interface BattleSetup {
  simVersion: number;
  seed: number;
  mode: DuelMode;
  a: CombatantSpec; // the player's hero (left)
  b: CombatantSpec; // opponent (right)
  arenaId: string;
}

export type BattleEventType =
  | 'start'
  | 'move' // actor moves from x to x2 over dur ticks
  | 'windup' // actor begins an attack; telegraph for boss moves
  | 'strike' // contact frame: resolution follows in the same tick
  | 'hit' // damage applied (crit flag, heavy flag)
  | 'dodge' // defender evades; moves back
  | 'block' // defender blocks: reduced damage
  | 'counter' // defender immediately strikes back
  | 'stagger' // hit reaction long enough to matter
  | 'stamina-low' // actor is winded (slower, cannot dodge)
  | 'ability' // an ability activates
  | 'signature' // a signature move begins
  | 'phase' // boss phase change
  | 'ko'
  | 'end';

export interface BattleEvent {
  t: number; // tick (SIM_TICK_HZ per second)
  type: BattleEventType;
  actor: 'a' | 'b';
  target?: 'a' | 'b';
  /** Move/attack identifier, e.g. 'light', 'heavy', 'boss.slam', 'ability.ember-cleave'. */
  move?: string;
  amount?: number; // damage or heal
  crit?: boolean;
  heavy?: boolean;
  x?: number; // position (arena units) at the start of a move
  x2?: number; // destination of a move
  dur?: number; // duration in ticks (windups, moves)
  hpA?: number; // hp after this event (for HUD sync)
  hpB?: number;
  staA?: number; // stamina after this event
  staB?: number;
  phase?: number;
  text?: string; // short callout, e.g. "Counter!"
}

export const SIM_TICK_HZ = 20;

export interface BattleResult {
  winner: 'a' | 'b' | 'draw';
  ticks: number;
  events: BattleEvent[];
  summary: {
    damageA: number;
    damageB: number;
    critsA: number;
    critsB: number;
    dodgesA: number;
    dodgesB: number;
    countersA: number;
    countersB: number;
    signaturesA: number;
    signaturesB: number;
  };
}

export interface BattleRecord {
  id: string; // deterministic from setup
  at: string; // ISO time it was fought
  setup: BattleSetup;
  winner: BattleResult['winner'];
  ticks: number;
  opponentName: string;
  opponentSimulated: boolean; // true for local demo rivals and bosses
  rewardItemUid?: string;
}

// ───────────────────────────── Social ─────────────────────────────

/** What a friend can see. Never raw workouts or health data. */
export interface PublicHeroCard {
  playerId: string;
  name: string;
  simulated: boolean; // local demo rivals are always labelled simulated
  level: number;
  stage: Stage;
  archetype: Archetype;
  attributes: Attributes;
  look: HeroLook;
  combat: CombatantSpec; // as of the snapshot
  record: { wins: number; losses: number };
  snapshotAt: string;
}

// ───────────────────────────── Save ─────────────────────────────

export const SAVE_SCHEMA = 1;

export interface Settings {
  reducedMotion: 'system' | 'on' | 'off';
  sound: boolean;
  soundVolume: number; // 0..1
  units: 'metric';
  skipLongRewards: boolean;
  battleSpeed: 1 | 2 | 4;
  /** Sanctuary and inspection outfit. Combat always shows gear. Filled by the sanitiser when absent. */
  sanctuaryOutfit?: 'training' | 'gear';
}

export interface SaveData {
  trainingGoals?: import('./workouts/goals').TrainingGoals;
  schema: number;
  slot: string; // 'player' or 'demo:<profileId>'
  createdAt: string;
  updatedAt: string;
  onboarded: boolean;
  hero: Hero;
  workouts: Workout[];
  templates: WorkoutTemplate[]; // user templates (built-ins live in code)
  inventory: OwnedItem[];
  equipped: Partial<Record<EquipSlot, string>>; // slot → OwnedItem.uid
  loadout: Loadout;
  battles: BattleRecord[]; // newest last, capped
  bossesDefeated: Record<string, string>; // bossId → ISO first defeat
  seenUnlocks: string[]; // `${kind}:${id}` already celebrated
  settings: Settings;
}
