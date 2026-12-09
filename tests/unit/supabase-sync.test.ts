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
      enqueue: (w) => outbox.enqueue(`submit:${w.id}`, 'submit-workouts', { workout: w }, '2026-12-09T00:00:00Z'),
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
