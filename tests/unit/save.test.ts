import { describe, expect, it } from 'vitest';
import { migrate, MIGRATIONS } from '../../src/core/save/migrations';
import { sanitizeSave } from '../../src/core/save/sanitize';
import { newSave } from '../../src/core/save/schema';
import { BACKUP_PREFIX, SAVE_PREFIX, SaveStore, createMemoryStorage } from '../../src/core/save/store';
import { SAVE_SCHEMA } from '../../src/core/types';
import type { SaveData, Workout } from '../../src/core/types';

const NOW = '2026-12-09T07:30:00+10:00';
const hero = { name: 'Test', appearance: { skinTone: 1, hairColor: 2, hairStyle: 3, build: 0.5, eyeColor: 1 }, createdAt: NOW };
const at = (s: number) => new Date(Date.parse(NOW) + s * 1000).toISOString();
const workout = (id: string): Workout => ({
  id, performedAt: '2026-12-08T07:00:00+10:00', loggedAt: '2026-12-08T07:30:00+10:00', category: 'run', durationMin: 30, distanceKm: 5, rpe: 6, source: { kind: 'manual' },
});

describe('newSave', () => {
  it('is valid, needs no repairs, and has starters equipped', () => {
    const s = newSave('player', hero, NOW);
    expect(s.schema).toBe(SAVE_SCHEMA);
    expect(s.loadout).toEqual({ abilities: [], signature: 'forge-strike', tactic: 'measured' });
    expect(Object.keys(s.equipped).sort()).toEqual(['arms', 'body', 'feet', 'legs', 'weapon']);
    const res = migrate(JSON.parse(JSON.stringify(s)), NOW);
    expect(res.repaired).toEqual([]);
    expect(res.save).toEqual(s);
  });
});

describe('sanitizer', () => {
  it('repairs broken fields and reports them without throwing', () => {
    const base = newSave('player', hero, NOW);
    const broken = {
      ...base,
      hero: { name: 42, appearance: { skinTone: 'x', build: 9 } },
      settings: { soundVolume: 7, battleSpeed: 3, reducedMotion: 'sometimes' },
      loadout: { abilities: 'nope', tactic: 'wild' },
      equipped: { weapon: 'ghost#1', body: 'oak-training-sword#1' },
      inventory: [...base.inventory, { uid: 7 }, base.inventory[0]],
      bossesDefeated: { a: 'not a date' },
      workouts: [workout('a'), workout('a'), { id: 'b', category: 'run' }, { ...workout('c'), durationMin: 9999 }, { ...workout('d'), rpe: 99, category: 'flying' }, 'junk',
        { ...workout('e'), rpe: 99, exercises: [{ exerciseId: 'x', sets: 99, reps: 5 }, { nope: 1 }] }],
    };
    const { save, repairs } = sanitizeSave(broken, NOW);
    expect(save).not.toBeNull();
    const s = save as SaveData;
    expect(s.hero.name).toBe('Wanderer');
    expect(s.hero.appearance.build).toBe(1);
    expect(s.settings.soundVolume).toBe(1);
    expect(s.settings.battleSpeed).toBe(1);
    expect(s.loadout.tactic).toBe('measured');
    expect(s.equipped.weapon).toBeUndefined();
    expect(s.equipped.body).toBeUndefined();
    expect(s.workouts.map((w) => w.id)).toEqual(['a', 'e']);
    expect(s.workouts[1].rpe).toBe(10);
    expect(s.workouts[1].exercises).toEqual([{ exerciseId: 'x', sets: 20, reps: 5 }]);
    expect(s.inventory).toHaveLength(base.inventory.length);
    expect(repairs.join('\n')).toMatch(/workout b dropped/);
    expect(repairs.length).toBeGreaterThan(8);
  });
  it('returns null for non-objects', () => {
    for (const bad of [null, 5, 'x', []]) expect(sanitizeSave(bad, NOW).save).toBeNull();
  });
});

describe('migrations', () => {
  const v0 = {
    version: 0, created: '2026-01-01T08:00:00+10:00', saved: '2026-02-01T08:00:00+10:00',
    player: { name: 'Old Hero', skin: 2, hair: 1 },
    log: [{ id: 'l1', date: '2026-01-02T08:00:00+10:00', type: 'lift', minutes: 45, rpe: 7 }, { id: 'l2', date: '2026-01-03T08:00:00+10:00', type: 'bike', minutes: 60, km: 25 }],
    owned: ['training-wraps', 'ember-wraps', 'emberheart-gauntlets'], wearing: { arms: 'ember-wraps', weapon: 'ghost' }, bosses: ['anvilheart:1'],
  };
  it('chain is contiguous up to SAVE_SCHEMA', () => {
    expect(MIGRATIONS[0].from).toBe(0);
    expect(MIGRATIONS[MIGRATIONS.length - 1].to).toBe(SAVE_SCHEMA);
  });
  it('migrates schema 0 to 1', () => {
    const res = migrate(v0, NOW);
    expect(res.readOnly).toBe(false);
    const s = res.save as SaveData;
    expect(s.schema).toBe(1);
    expect(s.hero.name).toBe('Old Hero');
    expect(s.workouts.map((w) => [w.id, w.category, w.durationMin])).toEqual([['l1', 'strength', 45], ['l2', 'cycle', 60]]);
    expect(s.workouts[1].distanceKm).toBe(25);
    expect(s.inventory.map((o) => [o.uid, o.source])).toEqual([['training-wraps#1', 'starter'], ['ember-wraps#1', 'progression'], ['emberheart-gauntlets#1', 'boss']]);
    expect(s.equipped).toEqual({ arms: 'ember-wraps#1' });
    expect(s.bossesDefeated).toEqual({ 'anvilheart:1': '2026-02-01T08:00:00+10:00' });
    expect(res.repaired[0]).toMatch(/migrated schema 0 -> 1/);
  });
});

describe('SaveStore', () => {
  const mk = () => { const mem = createMemoryStorage(); return { mem, store: new SaveStore(mem) }; };

  it('saves, loads and lists slots; deletes both keys', () => {
    const { mem, store } = mk();
    const s = newSave('player', hero, NOW);
    expect(store.save(s, at(0)).ok).toBe(true);
    store.save(newSave('demo:day1', hero, NOW), at(1));
    expect(store.listSlots()).toEqual(['demo:day1', 'player']);
    expect(store.load('player', NOW)?.save.updatedAt).toBe(at(0));
    store.save({ ...s, onboarded: true }, at(100));
    expect(mem.getItem(BACKUP_PREFIX + 'player')).not.toBeNull();
    store.deleteSlot('player');
    expect(mem.getItem(SAVE_PREFIX + 'player')).toBeNull();
    expect(mem.getItem(BACKUP_PREFIX + 'player')).toBeNull();
    expect(store.load('player', NOW)).toBeNull();
  });

  it('rotates the backup at most once per 60 s', () => {
    const { mem, store } = mk();
    const s = newSave('player', hero, NOW);
    store.save(s, at(0));
    expect(store.save({ ...s, onboarded: true }, at(10))).toMatchObject({ ok: true, backedUp: true }); // first backup
    const first = mem.getItem(BACKUP_PREFIX + 'player');
    expect(store.save({ ...s, onboarded: true }, at(20))).toMatchObject({ backedUp: false });
    expect(store.save({ ...s, onboarded: true }, at(65))).toMatchObject({ backedUp: false }); // 55 s after backed-up save (t=0)... primary t=20 vs backup t=0 = 20 s
    expect(mem.getItem(BACKUP_PREFIX + 'player')).toBe(first);
    const r = store.save({ ...s, onboarded: true }, at(130));
    expect(r).toMatchObject({ backedUp: true });
    expect(mem.getItem(BACKUP_PREFIX + 'player')).not.toBe(first);
  });

  it('does not back up a primary that fails validation', () => {
    const { mem, store } = mk();
    const s = newSave('player', hero, NOW);
    store.save(s, at(0));
    mem.setItem(SAVE_PREFIX + 'player', JSON.stringify({ ...s, settings: { battleSpeed: 3 } })); // needs repair
    expect(store.save(s, at(500))).toMatchObject({ ok: true, backedUp: false });
    expect(mem.getItem(BACKUP_PREFIX + 'player')).toBeNull();
  });

  it('falls back to the backup when the primary is corrupt', () => {
    const { mem, store } = mk();
    const s = newSave('player', hero, NOW);
    store.save(s, at(0));
    store.save({ ...s, onboarded: true }, at(100));
    mem.setItem(SAVE_PREFIX + 'player', '{"schema":1,"hero":');
    const res = store.load('player', NOW);
    expect(res?.source).toBe('backup');
    expect(res?.repaired[0]).toMatch(/corrupt: restored from backup/);
    // saving again must not rotate the corrupt primary over the good backup
    const backup = mem.getItem(BACKUP_PREFIX + 'player');
    store.save(res!.save, at(1000));
    expect(mem.getItem(BACKUP_PREFIX + 'player')).toBe(backup);
  });

  it('opens a newer-schema save read-only and never overwrites it', () => {
    const { mem, store } = mk();
    const s = newSave('player', hero, NOW);
    const future = JSON.stringify({ ...s, schema: SAVE_SCHEMA + 1, futureField: { x: 1 } });
    mem.setItem(SAVE_PREFIX + 'player', future);
    const res = store.load('player', NOW);
    expect(res?.readOnly).toBe(true);
    expect(res?.save.schema).toBe(SAVE_SCHEMA + 1);
    expect(store.isReadOnly('player')).toBe(true);
    expect(store.save(newSave('player', hero, NOW), at(10))).toMatchObject({ ok: false, reason: 'read-only' });
    expect(store.importJson(JSON.stringify({ ...s, schema: 9 }), NOW)).toMatchObject({ ok: false });
    expect(store.importJson(JSON.stringify(s), NOW)).toMatchObject({ ok: false }); // slot is read-only too
    expect(mem.getItem(SAVE_PREFIX + 'player')).toBe(future);
  });

  it('exports the original newer-schema payload without dropping or rounding unknown fields', () => {
    const { mem, store } = mk();
    const base = newSave('player', hero, NOW);
    const raw = JSON.stringify({ ...base, schema: SAVE_SCHEMA + 1, hero: { ...hero, futureTitle: 'Keeper' } })
      .replace(/}$/, ',"futureCounter":9007199254740993}');
    mem.setItem(SAVE_PREFIX + 'player', raw);

    const exported = store.exportJson('player', NOW)!;
    expect(JSON.parse(exported)).toMatchObject({
      format: 'repbound-save', schema: SAVE_SCHEMA + 1, save: { hero: { futureTitle: 'Keeper' } },
    });
    expect(exported).toContain(raw);
    expect(mem.getItem(SAVE_PREFIX + 'player')).toBe(raw);
  });

  it('exports and imports round-trip, and rejects bad input', () => {
    const { store } = mk();
    const s: SaveData = { ...newSave('player', hero, NOW), workouts: [workout('w1'), workout('w2')], onboarded: true };
    store.save(s, at(0));
    const json = store.exportJson('player', NOW) as string;
    const other = mk().store;
    const imp = other.importJson(json, at(5));
    expect(imp.ok).toBe(true);
    expect(other.load('player', NOW)?.save).toEqual({ ...s, updatedAt: at(5) });
    expect(other.importJson('not json', NOW)).toMatchObject({ ok: false });
    expect(other.importJson('[1,2]', NOW)).toMatchObject({ ok: false });
    expect(store.exportJson('nope', NOW)).toBeNull();
  });

  it('rejects unrelated files without changing the player or rotating the backup', () => {
    const { store, mem } = mk();
    const s = newSave('player', hero, NOW);
    store.save(s, at(0));
    store.save({ ...s, workouts: [workout('w1')] }, at(100));
    const before = mem.dump();
    const inputs = [
      {}, { hello: 1 }, { schema: 1 }, { schema: 1, workouts: ['broken'] },
      { format: 'repbound-save', save: {} },
      { schema: 1, workouts: [{ ...workout('demo'), source: { kind: 'demo' } }] },
    ];
    for (const input of inputs) {
      expect(store.importJson(JSON.stringify(input), at(200), 'player')).toMatchObject({ ok: false });
      expect(mem.dump()).toEqual(before);
    }
  });

  it('still imports unversioned legacy heroes and recoverable workout-only saves', () => {
    const { store } = mk();
    const old = store.importJson(JSON.stringify({ player: { name: 'Legacy' } }), NOW);
    expect(old).toMatchObject({ ok: true, save: { hero: { name: 'Legacy' } } });
    const partial = store.importJson(JSON.stringify({ schema: 1, workouts: [workout('kept')] }), NOW);
    expect(partial).toMatchObject({ ok: true, save: { workouts: [{ id: 'kept' }] } });
  });

  it('a demo save imported into the player slot keeps none of its demonstration workouts', () => {
    const { store } = mk();
    const demoW = { ...workout('d1'), source: { kind: 'demo' as const } };
    const demo: SaveData = { ...newSave('demo:iron-week2', hero, NOW), workouts: [demoW, workout('own')], onboarded: true };
    store.save(demo, at(0));
    const json = store.exportJson('demo:iron-week2', NOW) as string;
    const other = mk().store;
    const imp = other.importJson(json, at(5), 'player');
    expect(imp.ok).toBe(true);
    const saved = other.load('player', NOW)?.save;
    expect(saved?.workouts.map((w) => w.id)).toEqual(['own']);
    expect(saved?.hero.name).toBe('Wanderer');
    expect(saved?.onboarded).toBe(true);
    expect(saved?.inventory.every((item) => item.source === 'starter')).toBe(true);
    expect(imp.ok && imp.repaired.join(' ')).toMatch(/1 demonstration workout was not imported/);
    // into a demo slot they stay as they are
    const back = mk().store;
    expect(back.importJson(json, at(6), 'demo:iron-week2').ok).toBe(true);
    expect(back.load('demo:iron-week2', NOW)?.save.workouts).toHaveLength(2);
  });
  it('keeps unlabelled demo sessions out of recovery in current and prototype files', () => {
    const { store } = mk();
    const modern = { ...newSave('demo:day1', hero, NOW), workouts: [{ ...workout('old'), source: undefined }] };
    const prototype = { version: 0, slot: 'demo:day1', log: [{ id: 'old', date: NOW, type: 'run', minutes: 30 }] };
    for (const file of [modern, prototype]) {
      expect(store.importJson(JSON.stringify(file), NOW, 'player')).toMatchObject({ ok: false });
    }
    expect(store.listSlots()).toEqual([]);
  });

});
