import { expect, it } from 'vitest';
import { direct, greeting, moves } from '../../src/ui/athlete/director';
import { choices, sports, timeline } from '../../src/ui/athlete/model';
import { training } from '../../src/ui/athlete/training';

it('gives each supported activity a distinct action and a single training axis', () => {
  expect(choices).toHaveLength(14);
  expect(new Set(choices.map((s) => moves[s])).size).toBe(14);
  const { rows, now } = timeline(
    choices.map((s, i) => {
      const performedAt = new Date(Date.UTC(2025, 0, 1 + i)).toISOString();
      return {
        performedAt,
        id: String(i),
        loggedAt: performedAt,
        category: sports[s],
        title: s,
        durationMin: 45,
        source: { kind: 'manual' },
      };
    })
  );
  const t = training(rows, now);
  expect(t.flatMap((a) => a.sports).sort()).toEqual([...choices].sort());
  expect(t.find((a) => a.name === 'Speed')?.sports).toEqual(['Sprints']);
  expect(
    Math.abs(t.reduce((n, x) => n + x.score, 0) - now.rewards.reduce((n, x) => n + x.effort, 0))
  ).toBeLessThanOrEqual(2);
});
it('reaches the camp anchor, rests and returns once, including reduced motion', () => {
  const cue = { kind: 'camp', move: 'sit', offset: 51 } as const;
  expect([0, 560, 2960, 3520].map((t) => direct(cue, t).beat)).toEqual(['approach', 'act', 'return', 'idle']);
  expect(direct(cue, 560).x).toBe(51);
  expect(direct(cue, 3520)).toMatchObject({ x: 0, done: true });
  expect(direct(cue, 0, false).move).toBe('sit');
  expect(direct(cue, 2400, false).done).toBe(true);
  expect(new Set([0, 1, 2, 3, 4].map((i) => greeting(i, 'Run'))).size).toBeGreaterThan(3);
});
it('separates looping previews from finite rewards', () => {
  for (const move of Object.values(moves)) {
    const cue = { kind: 'reward', move, offset: 0 } as const;
    expect([0, 320, 2720, 3860].map((t) => direct(cue, t).beat)).toEqual(['ready', 'act', 'cheer', 'cheer']);
    expect(direct(cue, 320).move).toBe(move);
    expect(direct(cue, 3860).done).toBe(true);
    expect(direct(cue, 0, false).done).toBe(true);
    expect(direct({ ...cue, kind: 'preview' }, 4800)).toMatchObject({ move, done: false, frame: 0 });
  }
});
