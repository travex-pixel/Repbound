import { describe, expect, it } from 'vitest';
import { assertUploadable, canUploadSlot, DemoUploadError, isDemoSlot, planLink, type ProgressSummary } from '../../src/net/link';
import { simulatedRivals } from '../../src/core/social';
import { DEMO_PROFILE_IDS } from '../../src/core/demo/profiles';
import { createMemoryStorage } from '../../src/core/save/store';
import { Outbox } from '../../src/state/outbox';
import { SupabaseSocialBackend, type SbClient } from '../../src/net/supabaseBackend';

const sum = (slot: string | null, workouts: number): ProgressSummary => ({ slot, workouts, level: workouts ? 5 : 1 });

describe('planLink', () => {
  it('remote empty -> upload-local', () => { expect(planLink(sum('player', 12), sum(null, 0)).action).toBe('upload-local'); });
  it('local empty -> use-remote', () => { expect(planLink(sum('player', 0), sum(null, 30)).action).toBe('use-remote'); });
  it('both empty -> use-remote (nothing to upload)', () => { expect(planLink(sum('player', 0), sum(null, 0)).action).toBe('use-remote'); });
  it('both have progress -> choose, never an automatic merge', () => {
    const p = planLink(sum('player', 12), sum(null, 30));
    expect(p.action).toBe('choose');
    expect(['upload-local', 'use-remote', 'choose']).toContain(p.action); // no 'merge' outcome exists
  });
  it('a demo save is use-remote whatever the remote holds, even with a lot of workouts', () => {
    for (const remote of [sum(null, 0), sum(null, 40)]) expect(planLink(sum('demo:marathoner', 400), remote).action).toBe('use-remote');
  });
});

describe('demo data is never competitive', () => {
  it('only the real player slot is uploadable', () => {
    expect(canUploadSlot('player')).toBe(true);
    for (const s of ['demo:x', ...DEMO_PROFILE_IDS.map((id) => `demo:${id}`), '', null, undefined, 'other']) expect(canUploadSlot(s)).toBe(false);
    expect(isDemoSlot('demo:abc')).toBe(true);
    expect(() => assertUploadable('demo:abc')).toThrow(DemoUploadError);
  });
  it('the backend refuses to queue a workout from a demo slot and queues nothing', () => {
    const outbox = new Outbox(createMemoryStorage());
    const b = new SupabaseSocialBackend({ client: {} as SbClient, storage: createMemoryStorage(), outbox, now: () => '2026-12-09T00:00:00Z' });
    const w = { id: 'w1' } as never;
    expect(() => b.enqueueWorkout(w, 'demo:marathoner')).toThrow(DemoUploadError);
    expect(outbox.size).toBe(0);
    b.enqueueWorkout(w, 'player');
    expect(outbox.size).toBe(1);
  });
  it('simulated rivals are always labelled simulated (local-only)', () => {
    const rivals = simulatedRivals('2026-12-09T07:30:00+10:00');
    expect(rivals.length).toBeGreaterThan(0);
    expect(rivals.every((r) => r.card.simulated === true)).toBe(true);
  });
});
