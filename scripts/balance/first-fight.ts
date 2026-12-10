// Compare the first tier-I fight after one template workout. All saves live in memory.
import { runBattle } from '../../src/core/combat/sim';
import { defaultAppearance } from '../../src/core/save/schema';
import { createMemoryStorage } from '../../src/core/save/store';
import { BUILT_IN_TEMPLATES } from '../../src/core/workouts';
import { GameStore } from '../../src/state/store';
import { draftFromTemplate, draftToWorkout } from '../../src/ui/train/SessionForm';

const now = '2026-12-09T07:30:00+10:00';
const trials = 1000;

function outcomes(store: GameStore) {
  const setup = store.bossSetup(1, 0);
  const totals = { a: 0, b: 0, draw: 0 };
  for (let seed = 1; seed <= trials; seed++) {
    totals[runBattle({ ...setup, seed }).winner]++;
  }
  return totals;
}

for (const template of BUILT_IN_TEMPLATES) {
  const store = new GameStore(createMemoryStorage(), () => now);
  store.boot();
  store.createHero({ name: 'Rowan', appearance: defaultAppearance() });
  const logged = store.logWorkout(draftToWorkout(draftFromTemplate(template), now));
  if (!logged.ok) throw new Error(logged.errors.join(', '));
  const starter = outcomes(store);
  for (const itemId of logged.reward.newItemIds) {
    const item = store.getState().save!.inventory.find(item => item.itemId === itemId);
    if (!item) throw new Error(`Missing Forge item: ${itemId}`);
    store.equip(item.uid);
  }
  const equipped = logged.reward.newItemIds.length ? outcomes(store) : starter;
  console.log(JSON.stringify({
    template: template.id, level: store.getState().derived!.progress.level, trials,
    rewards: logged.reward.newItemIds, starter, equipped,
  }));
}
