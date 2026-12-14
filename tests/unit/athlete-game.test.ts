import { expect, it } from 'vitest';
import { direct, greeting, moves } from '../../src/ui/athlete/director';
import { choices, sports, timeline } from '../../src/ui/athlete/model';
import { training } from '../../src/ui/athlete/training';

it('gives each supported activity a distinct action and a single training axis', () => {
  expect(choices).toHaveLength(15);
  expect(new Set(choices.map((s) => moves[s])).size).toBe(15);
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

import { routeFrame, points, aim } from '../../src/ui/athlete/director';
it('interrupts from the current deck position and releases props before idling at the target', () => {
  const from = routeFrame({ from: 0, to: -60, move: 'drink' }, 390);
  expect(from).toMatchObject({ flip: true, x: -30, move: 'walk' });
  const route = { from: from.x, to: 30, move: 'curl' } as const;
  expect([0, 790, 1200, 3500, 3900].map((t) => routeFrame(route, t).move)).toEqual([
    'walk',
    'pickup',
    'curl',
    'pickup',
    'idle',
  ]);
  expect(routeFrame(route, 3900)).toMatchObject({ x: 30, done: true });
  expect(routeFrame(route, 0, false)).toMatchObject({ x: 30, move: 'curl' });
  expect(routeFrame({ from: 0, to: 0, move: 'sleep' }, 1400).hidden).toBe(true);
});
it('times three different shooting windows and a bounded gym montage', () => {
  expect([0, 1, 2].map((i) => points(aim(460 - 45 * i, i)))).toEqual([3, 3, 3]);
  expect([0, 34, 50, 66, 67].map(points)).toEqual([0, 2, 3, 2, 0]);
  expect(
    [320, 1530, 2740, 3950].map(
      (t) =>
        direct({ kind: 'reward', move: 'curl', offset: 0, montage: ['bench', 'press', 'extend'] }, t).move
    )
  ).toEqual(['bench', 'press', 'extend', 'proud']);
});

it('resumes from the displayed sample in either direction even as the next shot speeds up', () => {
  for (const round of [0, 1, 2]) {
    for (const sign of [1, -1]) {
      for (const release of [0, 34, 45, 50, 55, 66, 100]) {
        expect(aim(0, round, release, sign)).toBe(release);
      }
      expect(Math.sign(aim(16, round, 50, sign) - 50)).toBe(sign);
      expect(points(aim(16, round, 50, sign))).toBe(3);
    }
  }
});
