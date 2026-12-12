import { test, expect, webkit } from '@playwright/test';
import { existsSync } from 'node:fs';
import { creations, expectClean, openApp, stats, storageBackend, watch } from './helpers';

// The first two minutes at 390x844, driven only by taps on the real UI. The test hook is used to
// read state and the storage backend, never to progress the journey.
test.skip(
  ({ browserName }) => browserName === 'webkit' && !existsSync(webkit.executablePath() || '/nonexistent'),
  'blocked: the WebKit browser is not installed in this environment',
);

const shot = (name: string) => `docs/qa/e2e-journey-${name}.png`;

type Hook = { store: { getState(): { save: { workouts: unknown[]; inventory: { uid: string; id: string }[]; loadout: unknown; onboarded: boolean; hero: { name: string } } | null; derived: { equipped: { id: string }[] } | null; phase: string } } };

test('@critical first two minutes: title to results, then reload keeps progress', async ({ page, browserName }) => {
  test.setTimeout(120_000);
  const errors = watch(page);
  await openApp(page);
  expect(await storageBackend(page)).toBe('indexeddb');
  const prefix = browserName === 'webkit' ? 'webkit-' : '';
  const snap = (n: string) => page.screenshot({ path: shot(prefix + n) });

  // title
  await expect(page.getByTestId('btn-begin')).toBeVisible();
  await snap('01-title');
  await page.getByTestId('btn-begin').click();

  // name + look
  await page.getByTestId('input-name').fill('Brynja');
  await page.getByTestId('hair-2').click();
  await snap('02-look');
  await page.getByTestId('btn-look-next').click();

  // premise
  await expect(page.getByTestId('premise')).toBeVisible();
  await snap('03-premise');
  await page.getByTestId('btn-premise-next').click();

  // full-body workout
  // Exploring a demo must preserve the new player's empty workout ledger.
  await page.getByTestId('btn-practice-demo').click();
  await page.getByTestId('btn-exit-demo').click();
  expect(await page.evaluate(() => (window as unknown as { __REPBOUND_TEST__: Hook }).__REPBOUND_TEST__.store.getState().save!.workouts.length)).toBe(0);
  await page.getByTestId('tpl-full-body').click();
  await expect(page.getByTestId('btn-forge-it')).toBeVisible();
  await snap('04-confirm');
  await page.getByTestId('btn-forge-it').click();

  // forge sequence: gains show, then continue
  await expect(page.getByTestId('forge-overlay')).toBeVisible();
  await expect(page.getByTestId('gain-xp')).toBeVisible({ timeout: 30_000 });
  await snap('05-forge');
  await page.getByTestId('btn-forge-continue').click();

  // equip prompt (only when the session unlocked an item)
  const equip = page.getByTestId('equip-prompt');
  await expect(equip).toBeVisible();
  await snap('06-equip');
  const equipBtn = equip.locator('[data-testid^="btn-equip-"]:not([data-testid="btn-equip-done"])').first();
  await expect(equipBtn).toBeVisible();
  const equippedId = (await equipBtn.getAttribute('data-testid'))!.replace('btn-equip-', '');
  await equipBtn.click();
  await page.getByTestId('btn-equip-done').click();
  await expect(page.getByTestId('forge-overlay')).toHaveCount(0);

  // arena
  await expect(page.getByTestId('stirs-line')).toBeVisible();
  await snap('07-stirs');
  await page.getByTestId('btn-enter-arena').click();
  await expect(page.getByTestId('btn-fight')).toBeVisible();
  await snap('08-arena');
  await page.getByTestId('btn-fight').click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  await page.getByTestId('speed-4').click();
  await snap('09-battle');
  await expect(page.getByTestId('battle-results')).toBeVisible({ timeout: 60_000 });
  // the results card sits at the top, so the winner stays in view below it and on screen
  const card = (await page.locator('.results-card').boundingBox())!;
  type Probe = { viewport: { h: number }; hero: { y0: number; y1: number } | null };
  const heroBelowCard = async () => {
    const p = await page.evaluate(() => (window as unknown as { __REPBOUND_RENDER__: { arena(): Probe } }).__REPBOUND_RENDER__.arena());
    return !!p.hero && p.hero.y0 >= card.y + card.height && p.hero.y1 <= p.viewport.h;
  };
  await expect.poll(heroBelowCard, { timeout: 5_000 }).toBe(true);
  await snap('10-results');

  const before = await page.evaluate(() => {
    const s = (window as unknown as { __REPBOUND_TEST__: Hook }).__REPBOUND_TEST__.store.getState();
    return { workouts: s.save!.workouts.length, onboarded: s.save!.onboarded, name: s.save!.hero.name, equipped: s.derived!.equipped.map((i) => i.id) };
  });
  expect(before.workouts).toBe(1);
  expect(before.onboarded).toBe(false);
  expect(before.equipped).toContain(equippedId);
  expect(await creations(page)).toBe(1);

  // Reload in the same click task, after React handles the results action. No flush hook or pause:
  // pagehide must submit the new onboarding state while the document still owns its connection.
  await page.evaluate(() => document.addEventListener('click', (event) => {
    if ((event.target as Element).closest('[data-testid="btn-results-done"]')) location.reload();
  }, { once: true }));
  await Promise.all([
    page.waitForEvent('framenavigated', frame => frame === page.mainFrame()),
    page.getByTestId('btn-results-done').click(),
  ]);
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'ready', { timeout: 60_000 });
  await expect(page.getByTestId('tab-hearth')).toBeVisible();
  await expect(page.getByTestId('btn-begin')).toHaveCount(0);
  expect(await storageBackend(page)).toBe('indexeddb');
  const after = await page.evaluate(() => {
    const s = (window as unknown as { __REPBOUND_TEST__: Hook }).__REPBOUND_TEST__.store.getState();
    return { workouts: s.save!.workouts.length, onboarded: s.save!.onboarded, name: s.save!.hero.name, equipped: s.derived!.equipped.map((i) => i.id) };
  });
  expect(after).toEqual({ ...before, onboarded: true });
  await snap('11-hearth');
  await page.getByTestId('btn-hero').first().click().catch(() => undefined);
  await snap('12-after-reload');
  expect((await stats(page)).contextLost).toBe(false);
  expectClean(errors);
});
