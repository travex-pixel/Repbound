import { expect, it } from 'vitest';
import { allItems } from '../../src/core/items/inventory';
import { gearGoal } from '../../src/ui/hearth/gearGoal';

it('shows the level reward for the selected slot and excludes an item already owned', () => {
  const progress = { level: 1, familyTier: { iron: 0, gale: 0, flow: 0 } };
  expect(gearGoal('head', allItems(), [], progress)).toBe("Wayfarer's Cap at level 6");
  expect(gearGoal('head', allItems(), [{
    itemId: 'wayfarer-cap', uid: 'wayfarer-cap#1', acquiredAt: '2026-01-01', source: 'progression',
  }], progress)).toBe('Gale Hood at Gale tier 1');
});

it('omits the goal when the only outstanding rewards come from bosses', () => {
  expect(gearGoal('back', allItems(), [], { level: 100, familyTier: { iron: 3, gale: 3, flow: 3 } })).toBeUndefined();
});
