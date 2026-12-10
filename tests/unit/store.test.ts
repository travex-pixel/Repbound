import { describe, expect, it } from 'vitest';
import { GameStore } from '../../src/state/store';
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

  it('resumes each practice hero with its own training after switching profiles', () => {
    const storage = createMemoryStorage();
    const clock = fixedClock(T0);
    const store = new GameStore(storage, clock);
    store.createHero({ name: 'Player', appearance: { skinTone: 3, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
    const player = store.exportSave();
    store.enterDemo('iron-week2');
    expect(store.logWorkout({ id: 'practice-run', performedAt: T0, category: 'run', durationMin: 30 }).ok).toBe(true);
    const practice = store.getState().save;
    store.enterDemo('day1');
    expect(store.getState().save!.workouts.some(w => w.id === 'practice-run')).toBe(false);
    store.enterDemo('iron-week2');
    expect(store.getState().save).toEqual(practice);
    store.exitDemo();
    expect(store.exportSave()).toBe(player);
  });

  it('keeps writes to a restored demo in its practice slot if the embedded slot is missing', () => {
    const storage = createMemoryStorage();
    const store = new GameStore(storage, fixedClock(T0));
    store.enterDemo('iron-week2');
    const key = SAVE_PREFIX + 'demo:iron-week2';
    const old = { ...store.getState().save!, slot: undefined, hero: { ...store.getState().save!.hero, name: 'Saved practice' } };
    storage.setItem(key, JSON.stringify(old));
    store.exitDemo();
    store.enterDemo('iron-week2');
    expect(JSON.parse(store.exportSave()!).save.slot).toBe('demo:iron-week2');
    store.updateSettings({ sound: false });
    expect(store.getState().save!.hero.name).toBe('Saved practice');
    expect(JSON.parse(storage.getItem(key)!).slot).toBe('demo:iron-week2');
    expect(storage.getItem(SAVE_PREFIX + 'player')).toBeNull();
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
