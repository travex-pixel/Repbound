// Ordered migration chain, like ASCEND's: each step lifts a raw save one schema version.
// Steps work on untyped JSON and may be lossy only where the old shape had no equivalent.
// After the chain the result is run through sanitizeSave, so steps need not be perfect on every field.
//
// Schema 0 (pre-release prototype, never shipped to players but present in early test saves):
//   {
//     version: 0,                       // 'schema' did not exist yet
//     slot?: string, created?: ISO, saved?: ISO,
//     player: { name: string, skin?: number, hair?: number },
//     log: [{ id, date: ISO, type: 'lift'|'run'|'walk'|'bike'|'swim'|'calisthenics'|'yoga'|..., minutes: number,
//             rpe?: number, km?: number }],
//     owned: string[],                  // item ids
//     wearing: Record<slot, itemId>,    // slot → item id
//     bosses: string[]                  // defeated boss ids
//   }
import type { ActivityCategory } from '../types';
import { SAVE_SCHEMA } from '../types';
import { getItem } from '../items/inventory';
import { sanitizeSave } from './sanitize';

type Raw = Record<string, unknown>;
export interface Migration {
  from: number;
  to: number;
  migrate: (raw: Raw) => Raw;
}

const isRec = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

const V0_CATEGORY: Record<string, ActivityCategory> = {
  lift: 'strength', strength: 'strength', run: 'run', walk: 'walk', bike: 'cycle', cycle: 'cycle', swim: 'swim',
  calisthenics: 'bodyweight', climb: 'bodyweight', bodyweight: 'bodyweight', racket: 'racket', tennis: 'racket',
  sport: 'sport', yoga: 'mobility', stretch: 'mobility', mobility: 'mobility',
};

function migrate0to1(raw: Raw): Raw {
  const created = typeof raw.created === 'string' ? raw.created : undefined;
  const saved = typeof raw.saved === 'string' ? raw.saved : created;
  const player = isRec(raw.player) ? raw.player : {};
  const log = Array.isArray(raw.log) ? raw.log : [];
  const owned = Array.isArray(raw.owned) ? raw.owned.filter((x): x is string => typeof x === 'string') : [];
  const wearing = isRec(raw.wearing) ? raw.wearing : {};
  const bosses = Array.isArray(raw.bosses) ? raw.bosses.filter((x): x is string => typeof x === 'string') : [];

  const inventory = owned.map((itemId) => {
    const kind = getItem(itemId)?.unlock.kind;
    return {
      uid: `${itemId}#1`,
      itemId,
      acquiredAt: created,
      source: kind === 'starter' ? 'starter' : kind === 'boss' ? 'boss' : 'progression',
    };
  });
  const equipped: Record<string, string> = {};
  for (const [slot, itemId] of Object.entries(wearing)) {
    if (typeof itemId === 'string' && owned.includes(itemId)) equipped[slot] = `${itemId}#1`;
  }
  const workouts = log.map((e) => {
    const x = isRec(e) ? e : {};
    return {
      id: x.id,
      performedAt: x.date,
      loggedAt: x.date,
      category: V0_CATEGORY[String(x.type)] ?? 'sport',
      durationMin: x.minutes,
      rpe: x.rpe,
      distanceKm: x.km,
      source: { kind: typeof raw.slot === 'string' && raw.slot.startsWith('demo:') ? 'demo' : 'manual' },
    };
  });
  const bossesDefeated: Record<string, string> = {};
  for (const b of bosses) if (saved) bossesDefeated[b] = saved;

  return {
    schema: 1,
    slot: raw.slot,
    createdAt: created,
    updatedAt: saved,
    hero: {
      name: player.name,
      appearance: { skinTone: player.skin, hairColor: player.hair, hairStyle: 0, build: 0.5, eyeColor: 0 },
      createdAt: created,
    },
    workouts,
    inventory,
    equipped,
    bossesDefeated,
  };
}

export const MIGRATIONS: Migration[] = [{ from: 0, to: 1, migrate: migrate0to1 }];

export interface MigrateResult {
  /** null when the input is unrecoverable. */
  save: import('../types').SaveData | null;
  repaired: string[];
  /** True when the save is from a newer build: shown, never overwritten. */
  readOnly: boolean;
  error?: string;
}

/** Schema version of a raw save: `schema`, else a v0 `version`, else 0 for unversioned objects. */
export function rawSchemaOf(raw: unknown): number {
  if (!isRec(raw)) return -1;
  if (typeof raw.schema === 'number') return raw.schema;
  if (typeof raw.version === 'number') return raw.version;
  return 0;
}

/** Run the migration chain then the sanitiser. Never throws. */
export function migrate(raw: unknown, nowIso: string): MigrateResult {
  const repaired: string[] = [];
  if (!isRec(raw)) return { save: null, repaired: ['save is not an object'], readOnly: false, error: 'not an object' };
  const from = rawSchemaOf(raw);
  if (!Number.isInteger(from) || from < 0) {
    return { save: null, repaired: [], readOnly: false, error: `invalid schema version ${String(from)}` };
  }

  if (from > SAVE_SCHEMA) {
    // Newer build wrote this. Show what we can; the caller must not write it back.
    const view = sanitizeSave(raw, nowIso);
    if (!view.save) return { save: null, repaired: view.repairs, readOnly: true, error: 'newer schema, unreadable' };
    return { save: { ...view.save, schema: from }, repaired: [`save is from a newer version (schema ${from}); opened read-only`], readOnly: true };
  }

  let cur: Raw = raw;
  let v = from;
  while (v < SAVE_SCHEMA) {
    const step = MIGRATIONS.find((m) => m.from === v);
    if (!step) return { save: null, repaired, readOnly: false, error: `no migration from schema ${v}` };
    try {
      cur = step.migrate(cur);
    } catch (e) {
      return { save: null, repaired, readOnly: false, error: `migration ${step.from}->${step.to} failed: ${String(e)}` };
    }
    repaired.push(`migrated schema ${step.from} -> ${step.to}`);
    v = step.to;
  }
  const res = sanitizeSave(cur, nowIso);
  if (!res.save) return { save: null, repaired: [...repaired, ...res.repairs], readOnly: false, error: 'unrecoverable' };
  return { save: res.save, repaired: [...repaired, ...res.repairs], readOnly: false };
}
