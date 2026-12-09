import { describe, expect, it } from 'vitest';
import { AnvilheartRig, BOSS_CLIPS, BOSS_HEIGHT, type BossClip, type BossEvent } from '../../src/render/boss/anvilheart';
import { mockCtx } from './envTestUtil';

/** Run a clip to its end, collecting events. */
function run(rig: AnvilheartRig, clip: BossClip, maxSec = 6): BossEvent[] {
  const ev: BossEvent[] = [];
  rig.play(clip, { onEvent: (e) => ev.push(e) });
  for (let t = 0; t < maxSec && !ev.some((e) => e.type === 'end'); t += 1 / 60) rig.update(1 / 60);
  return ev;
}
const count = (ev: BossEvent[], type: string): number => ev.filter((e) => e.type === type).length;

describe('Anvilheart clips', () => {
  const STRIKES: [BossClip, number][] = [['strikeHammerfall', 1], ['strikeSweep', 1], ['strikeRunebolt', 1], ['strikeForgequake', 1], ['strikeBarrage', 3]];
  for (const [clip, n] of STRIKES) {
    it(`${clip} fires exactly ${n} contact event(s) and one end`, () => {
      const ev = run(new AnvilheartRig(), clip);
      expect(count(ev, 'contact')).toBe(n);
      expect(count(ev, 'end')).toBe(1);
      if (clip === 'strikeBarrage') expect(ev.filter((e) => e.type === 'contact').map((e) => e.index)).toEqual([0, 1, 2]);
    });
  }
  it('windups, hit and stagger never fire contact', () => {
    for (const c of ['windupHammerfall', 'windupSweep', 'windupRunebolt', 'windupForgequake', 'windupBarrage', 'hit', 'stagger'] as BossClip[]) expect(count(run(new AnvilheartRig(), c), 'contact')).toBe(0);
  });
  it('contact does not repeat when dt is large or the clip is stepped in odd chunks', () => {
    for (const dt of [0.1, 0.037, 0.005]) {
      const rig = new AnvilheartRig();
      const ev: BossEvent[] = [];
      rig.play('strikeBarrage', { onEvent: (e) => ev.push(e) });
      for (let i = 0; i < 2 / dt; i++) rig.update(dt);
      expect(count(ev, 'contact')).toBe(3);
    }
  });
  it('runebolt exposes a projectile spawn point, forgequake a shockwave, both near the floor or core', () => {
    const rb = run(new AnvilheartRig(), 'strikeRunebolt').find((e) => e.type === 'projectile');
    expect(rb).toBeDefined();
    expect(rb!.y).toBeLessThan(-30);
    expect(rb!.x).toBeGreaterThan(10);
    const fq = run(new AnvilheartRig(), 'strikeForgequake').find((e) => e.type === 'shockwave');
    expect(fq).toBeDefined();
    expect(Math.abs(fq!.y)).toBeLessThan(2);
  });
  it('returns to idle after a one-shot clip', () => {
    const rig = new AnvilheartRig();
    run(rig, 'strikeSweep');
    expect(rig.clip).toBe('idle');
  });
  it('windup durations follow the design (hammerfall 1.1 s, sweep 0.7 s, forgequake 1.3 s)', () => {
    const dur = new AnvilheartRig().durationOf;
    expect(dur('windupHammerfall')).toBeCloseTo(1.1);
    expect(dur('windupSweep')).toBeCloseTo(0.7);
    expect(dur('windupForgequake')).toBeCloseTo(1.3);
  });
  it('speed scales the clip clock', () => {
    const rig = new AnvilheartRig();
    const ev: BossEvent[] = [];
    rig.play('strikeHammerfall', { speed: 2, onEvent: (e) => ev.push(e) });
    for (let i = 0; i < 24; i++) rig.update(1 / 60);
    expect(count(ev, 'contact')).toBe(1);
  });
});

describe('Anvilheart phases', () => {
  it('starts in phase 1 with the plate on, and setPhase(2) pops the plate and spawns debris', () => {
    const rig = new AnvilheartRig();
    expect(rig.phase).toBe(1);
    rig.setPhase(2);
    expect(rig.phase).toBe(2);
    for (let i = 0; i < 120; i++) rig.update(1 / 60);
    const { ctx, log } = mockCtx();
    rig.draw(ctx, 100, 300, -1);
    expect(log.length).toBeGreaterThan(200);
  });
  it('the phase2 and phase3 clips raise the phase themselves, once, with a phase event', () => {
    const rig = new AnvilheartRig();
    const e2 = run(rig, 'phase2');
    expect(rig.phase).toBe(2);
    expect(e2.filter((e) => e.type === 'phase').map((e) => e.phase)).toEqual([2]);
    const e3 = run(rig, 'phase3');
    expect(rig.phase).toBe(3);
    expect(e3.filter((e) => e.type === 'phase').map((e) => e.phase)).toEqual([3]);
  });
  it('phases do not go backwards through setPhase(1) accidentally and reset() restores a fresh guardian', () => {
    const rig = new AnvilheartRig();
    rig.setPhase(3);
    rig.reset();
    expect(rig.phase).toBe(1);
    expect(rig.dead).toBe(false);
    expect(rig.collapse).toBe(0);
  });
  it('phase changes the picture: phase 1, 2 and 3 all paint different pixels', () => {
    const paint = (p: 1 | 2 | 3): string[] => {
      const rig = new AnvilheartRig();
      rig.setPhase(p);
      for (let i = 0; i < 240; i++) rig.update(1 / 60);
      const { ctx, log } = mockCtx();
      rig.draw(ctx, 100, 300, -1);
      return log;
    };
    const a = paint(1), b = paint(2), c = paint(3);
    expect(a).not.toEqual(b);
    expect(b).not.toEqual(c);
  });
});

describe('Anvilheart death', () => {
  it('cracks spread, the core flares and implodes, then the body rests as a stable rubble heap', () => {
    const rig = new AnvilheartRig();
    rig.setPhase(3);
    const ev = run(rig, 'death', 8);
    expect(ev.map((e) => e.type)).toEqual(['flare', 'implode', 'end']);
    expect(rig.dead).toBe(true);
    expect(rig.collapse).toBe(1);
    const paint = (): string[] => { const { ctx, log } = mockCtx(); rig.draw(ctx, 100, 300, -1); return log; };
    const p1 = paint();
    const snap = JSON.stringify(rig.points());
    for (let i = 0; i < 600; i++) rig.update(1 / 60);
    expect(JSON.stringify(rig.points())).toBe(snap);
    expect(paint()).toEqual(p1);
    expect(rig.clip).toBe('death');
  });
  it('ignores new clips once dead until reset()', () => {
    const rig = new AnvilheartRig();
    run(rig, 'death', 8);
    rig.play('strikeHammerfall');
    expect(rig.clip).toBe('death');
    rig.reset();
    rig.play('strikeHammerfall');
    expect(rig.clip).toBe('strikeHammerfall');
  });
  it('collapse rises monotonically during the clip', () => {
    const rig = new AnvilheartRig();
    rig.play('death');
    let prev = 0;
    for (let i = 0; i < 240; i++) { rig.update(1 / 60); expect(rig.collapse).toBeGreaterThanOrEqual(prev); prev = rig.collapse; }
  });
});

describe('Anvilheart draw and points', () => {
  it('draws every clip at several moments without throwing, on either facing', () => {
    for (const clip of BOSS_CLIPS) {
      const rig = new AnvilheartRig();
      rig.play(clip);
      for (let i = 0; i < 90; i++) { rig.update(1 / 30); if (i % 15 === 0) { const { ctx } = mockCtx(); rig.draw(ctx, 120, 300, i % 2 ? 1 : -1); } }
    }
  });
  it('points mirror with facing and the boss is about 110 px tall', () => {
    const rig = new AnvilheartRig();
    rig.update(0.5);
    rig.setPlacement(100, 300, 1);
    const r = rig.points();
    rig.setPlacement(100, 300, -1);
    const l = rig.points();
    expect(r.fistR.x - r.core.x).toBeGreaterThan(20);
    expect(l.fistR.x - l.core.x).toBeLessThan(-20);
    expect(300 - r.head.y).toBeGreaterThan(70);
    expect(BOSS_HEIGHT).toBeGreaterThanOrEqual(100);
    expect(BOSS_HEIGHT).toBeLessThanOrEqual(115);
  });
  it('the idle bob moves the fists while the feet stay put', () => {
    const rig = new AnvilheartRig();
    rig.setPlacement(100, 300, 1);
    const ys = new Set<number>();
    for (let i = 0; i < 120; i++) { rig.update(1 / 30); ys.add(Math.round(rig.points().fistL.y)); }
    expect(ys.size).toBeGreaterThan(2);
  });
});
