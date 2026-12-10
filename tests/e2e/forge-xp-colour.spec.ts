import { expect, test } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { openApp } from './helpers';

test.use({ reducedMotion: 'reduce' });

for (const action of ['shorten', 'extend', 'delete'] as const) {
  test(`Forge displays the signed XP change when players ${action} a workout`, async ({ page }, info) => {
    await openApp(page, { fixedClock: true });
    const delta = await page.evaluate(action => {
      const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
      store.enterDemo('day1');
      const logged = store.logWorkout({ id: 'run', durationMin: 30, rpe: 6, category: 'run', performedAt: store.clock() });
      if (!logged.ok) throw new Error(logged.errors.join(', '));
      store.consumeReward(logged.reward.id);
      if (action === 'delete') return store.deleteWorkout('run')!.diff.xpGained;
      const edited = store.editWorkout('run', { durationMin: action === 'shorten' ? 15 : 45 });
      if (!edited.ok) throw new Error(edited.errors.join(', '));
      return edited.reward.diff.xpGained;
    }, action);
    expect(action === 'extend' ? delta > 0 : delta < 0).toBe(true);

    const colour = await page.evaluate(gain => {
      const sample = document.createElement('span');
      sample.style.color = gain ? 'var(--jade)' : 'var(--crimson)';
      document.body.append(sample);
      const value = getComputedStyle(sample).color;
      sample.remove();
      return value;
    }, delta > 0);
    const strip = page.getByTestId('strip-xp');
    const result = page.getByTestId('gain-xp');
    const signedAmount = (delta < 0 ? '−' : '+') + Math.abs(delta);
    await expect(strip).toHaveText(signedAmount);
    const stripColour = await strip.evaluate(node => getComputedStyle(node).color);
    await page.getByTestId('btn-forge-skip').click();
    await expect(result).toHaveText(signedAmount);
    if (action === 'shorten') {
      await page.screenshot({ path: info.outputPath('edit-xp.png'), animations: 'disabled' });
    }
    expect(stripColour).toBe(colour);
    await expect(result).toHaveCSS('color', colour);
  });
}
