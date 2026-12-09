import { afterAll, describe, expect, it } from 'vitest';
import { buildHeroLook } from '../../src/core/character';
import { starterItems } from '../../src/core/items/inventory';
import { computeProgress } from '../../src/core/progression';
import { defaultAppearance } from '../../src/core/save/schema';
import type { Workout } from '../../src/core/types';
import { closeSilhouetteBrowser, hasChromium, silDiff, silhouettes } from './helpers/silhouette';

// Both histories contain the same dates, category, duration and set counts.
// Only the exercised muscle changes. Both heroes wear the same starter items.
function strengthHistory(exerciseId: string): Workout[] {
  return Array.from({ length: 78 }, (_, i) => {
    const day = 7 * Math.floor(i / 3) + (i % 3) * 2;
    const time = new Date(Date.UTC(2026, 0, 5 + day, 7)).toISOString();
    return { id: 'session-' + i, performedAt: time, loggedAt: time, category: 'strength', durationMin: 45,
      rpe: 6, source: { kind: 'manual' }, exercises: [{ exerciseId, sets: 4, reps: 8, loadKg: 40 }] };
  });
}

describe.skipIf(!hasChromium)('visible training history', () => {
  afterAll(closeSilhouetteBrowser);

  it('equal-level heroes with the same class, stage and gear show the trained region on both frames', async () => {
    const arm = computeProgress(strengthHistory('bicep-curl'));
    const legs = computeProgress(strengthHistory('squat'));
    expect(arm.level).toBe(legs.level);
    expect(arm.morphology.muscles!.size.arms).toBeGreaterThan(legs.morphology.muscles!.size.arms);
    expect(legs.morphology.muscles!.size.thighs).toBeGreaterThan(arm.morphology.muscles!.size.thighs);
    for (const frame of ['male', 'female'] as const) {
      const hero = { name: 'Test', appearance: { ...defaultAppearance(), frame }, createdAt: '' };
      const looks = [arm, legs].map(progress => buildHeroLook(hero, progress, starterItems()));
      expect(looks[0].archetypeId).toBe(looks[1].archetypeId);
      expect(looks[0].stage).toBe(looks[1].stage);
      expect(looks[0].layers).toEqual(looks[1].layers);
      const [a, b] = await silhouettes(looks.map(look => ({ look, clip: 'idle', frames: 60 })));
      const difference = silDiff(a, b);
      console.log(frame, 'level', arm.level, 'same gear silhouette difference', difference.toFixed(3));
      expect(difference).toBeGreaterThan(0.02);
    }
  }, 60000);
});
