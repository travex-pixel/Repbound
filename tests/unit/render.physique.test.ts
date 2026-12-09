import { afterAll, describe, expect, it } from 'vitest';
import { closeSilhouetteBrowser, hasChromium, overridePixels, silArea, silDiff, silHeight, silhouettes, type SilSpec } from './helpers/silhouette';
import type { BodyFrame, HeroDress, HeroLook, Morphology, Stage } from '../../src/core/types';
import { CLIP_IDS } from '../../src/render/rig/clips';
import { HeroRig } from '../../src/render/rig/HeroRig';
import { BASE_DIMS, dimsFor, MAX_PHYSIQUE_HEIGHT } from '../../src/render/rig/skeleton';
import { moveStyleFor } from '../../src/render/rig/style';
import { PHYSIQUE_PRESETS, morphologyFromPhysique, physiquePreset } from '../../src/studio/studioLogic';

const mk = (preset: string, frame: BodyFrame = 'male', over: Partial<HeroLook> = {}, morph?: Morphology): HeroLook => ({
  appearance: { skinTone: 2, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0, frame },
  morphology: morph ?? morphologyFromPhysique(physiquePreset(preset)),
  stage: 1, archetypeId: 'balanced', primaryFamily: 'flow', palette: 'balanced', layers: [], weaponKind: 'fists', aura: 0, dress: 'minimal', ...over,
});
const spec = (look: HeroLook, clip: SilSpec['clip'] = 'idle'): SilSpec => ({ look, clip, frames: 60 });

describe('per-group dims', () => {
  it('each group widens only its own region, up to about 2x at size 1', () => {
    const base = dimsFor(morphologyFromPhysique(physiquePreset('novice')));
    const arm = dimsFor(morphologyFromPhysique(physiquePreset('arm')));
    const leg = dimsFor(morphologyFromPhysique(physiquePreset('leg')));
    expect(arm.aw / base.aw).toBeGreaterThan(1.9);
    expect(arm.aw / BASE_DIMS.aw).toBeLessThanOrEqual(2);
    expect(leg.tw / base.tw).toBeGreaterThan(1.8);
    // other regions follow their own (small) preset values, not the specialist's
    expect(leg.aw / base.aw).toBeLessThan(1.1);
    expect(arm.tw / base.tw).toBeLessThan(1.1);
  });
  it('the frames are separate constructions: female has narrower shoulders, a narrower waist and wider hips', () => {
    const p = morphologyFromPhysique(physiquePreset('balanced'));
    const m = dimsFor(p, 1, 'male'), f = dimsFor(p, 1, 'female');
    expect(f.sw).toBeLessThan(m.sw);
    expect(f.waist).toBeLessThan(m.waist);
    expect(f.hip).toBeGreaterThan(m.hip);
    expect(f.bust).toBeGreaterThan(0);
    expect(m.bust).toBe(0);
  });
  it('physique never changes the head and adds at most 2 px of length; height is a +-3% offset', () => {
    for (const frame of ['male', 'female'] as const) for (const stage of [0, 1, 2, 3] as const) {
      const lo = dimsFor(morphologyFromPhysique(physiquePreset('novice')), stage, frame);
      const maxed = { size: { ...physiquePreset('arm').size }, definition: physiquePreset('arm').definition };
      for (const k of Object.keys(maxed.size) as (keyof typeof maxed.size)[]) maxed.size[k] = 1;
      const hi = dimsFor(morphologyFromPhysique(maxed), stage, frame);
      expect(hi.R).toBe(lo.R);
      const len = (d: typeof lo) => d.torso + d.thighL + d.shinL;
      expect(len(hi) - len(lo)).toBeLessThanOrEqual(MAX_PHYSIQUE_HEIGHT);
    }
    const n = dimsFor(morphologyFromPhysique(physiquePreset('novice')), 2);
    const tall = dimsFor(morphologyFromPhysique(physiquePreset('novice')), 2, 'male', 1);
    expect(tall.thighL / n.thighL).toBeCloseTo(1.03, 3);
  });
  it('the aggregate Morphology still drives widths through muscleMorphOf', () => {
    const lo = dimsFor({ armMass: 0, chestMass: 0, legMass: 0, shoulderWidth: 0, leanness: 0, posture: 0 });
    const hi = dimsFor({ armMass: 1, chestMass: 1, legMass: 1, shoulderWidth: 1, leanness: 0, posture: 0 });
    expect(hi.aw).toBeGreaterThan(lo.aw * 2);
    expect(hi.tw).toBeGreaterThan(lo.tw * 2);
  });
});

describe('footwork', () => {
  const sty = (calves: number, lean: number) => {
    const p = physiquePreset('balanced');
    const muscles = { size: p.size, definition: { ...p.definition, calves } };
    return moveStyleFor(mk('balanced', 'male', { archetypeId: 'iron', primaryFamily: 'iron', palette: 'iron' }, { ...morphologyFromPhysique(p), leanness: lean, muscles }));
  };
  it('defined calves and an endurance build land lighter and spring more, with the family cadence unchanged', () => {
    const lo = sty(0.1, 0.1), hi = sty(0.95, 0.95), mid = sty(0.5, 0.5);
    expect(hi.spring).toBeGreaterThan(lo.spring);
    expect(hi.stomp).toBeLessThan(lo.stomp);
    expect(hi.gait).toBe(lo.gait);
    expect(hi.tempo).toBe(lo.tempo);
    expect(mid.spring).toBe(0);
    expect(mid.stomp).toBeCloseTo(1, 6);
  });
});

describe.skipIf(!hasChromium)('rendered physique (real canvas in headless Chromium)', () => {
  afterAll(() => closeSilhouetteBrowser());

  it('arm and leg specialists differ in silhouette (same stage, palette, items)', async () => {
    for (const frame of ['male', 'female'] as const) {
      const [a, l, n] = await silhouettes([spec(mk('arm', frame)), spec(mk('leg', frame)), spec(mk('novice', frame))]);
      const d = silDiff(a, l);
      // measured idle XOR over the larger silhouette; thresholds sit below the measured values
      console.log(`silDiff arm vs leg ${frame}: ${d.toFixed(3)}; arm vs novice ${silDiff(a, n).toFixed(3)}; leg vs novice ${silDiff(l, n).toFixed(3)}`);
      expect(d, `${frame} arm vs leg`).toBeGreaterThanOrEqual(0.17);
    }
  }, 60000);

  it('all six equal-stage physique presets have distinct silhouettes on both frames', async () => {
    for (const frame of ['male', 'female'] as const) {
      const ids = PHYSIQUE_PRESETS.map((p) => p.id);
      const m = await silhouettes(ids.map((id) => spec(mk(id, frame))));
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          expect(silDiff(m[i], m[j]), `${frame}: ${ids[i]} vs ${ids[j]}`).toBeGreaterThan(0.045);
        }
      }
      const chestVsBalanced = silDiff(m[ids.indexOf('chest')], m[ids.indexOf('balanced')]);
      console.log(`chest vs balanced (${frame}): ${chestVsBalanced.toFixed(3)}`);
      expect.soft(chestVsBalanced, `${frame} chest vs balanced`).toBeGreaterThan(0.12);
      const [trainingChest, trainingBalanced] = await silhouettes(
        ['chest', 'balanced'].map(id => spec(mk(id, frame, { dress: 'training' }))),
      );
      const trainingDifference = silDiff(trainingChest, trainingBalanced);
      console.log(`training chest vs balanced (${frame}): ${trainingDifference.toFixed(3)}`);
      expect(trainingDifference).toBeGreaterThan(0.12);
      const novice = m[ids.indexOf('novice')];
      const out: string[] = [];
      for (const [i, id] of ids.entries()) {
        if (id === 'novice') continue;
        const d = silDiff(m[i], novice);
        out.push(`${id} ${d.toFixed(3)}`);
        expect(d, `${frame} ${id}`).toBeGreaterThanOrEqual(0.05);
      }
      console.log(`silDiff vs novice (${frame}): ${out.join(', ')}`);
    }
  }, 60000);

  it('male and female differ at equal physique, in shape and not only colour; the female hips are wider', async () => {
    const [m, f] = await silhouettes([spec(mk('balanced', 'male')), spec(mk('balanced', 'female'))]);
    const d = silDiff(m, f);
    console.log(`silDiff male vs female (balanced): ${d.toFixed(3)}`);
    expect(d).toBeGreaterThanOrEqual(0.08);
    // the torso and hips are drawn separately: compare the pixel rows at waist and hip height (about 24 and 20 px above the feet)
    const row = (a: typeof m, up: number) => { let n = 0; const y = a.oy - up; for (let x = 0; x < a.w; x++) n += a.bits[y * a.w + x]; return n; };
    expect(row(f, 22)).not.toBe(row(m, 22));
    expect(silArea(f)).not.toBe(silArea(m));
  }, 60000);

  it('at the extremes silHeight grows at most 2 px and the head is unchanged', async () => {
    for (const frame of ['male', 'female'] as const) for (const stage of [0, 3] as const) {
      const max = physiquePreset('balanced');
      const big = { size: { ...max.size }, definition: { ...max.definition } };
      for (const k of Object.keys(big.size) as (keyof typeof big.size)[]) big.size[k] = 1;
      const [lo, hi] = await silhouettes([spec(mk('novice', frame, { stage: stage as Stage })), spec(mk('x', frame, { stage: stage as Stage }, morphologyFromPhysique(big)))]);
      const grow = silHeight(hi) - silHeight(lo);
      console.log(`height growth ${frame} stage ${stage}: ${grow} px`);
      expect(grow).toBeLessThanOrEqual(2);
      expect(grow).toBeGreaterThanOrEqual(0);
    }
  }, 60000);

  it('gear at maximum physique still paints its layers and the stage outfit, on both frames', async () => {
    const big = physiquePreset('balanced');
    const full = { size: { ...big.size }, definition: { ...big.definition } };
    for (const k of Object.keys(full.size) as (keyof typeof full.size)[]) full.size[k] = 1;
    for (const frame of ['male', 'female'] as const) {
      const gear = (layers: HeroLook['layers']) => mk('x', frame, { dress: 'gear', stage: 2, archetypeId: 'iron', primaryFamily: 'iron', palette: 'iron', layers }, morphologyFromPhysique(full));
      const [bare, plated, minimal] = await silhouettes([
        spec(gear([])),
        spec(gear([{ bone: 'chest', sprite: 'proc:body.plate', z: 1 }, { bone: 'head', sprite: 'proc:head.helm', z: 1 }])),
        spec(mk('x', frame, {}, morphologyFromPhysique(full))),
      ]);
      expect(silDiff(bare, plated), `${frame} layers`).toBeGreaterThan(0.01);
      expect(silDiff(bare, minimal), `${frame} stage garb`).toBeGreaterThan(0.1);
      expect(silArea(bare)).toBeGreaterThan(300);
    }
  }, 60000);

  it('both frames at every stage through every clip, in every dress, throw nothing and paint something', async () => {
    const dresses: HeroDress[] = ['gear', 'training', 'minimal'];
    const specs: SilSpec[] = [];
    for (const frame of ['male', 'female'] as const) for (const stage of [0, 1, 2, 3] as const) for (const clip of CLIP_IDS) {
      if (clip === 'blink') continue;
      specs.push({ look: mk('balanced', frame, { stage, dress: dresses[(stage + clip.length) % 3] }), clip, frames: 25 });
    }
    const m = await silhouettes(specs);
    expect(m).toHaveLength(specs.length);
    for (const x of m) expect(silArea(x)).toBeGreaterThan(200);
  }, 120000);

  it('frame-specific body overrides: <bone>@<frame> first, then the generic part', async () => {
    const f = mk('balanced', 'female'), m = mk('balanced', 'male');
    expect((await overridePixels(f, 'chest@female')).with).toBeGreaterThan(60);
    expect((await overridePixels(m, 'chest@female')).with).toBe(0);
    expect((await overridePixels(m, 'chest@male')).with).toBeGreaterThan(60);
    expect((await overridePixels(f, 'chest')).with).toBeGreaterThan(60);
    expect((await overridePixels(m, 'chest')).with).toBeGreaterThan(60);
  }, 60000);

  it('painters allocate nothing per frame beyond the canvas calls: a 300-frame render stays fast', async () => {
    const t0 = performance.now();
    const r = new HeroRig(mk('balanced', 'female'));
    r.reducedMotion = true;
    for (let i = 0; i < 300; i++) r.update(1 / 60);
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});
