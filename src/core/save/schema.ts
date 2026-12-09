// Save defaults and constructors. The SaveData contract itself lives in ../types.
import type { Hero, HeroAppearance, Loadout, OwnedItem, SaveData, Settings } from '../types';
import { SAVE_SCHEMA } from '../types';
import { equipItem, grantItem, starterItems } from '../items/inventory';

export { SAVE_SCHEMA };

export const BATTLE_HISTORY_CAP = 50;
export const PLAYER_SLOT = 'player';

export function defaultSettings(): Settings {
  return { reducedMotion: 'system', sound: true, soundVolume: 0.7, units: 'metric', skipLongRewards: false, battleSpeed: 1, sanctuaryOutfit: 'training' };
}

export function defaultLoadout(): Loadout {
  return { abilities: [], signature: 'forge-strike', tactic: 'measured' };
}

export function defaultAppearance(): HeroAppearance {
  return { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 };
}

/** A fresh save: starters granted and equipped, no workouts, default settings. */
export function newSave(slot: string, hero: Hero, nowIso: string): SaveData {
  let save: SaveData = {
    schema: SAVE_SCHEMA,
    slot,
    createdAt: nowIso,
    updatedAt: nowIso,
    onboarded: false,
    hero,
    workouts: [],
    templates: [],
    inventory: [] as OwnedItem[],
    equipped: {},
    loadout: defaultLoadout(),
    battles: [],
    bossesDefeated: {},
    seenUnlocks: [],
    settings: defaultSettings(),
  };
  for (const it of starterItems()) save = grantItem(save, it.id, 'starter', nowIso);
  for (const o of save.inventory) save = equipItem(save, o.uid);
  return save;
}
