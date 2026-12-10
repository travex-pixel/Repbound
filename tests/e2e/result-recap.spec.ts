import { expect, test } from '@playwright/test';
import { bossCombatant } from '../../src/core/combat/stats';
import type { GameStore } from '../../src/state/store';
import { attrs, hero, setupOf } from '../unit/combat-helpers';
import { bootDemo, gotoTab } from './helpers';

test('results explain the outcome and keep battle stats available', async ({ page }) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'arena');
  await page.getByTestId('btn-prepare').click();
  await page.getByTestId('btn-fight').click();
  await page.getByTestId('btn-skip').click();
  const card = page.getByTestId('battle-results');
  await expect(card.getByTestId('battle-recap')).toBeVisible();
  await expect(card.getByTestId('training-tip')).toBeVisible();
  await expect(card.locator('.btn.primary:enabled')).toHaveCount(1);
  const stats = card.locator('details');
  await expect(stats.getByText('Counters')).toBeHidden();
  await stats.locator('summary').click();
  await expect(stats.getByText('Counters')).toBeVisible();
  await card.getByTestId('btn-results-done').click();
  await expect(card).toHaveCount(0);
});

test('the replay names Forgequake when it ends the fight', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  const fighter = hero('Rowan', attrs(8, 6, 4, 4, 4, 4), 2, { abilities: [], tactic: 'measured' });
  const fight = setupOf(fighter, bossCombatant('anvilheart', 1), 5, 'boss');
  const id = await page.evaluate(setup => {
    const { store } = (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__;
    return store.fightOpponent(setup, setup.b.name, true).record.id;
  }, fight);
  await gotoTab(page, 'arena');
  await page.getByTestId(`btn-replay-${id}`).click();
  await page.getByTestId('btn-skip').click();
  const recap = page.getByTestId('battle-recap');
  await expect(recap).toBeVisible();
  await page.screenshot({ path: info.outputPath('finisher.png'), animations: 'disabled' });
  await expect(recap).toContainText('won with Forgequake');
});

test('the balanced duel tip leads to tactics and the next duel uses the choice', async ({ page }, info) => {
  await bootDemo(page, { fixedClock: true });
  await gotoTab(page, 'friends');
  const rival = page.getByTestId('rival-list').getByRole('button').first();
  const challenge = page.getByTestId('btn-challenge-balanced');
  await rival.click();
  await challenge.click();
  await page.getByTestId('btn-skip').click();
  const tip = page.getByTestId('training-tip');
  await expect(tip).toBeVisible();
  await page.screenshot({ path: info.outputPath('duel-tip.png'), animations: 'disabled' });
  await expect(tip).toContainText('tap your hero’s name and open Abilities');
  await page.getByTestId('btn-results-done').click();
  await page.getByTestId('hud-hero').click();
  await page.getByRole('tab', { name: 'Abilities' }).click();
  await page.getByRole('button', { name: 'Defensive', exact: true }).click();
  await page.getByTestId('character-sheet-close').click();
  await rival.click();
  await challenge.click();
  await expect(page.getByTestId('battle-overlay')).toBeVisible();
  const setup = await page.evaluate(() =>
    (window as unknown as { __REPBOUND_TEST__: { store: GameStore } }).__REPBOUND_TEST__.store.getState().save?.battles.at(-1)?.setup
  );
  expect(setup?.mode).toBe('balanced');
  expect(setup?.a.loadout.tactic).toBe('defensive');
});
