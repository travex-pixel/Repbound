import { readGoals, type TrainingGoals } from '../core/workouts/goals';
// The game store: the one place where the save, the workout ledger, derived progress, inventory,
// battles and settings meet. Framework-agnostic (React binds through ./react.ts). Every rule lives in
// src/core; this file only sequences them and persists the result.

import {fromHevy,priorImport} from '../core/workouts/hevy';
import { collect, type AwardAction } from '../core/character/events';
import {restyle,type StyleAction} from '../core/character/style';
import type {
  AbilityDef, BattleRecord, BattleResult, BattleSetup, CombatStats, DuelMode, EquipSlot, Hero, HeroLook,
  ItemDef, Loadout, ProgressState, SaveData, Settings, VitalityInfo, Workout,
} from '../core/types';
import { SIM_VERSION } from '../core/types';
import { computeProgress, computeVitality, diffProgress, type ProgressDiff } from '../core/progression';
import { buildHeroLook } from '../core/character';
import { updateLake, type LakeAction } from '../core/character/book';
import { validateWorkout } from '../core/workouts';
import {
  availableAbilities, equipItem, equippedItemDefs, getItem, grantItem, allItems, syncProgressionItems,
  unequipItem, validateLoadout,
} from '../core/items/inventory';
import { newSave, PLAYER_SLOT } from '../core/save/schema';
import { SaveStore, type StorageLike } from '../core/save/store';
import { generateDemoProfile, saveFromDemo, type DemoProfileId } from '../core/demo/profiles';
import { bossCombatant, heroCombatant, heroCombatStats, normaliseForBalanced } from '../core/combat/stats';
import { runBattle } from '../core/combat/sim';
import { forecast } from '../core/combat/forecast';
import { hashSeed } from '../core/rng';
import { newId, type Clock } from './clock';

export const READ_ONLY_TRAINING = 'Open the newer version of REPBOUND to log or change workouts.';

export const BOSS_TIERS = [
  { tier: 1 as const, name: 'Dormant', minLevel: 1 },
  { tier: 2 as const, name: 'Awakened', minLevel: 6 },
  { tier: 3 as const, name: 'Unbound', minLevel: 15 },
];

export interface Derived {
  progress: ProgressState;
  vitality: VitalityInfo;
  equipped: ItemDef[];
  look: HeroLook;
  loadout: Loadout;
  abilities: AbilityDef[];
  combat: CombatStats;
}

/** A workout's reward, queued for the Forge sequence. */
export interface RewardEvent {
  id: string;
  kind: 'logged' | 'edited' | 'deleted';
  workout: Workout | null;
  diff: ProgressDiff;
  before: ProgressState;
  after: ProgressState;
  lookBefore: HeroLook;
  lookAfter: HeroLook;
  newItemIds: string[];
  removedItemIds: string[];
}

export interface BattleOutcome {
  record: BattleRecord;
  result: BattleResult;
  rewardItemId?: string;
  firstDefeat: boolean;
}

export interface GameState {
  phase: 'boot' | 'new' | 'ready';
  slot: string;
  isDemo: boolean;
  readOnly: boolean;
  repaired: string[];
  save: SaveData | null;
  derived: Derived | null;
  rewards: RewardEvent[];
  storageError: string | null;
}

type Listener = () => void;
const LAST_SLOT_KEY = 'repbound:last-slot';

export function derive(save: SaveData, nowIso: string): Derived {
  const progress = computeProgress(save.workouts);
  const equipped = equippedItemDefs(save);
  const look = buildHeroLook(save.hero, progress, equipped);
  return {
    progress,
    vitality: computeVitality(save.workouts, nowIso),
    equipped,
    look,
    loadout: validateLoadout(save.loadout, progress),
    abilities: availableAbilities(progress),
    combat: heroCombatStats(progress, equipped),
  };
}

export class GameStore {
  private state: GameState = {
    phase: 'boot', slot: PLAYER_SLOT, isDemo: false, readOnly: false, repaired: [], save: null, derived: null,
    rewards: [], storageError: null,
  };
  private listeners = new Set<Listener>();
  private readonly saves: SaveStore;

  constructor(private readonly storage: StorageLike, readonly clock: Clock) {
    this.saves = new SaveStore(storage);
  }

  // ───────── subscription ─────────
  getState = (): GameState => this.state;
  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  private set(patch: Partial<GameState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }

  // ───────── lifecycle ─────────
  /** Load the last used slot (player by default). Returns the phase. */
  boot(): GameState['phase'] {
    let slot = PLAYER_SLOT;
    try { slot = this.storage.getItem(LAST_SLOT_KEY) || PLAYER_SLOT; } catch { /* storage unavailable */ }
    if (!this.loadSlot(slot) && slot !== PLAYER_SLOT) this.loadSlot(PLAYER_SLOT);
    if (!this.state.save) this.set({ phase: 'new', slot: PLAYER_SLOT, isDemo: false });
    return this.state.phase;
  }

  private loadSlot(slot: string): boolean {
    const now = this.clock();
    const res = this.saves.load(slot, now);
    if (!res) return false;
    let save = res.save;
    const progress = computeProgress(save.workouts);
    save = syncProgressionItems(save, progress, now);
    this.set({
      phase: 'ready', slot, isDemo: slot.startsWith('demo:'), readOnly: res.readOnly, repaired: res.repaired,
      save, derived: derive(save, now), rewards: [],
    });
    this.rememberSlot(slot);
    return true;
  }

  private rememberSlot(slot: string) {
    try { this.storage.setItem(LAST_SLOT_KEY, slot); } catch { /* ignore */ }
  }

  private commit(save: SaveData, extra: Partial<GameState> = {}) {
    const now = this.clock();
    let stored = save;
    let storageError: string | null = null;
    if (!this.state.readOnly) {
      const out = this.saves.save(save, now);
      if (out.ok) stored = out.save;
      else storageError = out.message;
    }
    this.set({ save: stored, derived: derive(stored, now), storageError, ...extra });
  }

  /** Recompute "now"-dependent values (vitality) without changing the save. */
  refresh() {
    if (this.state.save) this.set({ derived: derive(this.state.save, this.clock()) });
  }

  createHero(hero: Omit<Hero, 'createdAt'>): void {
    const now = this.clock();
    const save = newSave(PLAYER_SLOT, { ...hero, createdAt: now }, now);
    this.set({ slot: PLAYER_SLOT, isDemo: false, readOnly: false, repaired: [], phase: 'ready', rewards: [] });
    this.rememberSlot(PLAYER_SLOT);
    this.commit(save);
  }

  hasPlayerSave(): boolean {
    return this.saves.listSlots().includes(PLAYER_SLOT);
  }

  // ───────── demo profiles ─────────
  enterDemo(id: DemoProfileId): void {
    const now = this.clock();
    const profile = generateDemoProfile(id, now);
    let save = saveFromDemo(profile, now);
    save = { ...save, onboarded: true };
    save = syncProgressionItems(save, computeProgress(save.workouts), now);
    save = autoEquipBest(save);
    this.set({ slot: save.slot, isDemo: true, readOnly: false, repaired: [], phase: 'ready', rewards: [] });
    this.rememberSlot(save.slot);
    this.commit(save);
  }

  exitDemo(): void {
    if (!this.state.isDemo) return;
    this.set({ save: null, derived: null, rewards: [] });
    if (!this.loadSlot(PLAYER_SLOT)) this.set({ phase: 'new', slot: PLAYER_SLOT, isDemo: false });
  }

  // ───────── workouts ─────────
  setTrainingGoals(goals: TrainingGoals) {
    const save = this.requireSave();
    if (this.state.isDemo || this.state.readOnly) throw Error('Goals are read-only.');
    const trainingGoals = readGoals(goals, (message) => { throw Error(message); });
    this.commit({ ...save, trainingGoals });
  }

  removeRoutine(template: SaveData['templates'][number]) {
    const save = this.requireSave();
    if (this.state.isDemo || this.state.readOnly || template.builtIn) return;
    this.commit({ ...save, templates: save.templates.filter(t => t !== template) });
  }

  reviseRoutine(source:import('../core/types').WorkoutTemplate,edited:import('../core/types').WorkoutTemplate,copy:boolean){
    const save=this.requireSave();
    if(this.state.readOnly||this.state.isDemo||!save.templates.includes(source)||!edited.name.trim()||!edited.exercises?.length)throw Error('Reopen the saved routine.');
    const templates=copy?[...save.templates,{...edited,id:newId('routine')}]:save.templates.map(t=>t===source?edited:t)
    this.commit({...save,templates})
  }

  saveRoutine(workoutId: string, name: string) {
    const save = this.requireSave();
    const w = save.workouts.find(row => row.id === workoutId);
    if (this.state.isDemo || this.state.readOnly || !w || (w.source.kind !== 'manual' && !fromHevy(w)) || !w.exercises?.length || !name.trim()) {
      throw Error('Choose a completed gym session and give the routine a name.');
    }
    this.commit({ ...save, templates: [...save.templates, {
      id: newId('routine'), name: name.trim().slice(0, 80), category: w.category, durationMin: w.durationMin,
      exercises: w.exercises.map(set => ({ ...set })), builtIn: false,
    }] });
  }

  logWorkout(draft: Omit<Workout, 'id' | 'loggedAt' | 'source'> & { id?: string }, hevyId?:string):
    { ok: true; reward: RewardEvent } | { ok: false; errors: string[] } {
    if (this.state.readOnly) return { ok: false, errors: [READ_ONLY_TRAINING] };
    const save = this.requireSave();
    const now = this.clock();
    if(hevyId && (this.state.isDemo||!/^hevy:\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(hevyId)||draft.category!=='strength'||!draft.exercises?.length||Date.parse(draft.performedAt)>Date.parse(now)))return {ok:false,errors:['Check the workout time and sets.']}
    if(hevyId && priorImport(save.workouts,hevyId,draft.performedAt))
      return {ok:false,errors:['This time is already in History.']}
    const candidate: Workout = {
      ...draft, id: hevyId ?? draft.id ?? newId('w'), loggedAt: now, source: hevyId? {kind:'external',provider:'hevy',externalId:hevyId,verified:false}:this.state.isDemo ? { kind: 'demo' } : { kind: 'manual' },
    };
    const v = validateWorkout(candidate);
    if (!v.ok) return { ok: false, errors: v.errors };
    if (save.workouts.some((w) => w.id === candidate.id)) return { ok: false, errors: ['This workout was already logged.'] };
    const reward = this.applyLedger(save, [...save.workouts, v.workout], 'logged', v.workout);
    return { ok: true, reward };
  }

  editWorkout(id: string, patch: Partial<Omit<Workout, 'id' | 'source'>>):
    { ok: true; reward: RewardEvent } | { ok: false; errors: string[] } {
    if (this.state.readOnly) return { ok: false, errors: [READ_ONLY_TRAINING] };
    const save = this.requireSave();
    const old = save.workouts.find((w) => w.id === id);
    if (!old) return { ok: false, errors: ['That workout no longer exists.'] };
    const next: Workout = { ...old, ...patch, id, source: old.source, loggedAt: this.clock() };
    const v = validateWorkout(next);
    if (!v.ok) return { ok: false, errors: v.errors };
    const reward = this.applyLedger(save, save.workouts.map((w) => (w.id === id ? v.workout : w)), 'edited', v.workout);
    return { ok: true, reward };
  }

  deleteWorkout(id: string): RewardEvent | null {
    if (this.state.readOnly) return null;
    const save = this.requireSave();
    if (!save.workouts.some((w) => w.id === id)) return null;
    return this.applyLedger(save, save.workouts.filter((w) => w.id !== id), 'deleted', null);
  }

  private applyLedger(save: SaveData, workouts: Workout[], kind: RewardEvent['kind'], workout: Workout | null): RewardEvent {
    const now = this.clock();
    const before = this.state.derived!.progress;
    const lookBefore = this.state.derived!.look;
    const after = computeProgress(workouts);
    const ownedBefore = new Set(save.inventory.map((i) => i.itemId));
    let next: SaveData = { ...save, workouts };
    next = syncProgressionItems(next, after, now);
    const ownedAfter = new Set(next.inventory.map((i) => i.itemId));
    const newItemIds = [...ownedAfter].filter((i) => !ownedBefore.has(i));
    const removedItemIds = [...ownedBefore].filter((i) => !ownedAfter.has(i));
    const lookAfter = buildHeroLook(next.hero, after, equippedItemDefs(next));
    const event: RewardEvent = {
      id: newId('r'), kind, workout, diff: diffProgress(before, after), before, after, lookBefore, lookAfter,
      newItemIds, removedItemIds,
    };
    this.commit(next, { rewards: [...this.state.rewards, event] });
    return event;
  }

  consumeReward(id: string) {
    this.set({ rewards: this.state.rewards.filter((r) => r.id !== id) });
  }

  // ───────── equipment and loadout ─────────
  equip(uid: string) { this.commit(equipItem(this.requireSave(), uid)); }
  unequip(slot: EquipSlot) { this.commit(unequipItem(this.requireSave(), slot)); }
  setLoadout(loadout: Loadout) {
    const save = this.requireSave();
    this.commit({ ...save, loadout: validateLoadout(loadout, this.state.derived!.progress) });
  }

  // ───────── battles ─────────
  heroSpec(mode: DuelMode = 'friendly') {
    const save = this.requireSave();
    const d = this.state.derived!;
    const spec = heroCombatant({
      id: 'hero', name: save.hero.name, stats: d.combat, loadout: d.loadout,
      weaponKind: d.look.weaponKind, look: d.look,
    });
    return mode === 'balanced' ? normaliseForBalanced(spec, d.progress.attributes, d.progress.level) : spec;
  }

  bossSetup(tier: 1 | 2 | 3, seed: number): BattleSetup {
    return {
      simVersion: SIM_VERSION, seed, mode: 'boss', a: this.heroSpec('friendly'),
      b: bossCombatant('anvilheart', tier), arenaId: 'wilds',
    };
  }

  /** Real-sim forecast: fights the boss headless with fixed seeds (never adjusts the boss). */
  bossForecast(tier: 1 | 2 | 3) {
    const { seed: _s, ...rest } = this.bossSetup(tier, 0);
    return forecast(rest, [11, 23, 37, 51, 67, 89, 101, 131]);
  }

  nextSeed(label: string): number {
    const save = this.requireSave();
    return hashSeed(save.slot, label, save.battles.length, this.clock());
  }

  fightBoss(tier: 1 | 2 | 3): BattleOutcome {
    const setup = this.bossSetup(tier, this.nextSeed(`boss${tier}`));
    return this.resolveBattle(setup, `Anvilheart (${BOSS_TIERS[tier - 1].name})`, true, `anvilheart:${tier}`);
  }

  fightOpponent(setup: BattleSetup, opponentName: string, simulated: boolean): BattleOutcome {
    return this.resolveBattle(setup, opponentName, simulated, null);
  }

  private resolveBattle(setup: BattleSetup, opponentName: string, simulated: boolean, bossKey: string | null): BattleOutcome {
    let save = this.requireSave();
    const now = this.clock();
    const result = runBattle(setup);
    let rewardItemId: string | undefined;
    let firstDefeat = false;
    if (bossKey && result.winner === 'a') {
      firstDefeat = !save.bossesDefeated[bossKey];
      if (firstDefeat) {
        save = { ...save, bossesDefeated: { ...save.bossesDefeated, [bossKey]: now } };
        const drop = allItems().find((i) => i.unlock.kind === 'boss' && i.unlock.bossId === bossKey);
        if (drop) {
          save = grantItem(save, drop.id, 'boss', now);
          rewardItemId = drop.id;
        }
      }
    }
    const record: BattleRecord = {
      id: `b-${setup.seed.toString(36)}-${save.battles.length}`, at: now, setup, winner: result.winner,
      ticks: result.ticks, opponentName, opponentSimulated: simulated,
      rewardItemUid: rewardItemId ? save.inventory.find((i) => i.itemId === rewardItemId)?.uid : undefined,
    };
    save = { ...save, battles: [...save.battles, record].slice(-50) };
    this.commit(save);
    return { record, result, rewardItemId, firstDefeat };
  }

  replay(recordId: string): { record: BattleRecord; result: BattleResult } | null {
    const record = this.state.save?.battles.find((b) => b.id === recordId);
    return record ? { record, result: runBattle(record.setup) } : null;
  }

  // ───────── settings and onboarding ─────────
  updateSettings(patch: Partial<Settings>) {
    const save = this.requireSave();
    this.commit({ ...save, settings: { ...save.settings, ...patch } });
  }
  completeOnboarding() { this.commit({ ...this.requireSave(), onboarded: true }); }
  markSeen(keys: string[]) {
    const save = this.requireSave();
    const seen = new Set(save.seenUnlocks);
    keys.forEach((k) => seen.add(k));
    this.commit({ ...save, seenUnlocks: [...seen] });
  }
  style(action:StyleAction) {
    if (this.state.readOnly || this.state.isDemo) return;
    const save = this.requireSave();
    const hero = restyle(save.hero,action);
    if (hero !== save.hero) this.commit({ ...save, hero });
  }
  award(action: AwardAction) {
    if (this.state.readOnly || this.state.isDemo) return;
    const save = this.requireSave();
    const hero = collect(save.hero, action, this.clock());
    if (hero !== save.hero) this.commit({ ...save, hero });
  }
  visitLake(action: LakeAction) {
    if (this.state.readOnly || this.state.isDemo) return;
    const save = this.requireSave();
    const hero = updateLake(save.hero, this.clock(), action);
    if (hero !== save.hero) this.commit({ ...save, hero });
  }

  personalise(name: string, appearance: Hero['appearance']) {
    if (this.state.readOnly || this.state.isDemo) return;
    const save = this.requireSave();
    this.commit({ ...save, hero: { ...save.hero, name: name.trim().slice(0, 24) || save.hero.name, appearance } });
  }

  renameHero(name: string) {
    const save = this.requireSave();
    this.commit({ ...save, hero: { ...save.hero, name: name.trim().slice(0, 24) || save.hero.name } });
  }

  exportSave(): string | null { return this.saves.exportJson(this.state.slot, this.clock()); }
  importSave(text: string) {
    const out = this.saves.importJson(text, this.clock(), PLAYER_SLOT);
    if (out.ok) this.loadSlot(PLAYER_SLOT);
    return out;
  }
  resetPlayer() {
    this.saves.deleteSlot(PLAYER_SLOT);
    for (const key of ['repbound:before-athlete-restore','repbound:athlete-diary','repbound:athlete-adult-v1','repbound:athlete:gym','repbound:athlete:favourites','repbound:athlete:hoops','repbound:athlete:dinks','repbound:athlete:split','repbound:athlete:splits','repbound:athlete:music','repbound:athlete:cadence','repbound:athlete:fixed','repbound:athlete:goal']) this.storage.removeItem(key);
    this.set({ phase: 'new', slot: PLAYER_SLOT, isDemo: false, save: null, derived: null, rewards: [] });
  }

  private requireSave(): SaveData {
    if (!this.state.save) throw new Error('No hero loaded');
    return this.state.save;
  }
}

/** Equip the highest-rarity owned item per slot (used for demo heroes). */
export function autoEquipBest(save: SaveData): SaveData {
  const rank = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 } as const;
  let out = save;
  const bySlot = new Map<string, { uid: string; r: number }>();
  for (const owned of save.inventory) {
    const def = getItem(owned.itemId);
    if (!def) continue;
    const r = rank[def.rarity];
    const cur = bySlot.get(def.slot);
    if (!cur || r > cur.r) bySlot.set(def.slot, { uid: owned.uid, r });
  }
  for (const { uid } of bySlot.values()) out = equipItem(out, uid);
  return out;
}
