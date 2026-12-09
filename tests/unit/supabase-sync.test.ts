import { describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../src/core/save/store';
import { Outbox } from '../../src/state/outbox';
import { isLinked, markLinked, queueNewWorkouts, startSyncLoop } from '../../src/net/sync';
import type { Workout } from '../../src/core/types';

const UID = 'u-1';
const wk = (id: string) => ({ id, performedAt: '2026-12-08T07:30:00+10:00' }) as unknown as Workout;

describe('queueNewWorkouts', () => {
  it('queues nothing until the player links this device (no silent merge on sign-in)', () => {
    const storage = createMemoryStorage();
    const enqueue = vi.fn();
    expect(queueNewWorkouts({ storage, uid: UID, slot: 'player', workouts: [wk('a')], enqueue })).toBe(0);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('never queues a demo slot, even when linked', () => {
    const storage = createMemoryStorage(); markLinked(storage, UID);
    const enqueue = vi.fn();
    expect(queueNewWorkouts({ storage, uid: UID, slot: 'demo:day1', workouts: [wk('a')], enqueue })).toBe(0);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('queues each workout once per account, then only new ones', () => {
    const storage = createMemoryStorage(); markLinked(storage, UID);
    const enqueue = vi.fn();
    expect(queueNewWorkouts({ storage, uid: UID, slot: 'player', workouts: [wk('a'), wk('b')], enqueue })).toBe(2);
    expect(queueNewWorkouts({ storage, uid: UID, slot: 'player', workouts: [wk('a'), wk('b'), wk('c')], enqueue })).toBe(1);
    expect(enqueue.mock.calls.map((c) => (c[0] as Workout).id)).toEqual(['a', 'b', 'c']);
    expect(isLinked(storage, 'someone-else')).toBe(false);
  });

  it('never queues demonstration workouts, even in the player slot', () => {
    const storage = createMemoryStorage(); markLinked(storage, UID);
    const enqueue = vi.fn();
    const demo = { ...wk('d'), source: { kind: 'demo' } } as Workout;
    const own = { ...wk('m'), source: { kind: 'manual' } } as Workout;
    expect(queueNewWorkouts({ storage, uid: UID, slot: 'player', workouts: [demo, own], enqueue })).toBe(1);
    expect(enqueue.mock.calls.map((c) => [(c[0] as Workout).id, c[2]])).toEqual([['m', UID]]);
  });
});

describe('account isolation', () => {
  it("a second account on the same device never sends the first account's queued ops", async () => {
    const storage = createMemoryStorage(); markLinked(storage, 'u-a');
    const outbox = new Outbox(storage);
    outbox.enqueue('submit:a1', 'submit-workouts', { workout: wk('a1'), uid: 'u-a' }, '2026-12-09T00:00:00Z');
    outbox.enqueue('submit:legacy', 'submit-workouts', { workout: wk('x') }, '2026-12-09T00:00:00Z');
    const sent: string[] = [];
    const send = vi.fn(async (op: { id: string }) => { sent.push(op.id); return { status: 'ok' as const }; });
    let user: string | null = 'u-b';
    let authFn: () => void = () => {};
    const stop = startSyncLoop({
      outbox, storage,
      current: () => null,
      subscribe: () => () => {},
      userId: async () => user,
      onAuthChange: (fn) => { authFn = fn; return () => {}; },
      enqueue: () => {},
      send, online: () => true, now: () => 0, intervalMs: 10_000,
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(send).not.toHaveBeenCalled(); // B is signed in (and not even linked): nothing of A's leaves
    markLinked(storage, 'u-b'); authFn();
    await new Promise((r) => setTimeout(r, 0));
    expect(send).not.toHaveBeenCalled(); // B linked: still nothing of A's, nor ops without an account
    user = 'u-a'; authFn();
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toEqual(['submit:a1']);
    expect(outbox.size).toBe(1); // the op without an account stays unsent
    stop();
  });
});

describe('startSyncLoop', () => {
  it('drains only when signed in and online, and stops cleanly', async () => {
    const storage = createMemoryStorage(); markLinked(storage, UID);
    const outbox = new Outbox(storage);
    const send = vi.fn(async () => ({ status: 'ok' as const }));
    let online = false;
    let user: string | null = null;
    let authFn: () => void = () => {};
    const workouts = [wk('a')];
    const stop = startSyncLoop({
      outbox, storage,
      current: () => ({ slot: 'player', workouts }),
      subscribe: () => () => {},
      userId: async () => user,
      onAuthChange: (fn) => { authFn = fn; return () => {}; },
      enqueue: (w, _slot, uid) => outbox.enqueue(`submit:${w.id}`, 'submit-workouts', { workout: w, uid }, '2026-12-09T00:00:00Z'),
      send, online: () => online, now: () => 0, intervalMs: 10_000,
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(outbox.size).toBe(0); // signed out: nothing queued
    user = UID; authFn();
    await new Promise((r) => setTimeout(r, 0));
    expect(outbox.size).toBe(1); // queued while offline
    expect(send).not.toHaveBeenCalled();
    online = true; authFn();
    await new Promise((r) => setTimeout(r, 0));
    expect(send).toHaveBeenCalledTimes(1);
    expect(outbox.size).toBe(0);
    stop();
  });
});

describe('submit-workouts function (source text; the Deno runtime is not run here)', () => {
  it('refuses any workout that is not self-logged instead of relabelling it', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('supabase/functions/submit-workouts/index.ts', 'utf8');
    expect(src).toMatch(/if \(w\.source\.kind !== 'manual'\) \{ rejected\.push/);
    expect(src).not.toMatch(/source: \{ kind: 'manual' \}/);
  });
});

it('queues explicit offline Train edits and deletes, preserving account and original contents', async () => {
  const { GameStore } = await import('../../src/state/store');
  const { defaultAppearance } = await import('../../src/core/save/schema');
  const storage = createMemoryStorage();
  const outbox = new Outbox(storage);
  const stamp = '2026-01-03T12:00:00Z';
  const store = new GameStore(storage, () => stamp);
  store.createHero({ name: 'Fixture', appearance: defaultAppearance() });
  markLinked(storage, UID);
  const stop = startSyncLoop({
    outbox, storage, current: () => { const s = store.getState(); return s.save ? { slot: s.slot, workouts: s.save.workouts } : null; },
    onWorkoutChange: fn => store.onWorkoutChange(fn), subscribe: store.subscribe, onAuthChange: () => () => {}, userId: async () => UID,
    enqueue: (w, _slot, uid) => outbox.enqueue('submit:' + w.id, 'submit-workouts', { workout: w, uid }, stamp),
    send: vi.fn(), online: () => false, now: () => Date.parse(stamp),
  });
  try {
    await new Promise(resolve => setTimeout(resolve, 0));
    store.logWorkout({ id: 'w1', performedAt: stamp, category: 'strength', durationMin: 10 });
    store.editWorkout('w1', { durationMin: 30 });
    store.deleteWorkout('w1');
    expect(outbox.list().map(op => op.kind)).toEqual(['submit-workouts','edit-workout','delete-workout']);
    expect(outbox.list()[1]!.payload).toMatchObject({ uid: UID, before: { durationMin: 10 }, after: { durationMin: 30 } });
    expect(outbox.list()[2]!.payload).toMatchObject({ uid: UID, before: { durationMin: 30 }, after: null });
    store.enterDemo('day1');
    const demoId = store.getState().save!.workouts[0]!.id;
    store.deleteWorkout(demoId);
    store.exitDemo(); store.resetPlayer();
    expect(outbox.size).toBe(3);
  } finally { stop(); }
});
