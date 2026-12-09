import type { EquipSlot, ItemDef, OwnedItem, ProgressState } from '../../core/types';
import { FAMILY_LABEL } from '../format';

export function gearGoal(
  slot: EquipSlot, items: readonly ItemDef[], owned: readonly OwnedItem[],
  progress: Pick<ProgressState, 'level' | 'familyTier'>,
): string | undefined {
  const candidates = items.filter(item => item.slot === slot && !owned.some(o => o.itemId === item.id));
  const levels = candidates.flatMap(item => item.unlock.kind === 'level' && item.unlock.level > progress.level
    ? [{ name: item.name, level: item.unlock.level }] : []);
  const nextLevel = levels.sort((a, b) => a.level - b.level)[0];
  if (nextLevel) return `${nextLevel.name} at level ${nextLevel.level}`;
  const tiers = candidates.flatMap(item => {
    const unlock = item.unlock;
    if (unlock.kind !== 'familyTier' || unlock.tier <= progress.familyTier[unlock.family]) return [];
    return [{ name: item.name, family: unlock.family, tier: unlock.tier, remaining: unlock.tier - progress.familyTier[unlock.family] }];
  });
  const nextTier = tiers.sort((a, b) => a.remaining - b.remaining)[0];
  return nextTier && `${nextTier.name} at ${FAMILY_LABEL[nextTier.family]} tier ${nextTier.tier}`;
}
