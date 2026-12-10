import { describe, expect, it } from 'vitest';
import { GameStore } from '../../src/state/store';
import { createMemoryStorage } from '../../src/core/save/store';
import { forgeSessionNotes, planForge, EventCursor, hudAt, calloutFor } from '../../src/render/scenes/sequence';

const T0 = '2026-12-09T07:30:00+10:00';
function heroStore() {
  let now = T0;
  const clock = Object.assign(() => now, { set: (v: string) => { now = v; } });
  const store = new GameStore(createMemoryStorage(), clock);
  store.boot();
  store.createHero({ name: 'Kael', appearance: { skinTone: 2, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
  return { store, clock };
}

describe('Forge plan pacing', () => {
  it('first workout: gather, xp, attributes, level-up and item, within ~8 s', () => {
    const { store } = heroStore();
    const r = store.logWorkout({ performedAt: T0, category: 'strength', durationMin: 45, rpe: 7,
      exercises: [{ exerciseId: 'squat', sets: 4, reps: 8, loadKg: 60 }] });
    if (!r.ok) throw new Error('log failed');
    const plan = planForge(r.reward);
    const kinds = plan.beats.map((b) => b.kind);
    expect(kinds[0]).toBe('gather');
    expect(kinds).toContain('xp');
    expect(kinds).toContain('attribute');
    expect(kinds).toContain('level');
    expect(kinds).toContain('item');
    expect(plan.milestone).toBe(true);
    expect(plan.total).toBeLessThanOrEqual(8);
    // beats are in time order
    for (let i = 1; i < plan.beats.length; i++) expect(plan.beats[i].at).toBeGreaterThanOrEqual(plan.beats[i - 1].at);
  });

  it('an ordinary later workout stays under 4.5 s and reduced motion is shorter', () => {
    const { store, clock } = heroStore();
    store.logWorkout({ performedAt: T0, category: 'run', durationMin: 30 });
    clock.set('2026-12-11T07:30:00+10:00');
    const r = store.logWorkout({ performedAt: '2026-12-11T07:00:00+10:00', category: 'walk', durationMin: 20 });
    if (!r.ok) throw new Error('log failed');
    const normal = planForge(r.reward);
    const reduced = planForge(r.reward, { reducedMotion: true });
    if (!normal.milestone) expect(normal.total).toBeLessThanOrEqual(4.5);
    expect(reduced.total).toBeLessThanOrEqual(normal.total);
  });

  it('backdated training uses its own reward lines even when later credit changes', () => {
    const { store } = heroStore();
    store.logWorkout({ id: 'later', performedAt: T0, category: 'strength', durationMin: 45 });
    const result = store.logWorkout({
      id: 'earlier', performedAt: '2026-12-09T04:00:00+10:00', category: 'run', durationMin: 180, rpe: 9,
    });
    if (!result.ok) throw new Error('log failed');
    const event = result.reward;
    expect(event.diff.reward?.workoutId).toBe('later');
    const lines = event.after.rewards.find((r) => r.workoutId === 'earlier')!.lines;
    expect(forgeSessionNotes(event)).toEqual(lines);
    expect(lines).not.toEqual(event.diff.reward?.lines);
    const edit = store.editWorkout('earlier', { durationMin: 60 });
    if (!edit.ok) throw new Error('edit failed');
    expect(edit.reward.diff.reward?.workoutId).toBe('later');
    expect(forgeSessionNotes(edit.reward)).toEqual(edit.reward.after.rewards.find((r) => r.workoutId === 'earlier')!.lines);
    const removed = store.deleteWorkout('earlier')!;
    expect(removed.diff.reward?.workoutId).toBe('later');
    expect(forgeSessionNotes(removed)).toEqual([]);
  });

  it('a too-short session explains itself in one note instead of celebrating', () => {
    const { store } = heroStore();
    const r = store.logWorkout({ performedAt: T0, category: 'run', durationMin: 4 });
    if (!r.ok) throw new Error('log failed');
    const plan = planForge(r.reward);
    expect(plan.beats.map((b) => b.kind)).toEqual(['note']);
  });
});

describe('Battle playback cursor', () => {
  it('replays every event exactly once in order and HUD ends at the final hp', () => {
    const { store } = heroStore();
    const out = store.fightBoss(1);
    const cur = new EventCursor(out.result.events);
    const seen = [];
    for (let t = 0; !cur.done; t += 0.05) seen.push(...cur.advance(t));
    expect(seen).toEqual(out.result.events);
    const last = out.result.events[out.result.events.length - 1];
    const hud = hudAt(out.result, 1e9, out.record.setup.a.stats.hp, out.record.setup.b.stats.hp);
    expect(hud.hpA).toBe(last.hpA);
    expect(hud.hpB).toBe(last.hpB);
    const ko = out.result.events.find((e) => e.type === 'ko');
    if (ko) expect(calloutFor(ko, { a: 'Kael', b: 'Anvilheart' })).toMatch(/WINS$/);
  });
});
