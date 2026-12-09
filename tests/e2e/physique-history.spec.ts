import { expect, test, type Page } from '@playwright/test';
import type { GameStore } from '../../src/state/store';
import { flushStorage, freezeAndStep, gotoTab, openApp } from './helpers';

type Hook = { __REPBOUND_TEST__: { store: GameStore } };
const photo = async (page: Page, name: string) => {
  await page.getByTestId('btn-hero').click();
  await expect(page.getByTestId('character-sheet')).toBeVisible();
  // The character preview shares the Hearth scene and swaps its camera and actor.
  await expect(page.getByTestId('ctab-gear')).toHaveAttribute('aria-selected', 'true');
  await freezeAndStep(page, 36);
  await page.screenshot({ path: 'docs/qa/t35-history-' + name + '-390.png', style: 'nextjs-portal { display: none !important; }' });
};

test('a local player gains visible physique from a history of logged strength sessions', async ({ page }) => {
  test.setTimeout(120000);
  await openApp(page, { fixedClock: true });
  await page.evaluate(() => {
    const { store } = (window as unknown as Hook).__REPBOUND_TEST__;
    store.createHero({ name: 'Tarin', appearance: { skinTone: 2, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 } });
    store.completeOnboarding();
  });
  await photo(page, 'before');
  await page.getByTestId('character-sheet-close').click();

  // Compress 26 calendar weeks into a browser test. Every fixture goes through
  // the running store's validated logWorkout entry point in an isolated player slot.
  const gains = await page.evaluate(() => {
    const { store } = (window as unknown as Hook).__REPBOUND_TEST__;
    const before = store.getState().derived!.progress.morphology.muscles!.size.arms;
    for (let i = 0; i < 77; i++) {
      const day = 7 * Math.floor(i / 3) + (i % 3) * 2;
      const performedAt = new Date(Date.UTC(2026, 0, 5 + day, 7)).toISOString();
      const logged = store.logWorkout({ id: 'curl-' + i, performedAt, category: 'strength', durationMin: 45, rpe: 6,
        exercises: [{ exerciseId: 'bicep-curl', sets: 4, reps: 8, loadKg: 40 }] });
      if (!logged.ok) throw new Error(logged.errors.join(', '));
    }
    return store.getState().derived!.progress.morphology.muscles!.size.arms - before;
  });
  expect(gains).toBeGreaterThan(0.2);
  await flushStorage(page);
  await page.reload();
  await gotoTab(page, 'train');
  await page.getByTestId('btn-repeat-last').click();
  await page.getByTestId('btn-forge-it').click();
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  await flushStorage(page);
  await page.reload();
  await gotoTab(page, 'hearth');
  const sessions = await page.evaluate(() => (window as unknown as Hook).__REPBOUND_TEST__.store.getState().save!.workouts.length);
  expect(sessions).toBe(78);
  await photo(page, 'after');
});
