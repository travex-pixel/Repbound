import { describe, expect, it } from 'vitest';
import { GameStore } from '../../src/state/store';
import { SAVE_SCHEMA } from '../../src/core/types';
import { createMemoryStorage, SAVE_PREFIX } from '../../src/core/save/store';

const T0 = '2026-12-09T07:30:00+10:00';
function fixedClock(iso: string) {
  let now = iso;
  const c = (() => now) as (() => string) & { set(v: string): void };
  c.set = (v) => { now = v; };
  return c;
}

describe('GameStore — first-two-minutes journey (headless)', () => {
  it('create hero → log workout → reward → equip → boss → reload keeps everything', () => {
    const storage = createMemoryStorage();
    const clock = fixedClock(T0);
    const store = new GameStore(storage, clock);
    expect(store.boot()).toBe('new');

    store.createHero({ name: 'Kael', appearance: { skinTone: 2, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
    const s1 = store.getState();
    expect(s1.phase).toBe('ready');
    expect(s1.derived!.progress.level).toBe(1);

    const logged = store.logWorkout({
      performedAt: T0, category: 'strength', durationMin: 45, rpe: 7,
      exercises: [{ exerciseId: 'squat', sets: 4, reps: 8, loadKg: 60 }, { exerciseId: 'bench-press', sets: 4, reps: 8, loadKg: 50 }],
    });
    expect(logged.ok).toBe(true);
    if (!logged.ok) return;
    const reward = logged.reward;
    expect(reward.diff.xpGained).toBeGreaterThan(0);
    expect(reward.diff.levelsGained).toBeGreaterThanOrEqual(1);
    expect(reward.newItemIds).toContain('ember-wraps');
    expect(store.getState().rewards).toHaveLength(1);

    const wraps = store.getState().save!.inventory.find((i) => i.itemId === 'ember-wraps')!;
    store.equip(wraps.uid);
    expect(store.getState().save!.equipped.arms).toBe(wraps.uid);
    expect(store.getState().derived!.look.layers.some((l) => l.sprite.includes('ember-wraps'))).toBe(true);

    clock.set('2026-12-09T07:40:00+10:00');
    const fight = store.fightBoss(1);
    expect(fight.result.events.length).toBeGreaterThan(10);
    expect(fight.result.events[0].type).toBe('start');
    expect(store.getState().save!.battles).toHaveLength(1);
    if (fight.result.winner === 'a') {
      expect(fight.firstDefeat).toBe(true);
      expect(fight.rewardItemId).toBe('emberheart-gauntlets');
    }

    // Reload from storage: a new store over the same storage sees the same hero.
    const again = new GameStore(storage, clock);
    expect(again.boot()).toBe('ready');
    const s2 = again.getState();
    expect(s2.save!.hero.name).toBe('Kael');
    expect(s2.save!.workouts).toHaveLength(1);
    expect(s2.save!.equipped.arms).toBe(wraps.uid);
    expect(s2.save!.battles).toHaveLength(1);
    expect(s2.derived!.progress.level).toBe(store.getState().derived!.progress.level);

    // Replay reproduces the exact battle.
    const replay = again.replay(fight.record.id)!;
    expect(replay.result).toEqual(fight.result);
  });

  it('logging the same id twice is refused; deleting a workout removes its rewards and items', () => {
    const store = new GameStore(createMemoryStorage(), fixedClock(T0));
    store.boot();
    store.createHero({ name: 'Ada', appearance: { skinTone: 0, hairColor: 1, hairStyle: 1, build: 0.3, eyeColor: 1 } });
    const r = store.logWorkout({ id: 'w-fixed', performedAt: T0, category: 'run', durationMin: 40, distanceKm: 7 });
    expect(r.ok).toBe(true);
    const dup = store.logWorkout({ id: 'w-fixed', performedAt: T0, category: 'run', durationMin: 40, distanceKm: 7 });
    expect(dup.ok).toBe(false);
    const xp = store.getState().derived!.progress.forgeXp;
    expect(xp).toBeGreaterThan(0);
    const del = store.deleteWorkout('w-fixed')!;
    expect(del.diff.xpGained).toBe(-xp);
    expect(store.getState().derived!.progress.forgeXp).toBe(0);
    expect(store.getState().save!.inventory.some((i) => i.itemId === 'ember-wraps')).toBe(false);
  });

  it('refuses workout changes and rewards on a newer-schema save', () => {
    const storage = createMemoryStorage();
    const workout = { id: 'saved', category: 'run' as const, durationMin: 30, performedAt: T0 };
    const raw = JSON.stringify({
      schema: SAVE_SCHEMA + 1, slot: 'player', hero: { name: 'Ember' }, onboarded: true,
      workouts: [{ ...workout, loggedAt: T0, source: { kind: 'manual' } }],
    });
    storage.setItem(SAVE_PREFIX + 'player', raw);
    const store = new GameStore(storage, fixedClock(T0));
    store.boot();
    const before = store.getState();
    expect(before.readOnly).toBe(true);
    expect(before.save?.workouts).toHaveLength(1);
    expect(store.logWorkout({ ...workout, id: 'new' }).ok).toBe(false);
    expect(store.editWorkout('saved', { durationMin: 40 }).ok).toBe(false);
    expect(store.deleteWorkout('saved')).toBeNull();
    expect(store.getState()).toBe(before);
    expect(storage.getItem(SAVE_PREFIX + 'player')).toBe(raw);
  });

  it('demo profiles live in their own slot and never touch the player save', () => {
    const storage = createMemoryStorage();
    const store = new GameStore(storage, fixedClock(T0));
    store.boot();
    store.createHero({ name: 'Player', appearance: { skinTone: 3, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
    store.enterDemo('gale-developed');
    const demo = store.getState();
    expect(demo.isDemo).toBe(true);
    expect(demo.slot).toBe('demo:gale-developed');
    expect(demo.derived!.progress.level).toBeGreaterThan(5);
    store.exitDemo();
    const back = store.getState();
    expect(back.isDemo).toBe(false);
    expect(back.save!.hero.name).toBe('Player');
    expect(back.save!.workouts).toHaveLength(0);
  });

  it('rejects a played demo export without changing the player or its backup', () => {
    const storage = createMemoryStorage();
    const store = new GameStore(storage, fixedClock(T0));
    store.boot();
    store.createHero({ name: 'Player', appearance: { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
    store.enterDemo('flow-developed');
    const fight = store.fightBoss(2);
    expect(fight.rewardItemId).toBe('anvilbreaker');
    const bossReward = store.getState().save!.inventory.find((item) => item.itemId === fight.rewardItemId)!;
    store.equip(bossReward.uid);
    const demo = store.getState().save!;
    expect(demo.battles.map((battle) => battle.id)).toContain(fight.record.id);
    expect(Object.keys(demo.bossesDefeated)).toHaveLength(2);
    expect(demo.inventory.some((item) => item.source === 'progression')).toBe(true);
    const exported = store.exportSave()!;
    store.exitDemo();
    const before = storage.dump();
    expect(store.importSave(exported)).toMatchObject({ ok: false, error: expect.stringContaining('demo') });
    expect(storage.dump()).toEqual(before);
    expect(store.getState().save?.hero.name).toBe('Player');
  });

  it('recovers only new manual sessions from a mixed legacy demo without replacing player history or gear', () => {
    const storage = createMemoryStorage();
    const store = new GameStore(storage, fixedClock(T0));
    store.boot();
    store.createHero({ name: 'River', appearance: { skinTone: 0, hairColor: 1, hairStyle: 2, build: 0.5, eyeColor: 0 } });
    store.logWorkout({ id: 'player-run', performedAt: T0, category: 'run', durationMin: 45, distanceKm: 7 });
    store.fightBoss(1);
    const player = store.getState().save!;
    store.enterDemo('hybrid-advanced');
    store.fightBoss(2);
    const legacy = JSON.parse(store.exportSave()!);
    legacy.save.workouts.push(
      { ...player.workouts[0], durationMin: 400 },
      { ...player.workouts[0], id: 'recover-run' },
    );
    store.exitDemo();
    const imported = store.importSave(JSON.stringify(legacy));
    expect(imported.ok && imported.repaired.join(' ')).toContain('Recovered 1 new manually logged workout');
    const saved = store.getState().save!;
    expect(saved.workouts).toEqual([...player.workouts, { ...player.workouts[0], id: 'recover-run' }]);
    expect(saved.hero).toEqual(player.hero);
    expect(saved.battles).toEqual(player.battles);
    expect(saved.bossesDefeated).toEqual(player.bossesDefeated);
    expect(saved.equipped).toEqual(player.equipped);
    expect(saved.loadout).toEqual(player.loadout);
    expect(saved.settings).toEqual(player.settings);
    expect(saved.seenUnlocks).toEqual(player.seenUnlocks);
    const afterRecovery = storage.dump();
    expect(store.importSave(JSON.stringify(legacy)).ok).toBe(true);
    expect(storage.dump()).toEqual(afterRecovery);
    expect(store.getState().save!.workouts).toEqual(saved.workouts);
  });

  it('invalid workouts are rejected with readable errors', () => {
    const store = new GameStore(createMemoryStorage(), fixedClock(T0));
    store.boot();
    store.createHero({ name: 'X', appearance: { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
    const bad = store.logWorkout({ performedAt: T0, category: 'run', durationMin: 0 });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.join(' ')).toMatch(/duration/i);
  });
});
