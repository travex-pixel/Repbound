import { afterAll, describe, expect, it } from 'vitest';
import { closeSilhouetteBrowser, hasChromium, overridePixels, portraitInfo, silDiff, silHeight, silhouettes } from './helpers/silhouette';
import type { HeroLook, Morphology } from '../../src/core/types';
import { CLIP_IDS, CLIPS, eventsBetween, sampleClip } from '../../src/render/rig/clips';
import { HeroRig } from '../../src/render/rig/HeroRig';
import { resolveStyle } from '../../src/render/rig/itemStyles';
import { resolvePalette, SKIN_TONES } from '../../src/render/rig/palettes';
import { blendPose, CH, N_CHANNELS, newPose } from '../../src/render/rig/pose';
import { apply, BASE_DIMS, clampMorph, dimsFor, MAX_WIDTH_GROWTH, MIN_WIDTH, STAGE_LENGTH } from '../../src/render/rig/skeleton';
import { familyWeights, moveStyleFor } from '../../src/render/rig/style';

const BASE_AW = BASE_DIMS.aw, BASE_TW = BASE_DIMS.tw, BASE_SW = BASE_DIMS.sw;
const M0: Morphology = { armMass: 0, chestMass: 0, legMass: 0, shoulderWidth: 0, leanness: 0, posture: 0 };
const M1: Morphology = { armMass: 1, chestMass: 1, legMass: 1, shoulderWidth: 1, leanness: 1, posture: 1 };
const look = (over: Partial<HeroLook> = {}): HeroLook => ({
  appearance: { skinTone: 2, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 },
  morphology: { armMass: 0.5, chestMass: 0.5, legMass: 0.5, shoulderWidth: 0.5, leanness: 0.5, posture: 0.5 },
  stage: 1, archetypeId: 'iron', primaryFamily: 'iron', palette: 'iron', layers: [], weaponKind: 'fists', aura: 0.3, ...over,
});

describe('pose blending', () => {
  it('converges to the target', () => {
    const cur = newPose(), tgt = newPose();
    tgt[CH.lean] = 0.6; tgt[CH.rootX] = 10;
    for (let i = 0; i < 120; i++) blendPose(cur, tgt, 14, 1 / 60);
    expect(cur[CH.lean]).toBeCloseTo(0.6, 3);
    expect(cur[CH.rootX]).toBeCloseTo(10, 2);
  });
  it('is frame-rate independent', () => {
    const run = (fps: number) => {
      const cur = newPose(), tgt = newPose();
      tgt[CH.armF0] = 2;
      for (let i = 0; i < fps * 0.5; i++) blendPose(cur, tgt, 14, 1 / fps);
      return cur[CH.armF0];
    };
    expect(run(30)).toBeCloseTo(run(240), 6);
    expect(run(60)).toBeCloseTo(run(120), 6);
  });
});

describe('clips', () => {
  it('has every clip the spec lists, all well formed', () => {
    for (const id of ['idle', 'blink', 'walk', 'run', 'windupLight', 'strikeLight', 'windupHeavy', 'strikeHeavy', 'recover', 'dodge', 'block', 'hit', 'stagger', 'victory', 'defeat', 'cast', 'sit', 'sleep', 'stretch', 'sharpen', 'practise', 'inspect', 'cheer', 'transform']) {
      expect(CLIP_IDS).toContain(id);
      const c = CLIPS[id as keyof typeof CLIPS];
      expect(c.keys.length).toBeGreaterThanOrEqual(2);
      expect(c.keys[0].pose.length).toBe(N_CHANNELS);
      for (let i = 1; i < c.keys.length; i++) expect(c.keys[i].t).toBeGreaterThanOrEqual(c.keys[i - 1].t);
      expect(c.keys[c.keys.length - 1].t).toBeLessThanOrEqual(c.duration + 1e-9);
    }
  });
  it('samples keys exactly and interpolates between them; loops wrap', () => {
    const c = CLIPS.walk, out = newPose();
    sampleClip(c, 0, out);
    expect(out[CH.legF0]).toBeCloseTo(c.keys[0].pose[CH.legF0], 6);
    sampleClip(c, c.duration, out);
    expect(out[CH.legF0]).toBeCloseTo(c.keys[0].pose[CH.legF0], 6);
    sampleClip(c, c.duration * 3 + 0.18, out);
    expect(out[CH.legF0]).toBeCloseTo(c.keys[1].pose[CH.legF0], 6);
    const mid = newPose();
    sampleClip(CLIPS.strikeLight, 0.035, mid);
    const a = CLIPS.strikeLight.keys[0].pose[CH.armF0], b = CLIPS.strikeLight.keys[1].pose[CH.armF0];
    expect(mid[CH.armF0]).toBeGreaterThan(Math.min(a, b));
    expect(mid[CH.armF0]).toBeLessThan(Math.max(a, b));
  });
  it('strikes emit exactly one contact event, once', () => {
    for (const id of ['strikeLight', 'strikeHeavy'] as const) {
      let n = 0;
      eventsBetween(CLIPS[id], 0, CLIPS[id].duration, (e) => { if (e.name === 'contact') n++; });
      expect(n).toBe(1);
    }
  });
  it('HeroRig fires contact from update, then returns to idle', () => {
    const r = new HeroRig(look());
    const seen: string[] = [];
    r.play('strikeHeavy', { onEvent: (n) => seen.push(n) });
    for (let i = 0; i < 90; i++) r.update(1 / 60);
    expect(seen.filter((s) => s === 'contact')).toHaveLength(1);
    expect(seen).toContain('end');
    expect(r.currentClip).toBe('idle');
  });
  it('holding clips stay; wind-up holds until the strike', () => {
    const r = new HeroRig(look());
    r.play('windupHeavy');
    for (let i = 0; i < 120; i++) r.update(1 / 60);
    expect(r.currentClip).toBe('windupHeavy');
    r.play('sleep');
    for (let i = 0; i < 200; i++) r.update(1 / 60);
    expect(r.currentClip).toBe('sleep');
  });
  it('contact time does not depend on frame rate', () => {
    const t = (fps: number) => {
      const r = new HeroRig(look());
      let at = -1, k = 0;
      r.play('strikeHeavy', { onEvent: (n) => { if (n === 'contact') at = k / fps; } });
      for (; k < fps; k++) r.update(1 / fps);
      return at;
    };
    expect(Math.abs(t(30) - 0.12)).toBeLessThan(1 / 30 + 1e-9);
    expect(Math.abs(t(240) - 0.12)).toBeLessThan(1 / 240 + 1e-9);
  });
});

describe('morphology', () => {
  it('clamps every channel into 0..1', () => {
    const c = clampMorph({ armMass: 5, chestMass: -3, legMass: NaN, shoulderWidth: 0.4, leanness: 2, posture: -1 });
    expect(c).toEqual({ armMass: 1, chestMass: 0, legMass: 0, shoulderWidth: 0.4, leanness: 1, posture: 0 });
  });
  it('widths span 0.82x to 2x of the base frame (per-group ranges) and never change the head', () => {
    const a = dimsFor(M0), b = dimsFor({ ...M1, leanness: 0 });
    expect(a.aw / BASE_AW).toBeCloseTo(MIN_WIDTH, 6);
    expect(b.aw / BASE_AW).toBeLessThanOrEqual(1 + MAX_WIDTH_GROWTH + 1e-9);
    expect(b.tw / BASE_TW).toBeLessThanOrEqual(1 + MAX_WIDTH_GROWTH + 1e-9);
    expect(b.sw / BASE_SW).toBeLessThanOrEqual(1 + MAX_WIDTH_GROWTH + 1e-9);
    expect(b.sw).toBeGreaterThan(a.sw * 1.7);
    expect(b.R).toBe(a.R);
    const wild = dimsFor({ armMass: 9, chestMass: 9, legMass: 9, shoulderWidth: 9, leanness: 0, posture: 9 });
    expect(wild.aw / BASE_AW).toBeLessThanOrEqual(1 + MAX_WIDTH_GROWTH + 1e-9);
  });
  it('Novice is about 60 px tall with a 22 px head', () => {
    const r = new HeroRig(look({ stage: 0, morphology: M0 }));
    const d = dimsFor(M0);
    expect(d.R * 2).toBe(22);
    const top = r.anchors(0, 0, 1).aboveHead.y; // head top region
    expect(top).toBeLessThan(-45);
    // ground to the tip of the tallest hair spike (about 1.5 R above the skull centre after the wave-2 hair cut)
    const total = d.thighL + d.shinL + d.torso + (d.R - 1) + 1.5 * d.R;
    expect(total).toBeGreaterThan(50);
    expect(total).toBeLessThan(58);
  });
});

describe('stage growth and bearing', () => {
  const stages = [0, 1, 2, 3] as const;
  it('legs, torso and arms lengthen with stage while the head, and so the face, stays the same', () => {
    const d = stages.map((s) => dimsFor(M1, s));
    for (let s = 1; s < 4; s++) {
      expect(d[s].thighL).toBeGreaterThan(d[s - 1].thighL);
      expect(d[s].torso).toBeGreaterThan(d[s - 1].torso);
      expect(d[s].upperL).toBeGreaterThan(d[s - 1].upperL);
      expect(d[s].R).toBe(d[0].R);
    }
    const body = (x: ReturnType<typeof dimsFor>) => x.thighL + x.shinL + x.torso;
    expect(body(d[3]) / body(d[0])).toBeGreaterThan(1.3);
    expect(STAGE_LENGTH).toHaveLength(4);
  });
  it('stage never touches widths: morphology alone decides build', () => {
    for (const s of stages) {
      const a = dimsFor(M0, s), b = dimsFor(M1, s);
      expect(a.aw).toBe(dimsFor(M0, 0).aw);
      expect(b.tw).toBe(dimsFor(M1, 0).tw);
      expect(b.sw).toBeGreaterThan(a.sw * 1.5);
    }
  });
  it('a Novice slouches, fidgets and breathes quickly; an Ascendant stands straight, still and slow', () => {
    const n = look({ stage: 0 }), a = look({ stage: 3 });
    expect(dimsFor(n.morphology, 0).slouch).toBeGreaterThan(dimsFor(a.morphology, 3).slouch + 0.1);
    expect(dimsFor(n.morphology, 0).stance).toBeLessThan(dimsFor(a.morphology, 3).stance);
    const sn = moveStyleFor(n), sa = moveStyleFor(a);
    expect(sn.fidget).toBeGreaterThan(0.9);
    expect(sa.fidget).toBe(0);
    expect(sn.breath).toBeGreaterThan(sa.breath * 1.3);
    // the fidget shows in the pose: the head channel wanders more in a Novice's idle than in an Ascendant's
    const spread = (stage: 0 | 3) => {
      const r = new HeroRig(look({ stage }));
      let lo = 9, hi = -9;
      for (let i = 0; i < 600; i++) { r.update(1 / 60); const h = (r as unknown as { pose: Float32Array }).pose[CH.head]; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      return hi - lo;
    };
    expect(spread(0)).toBeGreaterThan(spread(3) * 1.5);
  });
  it('feet stay on the ground origin and the anchors stay ordered at every stage, family and walking clip', () => {
    for (const stage of stages) for (const f of ['iron', 'gale', 'flow'] as const) for (const clip of ['idle', 'walk', 'run'] as const) {
      const r = new HeroRig(look({ stage, archetypeId: f, primaryFamily: f, weaponKind: 'sword' }));
      r.play(clip, { loop: true });
      for (let i = 0; i < 40; i++) {
        r.update(1 / 60);
        const a = r.anchors(50, 80, 1);
        expect(a.feet).toEqual({ x: 50, y: 80 });
        expect(a.head.y, `${stage}/${f}/${clip}`).toBeLessThan(a.chest.y);
        expect(a.aboveHead.y).toBeLessThan(a.head.y);
        expect(a.chest.y).toBeLessThan(80);
        for (const p of [a.head, a.aboveHead, a.chest, a.hand, a.weaponTip]) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
      }
    }
  });
});

describe('rig', () => {
  it('feet rest on the ground at idle and the root is where we drew it', () => {
    const r = new HeroRig(look());
    for (let i = 0; i < 30; i++) r.update(1 / 60);
    const a = r.anchors(100, 200, 1);
    expect(a.feet).toEqual({ x: 100, y: 200 });
    expect(a.head.y).toBeLessThan(a.chest.y);
    expect(a.chest.y).toBeLessThan(200);
  });
  it('facing -1 mirrors anchors about the feet', () => {
    const r = new HeroRig(look());
    r.play('strikeHeavy');
    for (let i = 0; i < 10; i++) r.update(1 / 60);
    const R = r.anchors(0, 0, 1), L = r.anchors(0, 0, -1);
    expect(L.hand.x).toBeCloseTo(-R.hand.x, 6);
    expect(L.hand.y).toBeCloseTo(R.hand.y, 6);
  });
  it('the strike reaches forward of the idle weapon tip', () => {
    const r = new HeroRig(look({ weaponKind: 'sword' }));
    for (let i = 0; i < 30; i++) r.update(1 / 60);
    const idle = r.anchors(0, 0, 1).hand.x;
    r.play('strikeHeavy');
    for (let i = 0; i < 12; i++) r.update(1 / 60);
    expect(r.anchors(0, 0, 1).hand.x).toBeGreaterThan(idle + 8);
  });
  it('lying down (sleep) puts the head near the ground', () => {
    const r = new HeroRig(look());
    r.play('sleep');
    for (let i = 0; i < 400; i++) r.update(1 / 60);
    expect(r.anchors(0, 0, 1).head.y).toBeGreaterThan(-14);
  });
  it('expressions follow the clip unless forced', () => {
    const r = new HeroRig(look());
    expect(r.expression).toBe('neutral');
    r.play('victory');
    expect(r.expression).toBe('happy');
    r.setExpression('hurt');
    expect(r.expression).toBe('hurt');
    r.setExpression(null);
    expect(r.expression).toBe('happy');
  });
  it('setLook swaps the look without breaking the pose', () => {
    const r = new HeroRig(look());
    r.setLook(look({ stage: 3, palette: 'gale', primaryFamily: 'gale', archetypeId: 'gale' }));
    r.update(1 / 60);
    expect(r.look.stage).toBe(3);
  });
});

describe('movement style', () => {
  it('derives distinct styles per family; nobody is "better" (same total weight)', () => {
    const s = (f: 'iron' | 'gale' | 'flow') => moveStyleFor(look({ archetypeId: f, primaryFamily: f }));
    expect(s('iron').spread).toBeGreaterThan(s('flow').spread);
    expect(s('iron').tempo).toBeLessThan(s('gale').tempo);
    expect(s('gale').lean).toBeGreaterThan(s('flow').lean);
    expect(s('gale').stride).toBeGreaterThan(s('iron').stride);
    expect(s('iron').twoHand).toBeGreaterThan(0.9);
    expect(s('flow').martial).toBeGreaterThan(0.9);
  });
  it('hybrids blend 62/38 and balanced is thirds', () => {
    const w = familyWeights(look({ archetypeId: 'gale+iron', primaryFamily: 'gale' }));
    expect(w).toEqual([['gale', 0.62], ['iron', 0.38]]);
    const iron = moveStyleFor(look({ archetypeId: 'iron', primaryFamily: 'iron' }));
    const gale = moveStyleFor(look({ archetypeId: 'gale', primaryFamily: 'gale' }));
    const hyb = moveStyleFor(look({ archetypeId: 'gale+iron', primaryFamily: 'gale' }));
    expect(hyb.tempo).toBeGreaterThan(iron.tempo);
    expect(hyb.tempo).toBeLessThan(gale.tempo);
    expect(familyWeights(look({ archetypeId: 'balanced' })).reduce((a, [, x]) => a + x, 0)).toBeCloseTo(1, 9);
  });
});

describe('palettes and items', () => {
  it('eight diverse skin tones, all distinct', () => {
    expect(new Set(SKIN_TONES).size).toBe(8);
  });
  it('hybrid palette mixes primary outfit with secondary accent', () => {
    const p = resolvePalette('gale+iron', 'gale');
    expect(p.family).toBe('gale');
    expect(p.secondaryFamily).toBe('iron');
    expect(p.a2).not.toBe(resolvePalette('gale', 'gale').a2);
  });
  it('unknown item ids still resolve to a sensible style for every slot', () => {
    const pal = resolvePalette('flow', 'flow');
    for (const slot of ['weapon', 'head', 'body', 'arms', 'legs', 'feet', 'back'] as const) {
      const s = resolveStyle('mystery-thing-123', slot, pal, undefined, 'sword');
      expect(s.shape).toBeTruthy();
      expect(s.colors.main).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(resolveStyle('x', 'body', pal, '#112233').colors.main).toBe('#112233');
  });
  it('apply() maps bone points', () => {
    expect(apply([1, 0, 0, 1, 5, 6], 1, 2)).toEqual([6, 8]);
  });
});

describe.skipIf(!hasChromium)('rendered silhouettes (real canvas in headless Chromium)', () => {
  afterAll(() => closeSilhouetteBrowser());
  const mid: Morphology = { armMass: 0.5, chestMass: 0.5, legMass: 0.5, shoulderWidth: 0.5, leanness: 0.5, posture: 0.5 };
  const mk = (f: 'iron' | 'gale' | 'flow', stage: 0 | 1 | 2 | 3, morph = mid, palette = 'balanced'): HeroLook => look({ archetypeId: f, primaryFamily: f, palette, stage, morphology: morph, aura: 0 });
  const names = ['iron', 'gale', 'flow'] as const;
  // Measured (idle / walk / run, same balanced outfit, stage 2, no aura, XOR pixels over the larger silhouette,
  // 150 frames; the pairs are iron-gale, iron-flow, gale-flow):
  //   before R3: idle 0.52 0.53 0.62, walk 0.21 0.10 0.27, run 0.42 0.21 0.50
  //   after  R3: idle 0.65 0.54 0.65, walk 0.54 0.49 0.71, run 0.48 0.57 0.74
  // (the walk and run cadences now differ by family, so the value moves with the frame; over 90/150/230 frames the
  // minimum was idle 0.52, walk 0.45, run 0.38.) Thresholds sit below the new minimum and above what the old
  // poses reached, so a regression to them fails.
  const MIN: Record<'idle' | 'walk' | 'run', number> = { idle: 0.5, walk: 0.35, run: 0.35 };
  for (const clip of ['idle', 'walk', 'run'] as const) {
    const min = MIN[clip];
    it(`Iron, Gale and Flow differ by body and movement alone in ${clip} (>= ${min} of silhouette pixels per pair)`, async () => {
      const m = await silhouettes(names.map((f) => ({ look: mk(f, 2), clip, frames: 150 })));
      for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) expect(silDiff(m[i], m[j]), `${names[i]} vs ${names[j]}`).toBeGreaterThanOrEqual(min);
    }, 60000);
  }
  it('stage 0 and stage 3 differ in the body: >= 10% taller and >= 35% of idle silhouette pixels, same family, morphology and appearance', async () => {
    // Measured after R3: height +12% Iron, +22% Gale, +20% Flow; idle XOR 0.46 / 0.69 / 0.54.
    // Before R3: height +0% / +0% / +3%; idle XOR 0.20 / 0.24 / 0.32.
    for (const f of names) {
      const m = await silhouettes([0, 3].map((s) => ({ look: mk(f, s as 0, mid, f), clip: 'idle' as const, frames: 150 })));
      expect(silHeight(m[1]) / silHeight(m[0]), `${f} height`).toBeGreaterThanOrEqual(1.1);
      expect(silDiff(m[0], m[1]), `${f} idle`).toBeGreaterThanOrEqual(0.35);
    }
  }, 60000);
  it('every stage step changes the silhouette: >= 15% (measured 19.8-39.5% after R3; 4.6-20.9% before)', async () => {
    for (const f of names) {
      const m = await silhouettes([0, 1, 2, 3].map((s) => ({ look: mk(f, s as 0, mid, f), clip: 'idle' as const, frames: 150 })));
      for (let s = 0; s < 3; s++) expect(silDiff(m[s], m[s + 1]), `${f} stage ${s} to ${s + 1}`).toBeGreaterThanOrEqual(0.15);
    }
  }, 60000);
  it('morphology 0 and 1 (leanness 0) are visibly different bodies: >= 30% of silhouette pixels (measured 39%)', async () => {
    const e = (v: number): Morphology => ({ armMass: v, chestMass: v, legMass: v, shoulderWidth: v, leanness: 0, posture: v });
    const m = await silhouettes([0, 1].map((v) => ({ look: mk('flow', 1, e(v), 'flow'), clip: 'idle' as const, frames: 150 })));
    expect(silDiff(m[0], m[1])).toBeGreaterThanOrEqual(0.3);
  }, 60000);
  it('detail 2 renders the same painters at twice the density, still thresholded with an ink outline', async () => {
    const p = await portraitInfo(mk('iron', 1));
    expect(p.d2.w).toBe(p.d1.w * 2);
    expect(p.d2.h).toBe(p.d1.h * 2);
    expect(p.d2.scale).toBe(0.5);
    expect(p.d2.partial).toBe(0); // alpha is 0 or 255 after the threshold pass
    expect(p.d1.partial).toBe(0);
    expect(p.d2.opaque / p.d1.opaque).toBeGreaterThan(3.2);
    expect(p.d2.opaque / p.d1.opaque).toBeLessThan(4.8);
    expect(p.d2.ink).toBeGreaterThan(p.d1.ink * 1.5); // outline plus brow and eye ink: more of it, not just scaled
  }, 60000);
});

describe('movement style wave 2', () => {
  it('Iron sits low and wide, Gale leans and rises onto its toes, Flow stands tall and glides', () => {
    const s = (f: 'iron' | 'gale' | 'flow') => moveStyleFor(look({ archetypeId: f, primaryFamily: f }));
    expect(s('iron').sink).toBeGreaterThan(0.4);
    expect(s('flow').sink).toBeLessThan(0);
    expect(s('gale').toe).toBeGreaterThan(0.3);
    expect(s('iron').toe).toBe(0);
    expect(s('gale').lean).toBeGreaterThan(0.2);
    expect(s('flow').sway).toBeGreaterThan(0);
    expect(s('iron').breath).toBeGreaterThan(s('flow').breath);
  });
  it('gait: Iron is slow and drops its weight into each step, Gale is quick and springs, Flow glides', () => {
    const s = (f: 'iron' | 'gale' | 'flow') => moveStyleFor(look({ archetypeId: f, primaryFamily: f }));
    expect(s('iron').gait).toBeLessThan(s('flow').gait);
    expect(s('flow').gait).toBeLessThan(s('gale').gait);
    expect(s('iron').stomp).toBeGreaterThan(0.9);
    expect(s('gale').spring).toBeGreaterThan(0.9);
    expect(s('flow').glide).toBeGreaterThan(0.9);
    expect(s('iron').glide + s('iron').spring).toBe(0);
    // hybrids blend by weight
    const h = moveStyleFor(look({ archetypeId: 'gale+iron', primaryFamily: 'gale' }));
    expect(h.gait).toBeGreaterThan(s('iron').gait);
    expect(h.gait).toBeLessThan(s('gale').gait);
  });
  it('follow-through: hair and cape springs lag a lunge and overshoot, and stay allocation-free state', () => {
    const r = new HeroRig(look());
    for (let i = 0; i < 30; i++) r.update(1 / 60);
    r.play('strikeHeavy');
    let peak = 0;
    for (let i = 0; i < 40; i++) { r.update(1 / 60); peak = Math.max(peak, Math.abs((r as unknown as { fx: number }).fx)); }
    expect(peak).toBeGreaterThan(0.3);
    for (let i = 0; i < 400; i++) r.update(1 / 60);
    expect(Math.abs((r as unknown as { fx: number }).fx)).toBeLessThan(0.05);
  });
});

describe.skipIf(!hasChromium)('artist body-part overrides (parts.json)', () => {
  it('a PNG for body:chest replaces the painted chest', async () => {
    const r = await overridePixels(look(), 'chest');
    expect(r.without).toBe(0);
    expect(r.with).toBeGreaterThan(60); // 10x12 sprite, partly covered by the front arm and scarf
  }, 60_000);
});
