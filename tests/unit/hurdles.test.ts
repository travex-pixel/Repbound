import { expect, it } from 'vitest';
import {
  advanceRun,
  apex,
  ghostAir,
  leap,
  readTrace,
  pad,
  pace,
  prompt,
  start,
  type Run,
} from '../../src/ui/athlete/hurdles';

function step(s: Run, ms: number, practice = false) {
  while (ms > 0) {
    s = advanceRun(s, Math.min(16, ms), practice);
    ms -= 16;
  }
  return s;
}

it('judges the visible takeoff pad at every speed, one crossing per jump', () => {
  for (let score = 0; score < 21; score++) {
    for (const lead of [apex - pad(score) + 0.01, apex, apex + pad(score) - 0.01]) {
      const approach: Run = { ...start, phase: 'running', score, remaining: lead };
      expect(prompt(approach)).toBe('go');
      const jumped = leap(approach, false);
      expect(leap(jumped, false)).toBe(jumped);
      expect(step(jumped, Math.floor(lead) - 1).score).toBe(score);
      const result = step(jumped, Math.ceil(lead) + 5);
      expect(result.score).toBe(score + 1);
      expect(result.perfect).toBe(lead === apex);
    }
  }
});

it('slows the clock during stalls, reports both miss directions and retries from zero', () => {
  const run = leap(start, false);
  expect(advanceRun(run, 5000, false).remaining).toBe(run.remaining - 40);
  for (const lead of [100, 900]) {
    const miss = step(leap({ ...run, remaining: lead, score: 2 }, false), lead);
    expect(miss.phase).toBe(lead > apex ? 'early' : 'late');
    expect(miss.score).toBe(2);
    expect(leap(miss, false)).toEqual(run);
  }
});

it('practice holds each takeoff for as long as needed and ignores stray taps', () => {
  let s = leap(start, true);
  for (let n = 1; n <= 8; n++) {
    expect(leap(s, true)).toBe(s);
    s = step(s, pace(n) + 7000, true);
    expect(s.remaining).toBe(apex);
    s = step(leap(s, true), apex, true);
    expect(s.score).toBe(n);
  }
});

it('replays only saved jumps and carries a landing over the gate boundary', () => {
  const recorded = readTrace('[470,220]', 2);
  for (const stale of [null, '[470]', '[false,220]', '[900, 380]', 'broken'])
    expect(readTrace(stale, 2)).toEqual([]);
  const run: Run = { ...start, phase: 'running' };
  expect(ghostAir(run, [])).toBeUndefined();
  expect(ghostAir({ ...run, remaining: 380 }, recorded)).toBe(670);
  expect(ghostAir({ ...run, remaining: 0 }, recorded)).toBe(290);
  expect(ghostAir({ ...run, score: 1, remaining: pace(1) - 10 }, recorded)).toBe(280);
  expect(ghostAir({ ...run, score: 1, remaining: 360 }, recorded)).toBe(0);
  expect(ghostAir({ ...run, score: 2, remaining: 330 }, recorded)).toBeUndefined();
});
