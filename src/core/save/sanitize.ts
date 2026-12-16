import { readGoals } from '../workouts/goals';
// Field-by-field save repair. Never throws; every fix is reported in `repairs` so the UI can say so.
// Unrecoverable input (not an object) yields save: null.
import { validTargets } from '../workouts/muscles';
import type {
  ActivityCategory, BodyRegion, BattleRecord, ExerciseSet, Hero, Loadout, OwnedItem, SaveData, Settings,
  Tactic, Workout, WorkoutSource, WorkoutTemplate,
} from '../types';
import { EQUIP_SLOTS, SAVE_SCHEMA } from '../types';
import { getItem } from '../items/inventory';
import { sanitizeAppearance } from '../character/appearance';
import { restoreAwards } from '../character/events';
import { readLocker } from '../character/style';
import { readVisits } from '../character/visits';
import { BATTLE_HISTORY_CAP, defaultAppearance, defaultLoadout, defaultSettings } from './schema';

/**
 * Repair an untrusted loadout: at most two distinct ability ids, one optional signature id, a known tactic.
 * Shared by the save sanitiser and the server (hero_config is sanitised with it before use). Never throws.
 */
export function sanitizeLoadout(raw: unknown, fix: (msg: string) => void = () => {}): Loadout {
  const loadout: Loadout = defaultLoadout();
  if (isRec(raw)) {
    const l = raw;
    if (Array.isArray(l.abilities)) loadout.abilities = [...new Set(l.abilities.filter(isStr))].slice(0, 2);
    else fix('loadout.abilities invalid: reset');
    if (isStr(l.signature)) loadout.signature = l.signature;
    else if (l.signature !== undefined) fix('loadout.signature invalid: reset');
    if (TACTICS.includes(l.tactic as Tactic)) loadout.tactic = l.tactic as Tactic;
    else fix('loadout.tactic invalid: reset to measured');
  } else fix('loadout invalid: reset');
  return loadout;
}

export interface SanitizeResult {
  save: SaveData | null;
  repairs: string[];
}

const CATEGORIES: readonly ActivityCategory[] = ['strength', 'run', 'walk', 'cycle', 'swim', 'bodyweight', 'racket', 'sport', 'mobility'];
const REGIONS: readonly BodyRegion[] = ['upper', 'lower', 'full', 'core'];
const TACTICS: readonly Tactic[] = ['aggressive', 'measured', 'defensive'];

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIso = (v: unknown): v is string => isStr(v) && Number.isFinite(Date.parse(v));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function sanitizeSave(raw: unknown, nowIso: string): SanitizeResult {
  const repairs: string[] = [];
  if (!isRec(raw)) return { save: null, repairs: ['save is not an object'] };
  const fix = (msg: string) => repairs.push(msg);

  const slot = isStr(raw.slot) && raw.slot ? raw.slot : (fix('slot missing: set to "player"'), 'player');
  const createdAt = isIso(raw.createdAt) ? raw.createdAt : (fix('createdAt invalid: reset'), nowIso);
  const updatedAt = isIso(raw.updatedAt) ? raw.updatedAt : (fix('updatedAt invalid: reset'), createdAt);

  // hero
  let hero: Hero;
  if (isRec(raw.hero)) {
    const h = raw.hero;
    const appearance = sanitizeAppearance(h.appearance, fix);
    const lake = readVisits(h.lake, fix);
    let name = 'Wanderer';
    if (isStr(h.name) && h.name.trim()) name = h.name.trim().slice(0, 24);
    else fix('hero.name invalid: reset to "Wanderer"');
    hero = {
      ...(lake ? { lake } : {}),
      name,
      appearance,
      createdAt: isIso(h.createdAt) ? h.createdAt : createdAt,
    };
    readLocker(h.locker, hero, fix);
    restoreAwards(h.awards, hero, fix);
  } else {
    fix('hero missing: default hero created');
    hero = { name: 'Wanderer', appearance: defaultAppearance(), createdAt };
  }

  // workouts
  const workouts: Workout[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.workouts)) {
    raw.workouts.forEach((w, i) => {
      const res = sanitizeWorkout(w, i, slot.startsWith('demo:') ? 'demo' : 'manual');
      if ('drop' in res) return void fix(res.drop);
      if (seen.has(res.workout.id)) return void fix(`workout ${res.workout.id} dropped: duplicate id`);
      seen.add(res.workout.id);
      for (const n of res.notes) fix(n);
      workouts.push(res.workout);
    });
  } else if (raw.workouts !== undefined) fix('workouts not a list: reset');

  // templates (shallow: id, name, category, duration)
  const templates: WorkoutTemplate[] = [];
  if (Array.isArray(raw.templates)) {
    for (const t of raw.templates) {
      if (isRec(t) && isStr(t.id) && isStr(t.name) && CATEGORIES.includes(t.category as ActivityCategory) && isNum(t.durationMin)) {
        templates.push({ ...(t as unknown as WorkoutTemplate), builtIn: false });
      } else fix('a template was invalid and dropped');
    }
  }

  // inventory (unknown item ids are kept: a manifest item may not be registered yet)
  const inventory: OwnedItem[] = [];
  const uids = new Set<string>();
  if (Array.isArray(raw.inventory)) {
    for (const o of raw.inventory) {
      if (!isRec(o) || !isStr(o.uid) || !isStr(o.itemId) || !o.uid || !o.itemId) { fix('an inventory entry was invalid and dropped'); continue; }
      if (uids.has(o.uid)) { fix(`inventory ${o.uid} dropped: duplicate uid`); continue; }
      uids.add(o.uid);
      const source = (['starter', 'progression', 'boss', 'pipeline-demo'] as const).find((s) => s === o.source);
      if (!source) fix(`inventory ${o.uid}: source invalid, set to progression`);
      inventory.push({ uid: o.uid, itemId: o.itemId, acquiredAt: isIso(o.acquiredAt) ? o.acquiredAt : createdAt, source: source ?? 'progression' });
    }
  } else if (raw.inventory !== undefined) fix('inventory not a list: reset');

  // equipped: must be an owned uid whose item fits the slot
  const equipped: SaveData['equipped'] = {};
  if (isRec(raw.equipped)) {
    for (const slotId of EQUIP_SLOTS) {
      const uid = raw.equipped[slotId];
      if (uid === undefined) continue;
      const owned = isStr(uid) ? inventory.find((o) => o.uid === uid) : undefined;
      const def = owned && getItem(owned.itemId);
      if (!owned) fix(`equipped.${slotId} dropped: not owned`);
      else if (def && def.slot !== slotId) fix(`equipped.${slotId} dropped: item belongs to slot ${def.slot}`);
      else equipped[slotId] = owned.uid;
    }
  } else if (raw.equipped !== undefined) fix('equipped invalid: reset');

  const loadout = sanitizeLoadout(raw.loadout, fix);

  // battles (shallow check, newest last, capped)
  let battles: BattleRecord[] = [];
  if (Array.isArray(raw.battles)) {
    battles = raw.battles.filter((b): b is BattleRecord => isRec(b) && isStr(b.id) && isIso(b.at) && isRec(b.setup));
    if (battles.length !== raw.battles.length) fix(`${raw.battles.length - battles.length} battle record(s) invalid and dropped`);
    if (battles.length > BATTLE_HISTORY_CAP) { battles = battles.slice(-BATTLE_HISTORY_CAP); fix('battle history trimmed'); }
  }

  const bossesDefeated: Record<string, string> = {};
  if (isRec(raw.bossesDefeated)) {
    for (const [k, v] of Object.entries(raw.bossesDefeated)) {
      if (isIso(v)) bossesDefeated[k] = v; else fix(`bossesDefeated.${k} invalid and dropped`);
    }
  }

  const seenUnlocks = Array.isArray(raw.seenUnlocks) ? [...new Set(raw.seenUnlocks.filter(isStr))] : [];

  // settings
  const settings: Settings = defaultSettings();
  if (isRec(raw.settings)) {
    const s = raw.settings;
    if (s.reducedMotion === 'system' || s.reducedMotion === 'on' || s.reducedMotion === 'off') settings.reducedMotion = s.reducedMotion;
    else if (s.reducedMotion !== undefined) fix('settings.reducedMotion invalid: reset');
    if (typeof s.sound === 'boolean') settings.sound = s.sound; else if (s.sound !== undefined) fix('settings.sound invalid: reset');
    if (isNum(s.soundVolume)) settings.soundVolume = clamp(s.soundVolume, 0, 1); else if (s.soundVolume !== undefined) fix('settings.soundVolume invalid: reset');
    if (typeof s.skipLongRewards === 'boolean') settings.skipLongRewards = s.skipLongRewards; else if (s.skipLongRewards !== undefined) fix('settings.skipLongRewards invalid: reset');
    if (s.battleSpeed === 1 || s.battleSpeed === 2 || s.battleSpeed === 4) settings.battleSpeed = s.battleSpeed;
    else if (s.battleSpeed !== undefined) fix('settings.battleSpeed invalid: reset');
    if (s.sanctuaryOutfit === 'training' || s.sanctuaryOutfit === 'gear') settings.sanctuaryOutfit = s.sanctuaryOutfit;
    else if (s.sanctuaryOutfit !== undefined) fix('settings.sanctuaryOutfit invalid: reset');
  } else fix('settings invalid: defaults used');

  const save: SaveData = {
    ...(raw.trainingGoals !== undefined ? { trainingGoals: readGoals(raw.trainingGoals, fix) } : {}),
    schema: SAVE_SCHEMA,
    slot,
    createdAt,
    updatedAt,
    onboarded: typeof raw.onboarded === 'boolean' ? raw.onboarded : workouts.length > 0,
    hero,
    workouts,
    templates,
    inventory,
    equipped,
    loadout,
    battles,
    bossesDefeated,
    seenUnlocks,
    settings,
  };
  return { save, repairs };
}

type WorkoutResult = { workout: Workout; notes: string[] } | { drop: string };

/** Validate one workout. Unusable entries are dropped with a note; recoverable fields are repaired. */
export function sanitizeWorkout(w: unknown, index = 0, fallbackSource: 'manual' | 'demo' = 'manual'): WorkoutResult {
  if (!isRec(w)) return { drop: `workout #${index} dropped: not an object` };
  if (!isStr(w.id) || !w.id) return { drop: `workout #${index} dropped: no id` };
  const id = w.id;
  if (!isIso(w.performedAt)) return { drop: `workout ${id} dropped: performedAt is not a date` };
  if (!CATEGORIES.includes(w.category as ActivityCategory)) return { drop: `workout ${id} dropped: unknown category` };
  if (!isNum(w.durationMin) || w.durationMin < 1 || w.durationMin > 600) return { drop: `workout ${id} dropped: duration outside 1..600` };

  const notes: string[] = [];
  const out: Workout = {
    id,
    performedAt: w.performedAt,
    loggedAt: isIso(w.loggedAt) ? w.loggedAt : w.performedAt,
    category: w.category as ActivityCategory,
    durationMin: w.durationMin,
    source: { kind: fallbackSource },
  };
  if (!isIso(w.loggedAt)) notes.push(`workout ${id}: loggedAt reset`);

  if (isStr(w.title)) out.title = w.title.slice(0, 80);
  if (isStr(w.notes)) out.notes = w.notes.slice(0, 2000);
  if (isStr(w.templateId)) out.templateId = w.templateId;
  if (w.rpe !== undefined) {
    if (isNum(w.rpe)) out.rpe = clamp(w.rpe, 1, 10); else notes.push(`workout ${id}: rpe invalid, removed`);
  }
  if (w.distanceKm !== undefined) {
    if (isNum(w.distanceKm) && w.distanceKm >= 0 && w.distanceKm <= 1000) out.distanceKm = w.distanceKm;
    else notes.push(`workout ${id}: distanceKm invalid, removed`);
  }
  if (w.targets !== undefined) {
    if (w.category === 'strength' && validTargets(w.targets) && !(Array.isArray(w.exercises) && w.exercises.length)) out.targets = [...w.targets];
    else notes.push('Invalid strength targets removed');
  }
  if (w.region !== undefined) {
    if (REGIONS.includes(w.region as BodyRegion)) out.region = w.region as BodyRegion; else notes.push(`workout ${id}: region invalid, removed`);
  }
  if (w.exercises !== undefined) {
    if (Array.isArray(w.exercises)) {
      const ex: ExerciseSet[] = [];
      for (const e of w.exercises) {
        if (isRec(e) && isStr(e.exerciseId) && isNum(e.sets) && isNum(e.reps)) {
          const set: ExerciseSet = { exerciseId: e.exerciseId, sets: clamp(Math.round(e.sets), 1, 20), reps: clamp(Math.round(e.reps), 1, 100) };
          if (isNum(e.loadKg) && e.loadKg >= 0 && e.loadKg <= 1000) set.loadKg = e.loadKg;
          if(isStr(e.note)) set.note=e.note.slice(0,400);
          for(const key of ['seconds','metres','assistanceKg'] as const)
            if(isNum(e[key])&&e[key]>=0&&e[key]<=100000) set[key]=e[key];
          ex.push(set);
        } else notes.push(`workout ${id}: an exercise was invalid and dropped`);
      }
      out.exercises = ex;
    } else notes.push(`workout ${id}: exercises invalid, removed`);
  }
  out.source = sanitizeSource(w.source, id, notes, fallbackSource);
  return { workout: out, notes };
}

function sanitizeSource(s: unknown, id: string, notes: string[], fallback: 'manual' | 'demo'): WorkoutSource {
  if (isRec(s)) {
    if (s.kind === 'manual') return { kind: 'manual' };
    if (s.kind === 'demo') return { kind: 'demo' };
    if (s.kind === 'external' && isStr(s.provider) && isStr(s.externalId)) {
      return { kind: 'external', provider: s.provider, externalId: s.externalId, verified: s.verified === true };
    }
  }
  notes.push(`workout ${id}: source invalid, set to ${fallback}`);
  return { kind: fallback };
}
