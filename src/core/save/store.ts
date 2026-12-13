// SaveStore over a localStorage-like interface. Time is always passed in; nothing here reads a clock.
//   repbound:save:<slot>    primary
//   repbound:backup:<slot>  copy of the previous primary, rotated at most once per BACKUP_INTERVAL_S
//                           (measured between the two saves' updatedAt) and only from a primary that validates
import type { SaveData } from '../types';
import { SAVE_SCHEMA } from '../types';
import { migrate, rawSchemaOf } from './migrations';
import { defaultAppearance, newSave } from './schema';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

export const SAVE_PREFIX = 'repbound:save:';
export const BACKUP_PREFIX = 'repbound:backup:';
export const BACKUP_INTERVAL_S = 60;
export const EXPORT_FORMAT = 'repbound-save';

export interface LoadResult {
  save: SaveData;
  repaired: string[];
  readOnly: boolean;
  source: 'primary' | 'backup';
  /** Original JSON for lossless export when this build can only read a partial view. */
  readOnlyJson?: string;
}

export type SaveOutcome =
  | { ok: true; save: SaveData; backedUp: boolean }
  | { ok: false; reason: 'read-only' | 'storage-error'; message: string };

export type ImportOutcome =
  | { ok: true; save: SaveData; repaired: string[] }
  | { ok: false; error: string };

/** In-memory StorageLike for tests and non-browser hosts. */
export function createMemoryStorage(): StorageLike & { dump(): Record<string, string> } {
  const m = new Map<string, string>();
  return {
    getItem: (k) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    dump: () => Object.fromEntries(m),
  };
}

function parse(text: string | null): unknown {
  if (text === null) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** An import needs something to restore beyond defaults supplied during repair. */
function hasPlayerData(body: unknown, save: SaveData): boolean {
  if (!isRecord(body)) return false;
  const hero = rawSchemaOf(body) === 0 ? body.player : body.hero;
  return (isRecord(hero) && typeof hero.name === 'string' && hero.name.trim().length > 0)
    || save.workouts.length > 0 || save.inventory.length > 0 || save.battles.length > 0
    || save.templates.length > 0 || save.seenUnlocks.length > 0 || Object.keys(save.bossesDefeated).length > 0;
}

export class SaveStore {
  constructor(private readonly storage: StorageLike) {}

  /** Load a slot. Corrupt primary falls back to the backup (with a repair note). Null if nothing usable. */
  load(slot: string, nowIso: string): LoadResult | null {
    const rawPrimary = this.storage.getItem(SAVE_PREFIX + slot);
    if (rawPrimary !== null) {
      const res = migrate(parse(rawPrimary), nowIso);
      if (res.save) {
        return {
          save: res.save, repaired: res.repaired, readOnly: res.readOnly, source: 'primary',
          readOnlyJson: res.readOnly ? rawPrimary : undefined,
        };
      }
    }
    const rawBackup = this.storage.getItem(BACKUP_PREFIX + slot);
    if (rawBackup !== null) {
      const res = migrate(parse(rawBackup), nowIso);
      if (res.save && !res.readOnly) {
        const why = rawPrimary === null ? 'primary save missing' : 'primary save was corrupt';
        return { save: res.save, repaired: [`${why}: restored from backup`, ...res.repaired], readOnly: false, source: 'backup' };
      }
    }
    return null;
  }

  /** True if the stored primary was written by a newer build (it must not be overwritten). */
  isReadOnly(slot: string): boolean {
    const raw = parse(this.storage.getItem(SAVE_PREFIX + slot));
    return raw !== undefined && rawSchemaOf(raw) > SAVE_SCHEMA;
  }

  /** Write a save, stamping updatedAt = nowIso. Refuses to overwrite a newer-schema primary. */
  save(data: SaveData, nowIso: string, opts: { forceBackup?: boolean } = {}): SaveOutcome {
    if (data.schema > SAVE_SCHEMA || this.isReadOnly(data.slot)) {
      return { ok: false, reason: 'read-only', message: 'This save is from a newer version and is opened read-only.' };
    }
    const stamped: SaveData = { ...data, updatedAt: nowIso };
    let backedUp = false;
    try {
      backedUp = this.rotateBackup(data.slot, nowIso, !!opts.forceBackup);
      this.storage.setItem(SAVE_PREFIX + data.slot, JSON.stringify(stamped));
    } catch (e) {
      return { ok: false, reason: 'storage-error', message: String(e) };
    }
    return { ok: true, save: stamped, backedUp };
  }

  private rotateBackup(slot: string, nowIso: string, force: boolean): boolean {
    const rawPrimary = this.storage.getItem(SAVE_PREFIX + slot);
    if (rawPrimary === null) return false;
    // Only a primary that parses, migrates to the current schema and needs no repair is worth keeping.
    const primary = migrate(parse(rawPrimary), nowIso);
    if (!primary.save || primary.readOnly || primary.repaired.length > 0) return false;
    if (!force) {
      const rawBackup = parse(this.storage.getItem(BACKUP_PREFIX + slot));
      const prev = rawBackup === undefined ? null : migrate(rawBackup, nowIso).save;
      if (prev) {
        const gap = (Date.parse(primary.save.updatedAt) - Date.parse(prev.updatedAt)) / 1000;
        if (gap < BACKUP_INTERVAL_S) return false;
      }
    }
    this.storage.setItem(BACKUP_PREFIX + slot, rawPrimary);
    return true;
  }

  listSlots(): string[] {
    const slots: string[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const k = this.storage.key(i);
      if (k && k.startsWith(SAVE_PREFIX)) slots.push(k.slice(SAVE_PREFIX.length));
    }
    return slots.sort();
  }

  deleteSlot(slot: string): void {
    this.storage.removeItem(SAVE_PREFIX + slot);
    this.storage.removeItem(BACKUP_PREFIX + slot);
  }

  /** Pretty JSON envelope of the loaded save; null if the slot cannot be loaded. */
  exportJson(slot: string, nowIso: string): string | null {
    const loaded = this.load(slot, nowIso);
    if (!loaded) return null;
    if (loaded.readOnlyJson !== undefined) {
      // Keep the validated JSON verbatim, including numeric literals this build cannot represent.
      return `{"format":"${EXPORT_FORMAT}","schema":${loaded.save.schema},"save":${loaded.readOnlyJson}}`;
    }
    return JSON.stringify({ format: EXPORT_FORMAT, schema: loaded.save.schema, save: loaded.save }, null, 2);
  }

  /** Validate (and migrate) exported JSON, then write it to its slot (or `slot`). Newer schemas are refused. */
  importJson(text: string, nowIso: string, slot?: string): ImportOutcome {
    const parsed = parse(text);
    if (parsed === undefined) return { ok: false, error: 'Not valid JSON.' };
    const body = isRecord(parsed) && parsed.format === EXPORT_FORMAT ? parsed.save : parsed;
    const res = migrate(body, nowIso);
    if (!res.save) return { ok: false, error: res.error ?? 'Save could not be read.' };
    if (res.readOnly) return { ok: false, error: 'This save is from a newer version of the game and cannot be imported.' };
    let target: SaveData = slot ? { ...res.save, slot } : res.save;
    const repaired = [...res.repaired];
    if (!target.slot.startsWith('demo:')) {
      const demoExport = res.save.slot.startsWith('demo:');
      const demoCount = target.workouts.filter((w) => w.source.kind === 'demo').length;
      if (demoCount) repaired.push(`${demoCount} demonstration workout${demoCount === 1 ? ' was' : 's were'} not imported into your own hero.`);
      if (demoExport) {
        const manual = target.workouts.filter((w) => w.source.kind === 'manual');
        if (!manual.length) return { ok: false, error: 'This is a demo hero. Choose a player save to import.' };
        // Older mixed files can contain real sessions. Recover just those sessions into the player's own save.
        const player = this.load(target.slot, nowIso)?.save ?? {
          ...newSave(target.slot, { name: 'Wanderer', appearance: defaultAppearance(), createdAt: nowIso }, nowIso),
          onboarded: true,
        };
        const existing = new Set(player.workouts.map((w) => w.id));
        const added = manual.filter((w) => !existing.has(w.id));
        repaired.push(`Recovered ${added.length} new manually logged workout${added.length === 1 ? '' : 's'} from the demo file. Demo battles, gear and unlocks were left out.`);
        if (!added.length && player.schema === SAVE_SCHEMA) return { ok: true, save: player, repaired };
        target = { ...player, workouts: [...player.workouts, ...added] };
      } else if (demoCount) {
        target = { ...target, workouts: target.workouts.filter((w) => w.source.kind !== 'demo') };
      }
    }
    if (!hasPlayerData(body, target)) {
      return { ok: false, error: 'No hero or progress could be restored. Choose a REPBOUND save file.' };
    }
    const out = this.save(target, nowIso, { forceBackup: true });
    if (!out.ok) return { ok: false, error: out.message };
    return { ok: true, save: out.save, repaired };
  }
}
