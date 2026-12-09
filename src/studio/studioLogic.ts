// Pure helpers for the Artist Studio: presets, look building, plain-words problem explanations.
// No DOM here so it can be unit-tested headless.
import type { EquipSlot, FamilyId, HeroAppearance, HeroLook, ItemDef, Morphology, Stage } from '../core/types';
import { EQUIP_SLOTS } from '../core/types';
import type { SpriteSource } from '../render/rig/HeroRig';
import type { AssetRegistry } from '../assets/registry';

export const PALETTES: { id: string; label: string; primary: FamilyId }[] = [
  { id: 'iron', label: 'Iron', primary: 'iron' },
  { id: 'gale', label: 'Gale', primary: 'gale' },
  { id: 'flow', label: 'Flow', primary: 'flow' },
  { id: 'gale+iron', label: 'Gale + Iron', primary: 'iron' },
  { id: 'flow+iron', label: 'Flow + Iron', primary: 'iron' },
  { id: 'flow+gale', label: 'Flow + Gale', primary: 'gale' },
  { id: 'balanced', label: 'Balanced', primary: 'flow' },
];

export const MORPH_PRESETS: { id: string; label: string; m: Morphology }[] = [
  { id: 'neutral', label: 'Neutral', m: { armMass: 0.3, chestMass: 0.3, legMass: 0.3, shoulderWidth: 0.3, leanness: 0.3, posture: 0.3 } },
  { id: 'lifter', label: 'Lifter', m: { armMass: 0.9, chestMass: 0.9, legMass: 0.6, shoulderWidth: 0.9, leanness: 0.1, posture: 0.3 } },
  { id: 'runner', label: 'Runner', m: { armMass: 0.1, chestMass: 0.2, legMass: 0.7, shoulderWidth: 0.2, leanness: 0.9, posture: 0.6 } },
  { id: 'monk', label: 'Monk', m: { armMass: 0.4, chestMass: 0.4, legMass: 0.4, shoulderWidth: 0.4, leanness: 0.6, posture: 1 } },
  { id: 'max', label: 'Max', m: { armMass: 1, chestMass: 1, legMass: 1, shoulderWidth: 1, leanness: 1, posture: 1 } },
  { id: 'min', label: 'Min', m: { armMass: 0, chestMass: 0, legMass: 0, shoulderWidth: 0, leanness: 0, posture: 0 } },
];

export const SKIN_COUNT = 6;
export const EXPRESSIONS = ['auto', 'neutral', 'determined', 'happy', 'strain', 'hurt', 'sleep'] as const;
export type ExpressionChoice = (typeof EXPRESSIONS)[number];
export const BACKGROUNDS = ['plain', 'checker', 'hearth', 'arena'] as const;
export type Background = (typeof BACKGROUNDS)[number];
export const ZOOMS = [1, 2, 4] as const;
export type Zoom = (typeof ZOOMS)[number];

export type Equipment = Partial<Record<EquipSlot, string>>;

export interface StudioSettings {
  palette: string;
  stage: Stage;
  morph: string;
  skinTone: number;
  equipment: Equipment;
}

export function paletteInfo(id: string) {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

/** Build the HeroLook the rig draws, from the Studio's choices and the equipped item definitions. */
export function buildStudioLook(s: StudioSettings, lookup: (id: string) => ItemDef | undefined): HeroLook {
  const equipped: ItemDef[] = [];
  for (const slot of EQUIP_SLOTS) {
    const id = s.equipment[slot];
    const def = id ? lookup(id) : undefined;
    if (def && def.slot === slot) equipped.push(def);
  }
  const weapon = equipped.find((i) => i.slot === 'weapon');
  const appearance: HeroAppearance = { skinTone: s.skinTone, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 };
  const morphology = (MORPH_PRESETS.find((p) => p.id === s.morph) ?? MORPH_PRESETS[0]).m;
  return {
    appearance, morphology, stage: s.stage,
    archetypeId: s.palette, primaryFamily: paletteInfo(s.palette).primary, palette: s.palette,
    layers: equipped.flatMap((i) => i.layers),
    weaponKind: weapon?.weaponKind ?? 'fists',
    aura: s.stage / 3 * 0.7,
  };
}

/** Same look with one slot swapped (side-by-side comparison). */
export function withSlot(s: StudioSettings, slot: EquipSlot, itemId: string | undefined): StudioSettings {
  const equipment = { ...s.equipment };
  if (itemId) equipment[slot] = itemId; else delete equipment[slot];
  return { ...s, equipment };
}

/** Sprite ids ("png:...") used by a look, to preload before drawing. */
export function pngSpriteIds(look: HeroLook): string[] {
  return [...new Set(look.layers.map((l) => l.sprite).filter((s) => s.startsWith('png:')))];
}

/** Adapter from the asset registry to the rig's SpriteSource. Call `preload` before drawing; get() is synchronous. */
export interface PreloadedSprites extends SpriteSource {
  preload(ids: string[]): Promise<string[]>;
  loadedCount(): number;
}
export function spriteSourceFromRegistry(registry: AssetRegistry, loader?: (id: string) => Promise<CanvasImageSource>): PreloadedSprites {
  const load = loader ?? ((id: string) => registry.loadImage(id));
  const images = new Map<string, CanvasImageSource>();
  return {
    get(id) {
      const img = images.get(id);
      const meta = registry.spriteMeta(id);
      return img && meta ? { img, pivot: meta.pivot, size: meta.size } : null;
    },
    loadedCount: () => images.size,
    async preload(ids) {
      const failed: string[] = [];
      await Promise.all(ids.map(async (id) => {
        if (images.has(id)) return;
        try { images.set(id, await load(id)); } catch (e) { failed.push(`${id}: ${(e as Error).message}`); }
      }));
      return failed;
    },
  };
}

export interface ExplainedProblem { problem: string; what: string; fix: string }

/** Turn a registry/validator message into plain words and a next step. Unknown messages pass through with a generic fix. */
export function explainProblem(problem: string): ExplainedProblem {
  const m = (re: RegExp) => re.test(problem);
  let what = 'Something in this item is not right.';
  let fix = 'Open the file named at the start of the message and compare it with the guide (docs/ARTIST_GUIDE.md).';
  const did = /did you mean "([^"]+)"/.exec(problem);
  if (m(/not valid JSON/)) { what = 'item.json has a typing slip, such as a missing comma or quote.'; fix = 'Open item.json in a text editor and look near the line the message names; paste it into a JSON checker if stuck.'; }
  else if (m(/was not found; (item skipped|ignored)/)) { what = 'item.json lists a PNG that is not in the folder.'; fix = 'Check the file name and capitals in the folder and in "sprites". Names must match exactly.'; }
  else if (m(/must match the folder name/)) { what = 'The id inside item.json differs from the folder name.'; fix = 'Rename the folder or change "id" so both are the same.'; }
  else if (m(/duplicate item id/)) { what = 'Two items share one id, so the second was skipped.'; fix = 'Give each item its own folder and id.'; }
  else if (m(/kebab-case/)) { what = 'The id uses characters that are not allowed.'; fix = 'Use lowercase letters, digits and single hyphens only, like "dusk-mantle".'; }
  else if (m(/uses bone/) && m(/cannot use/)) { what = 'A layer is attached to a bone that this slot cannot use.'; fix = 'Pick one of the bones listed in the message, or change the item slot.'; }
  else if (m(/uses bone/)) { what = 'A layer names a bone that does not exist.'; fix = did ? `Change the bone to "${did[1]}".` : 'Use a bone name from the guide.'; }
  else if (m(/pivot/)) { what = 'A pivot point is outside its image or is not a pair of numbers.'; fix = 'Set "pivot" to [x, y] inside the image size, counted in pixels from the top-left.'; }
  else if (m(/"size"/)) { what = 'A sprite size is missing or not whole numbers.'; fix = 'Set "size" to [width, height] in pixels, matching the PNG.'; }
  else if (m(/slot "/)) { what = 'The slot is not one the game knows.'; fix = did ? `Change the slot to "${did[1]}".` : 'Use weapon, head, body, arms, legs, feet or back.'; }
  else if (m(/rarity "/)) { what = 'The rarity is not one the game knows.'; fix = did ? `Change the rarity to "${did[1]}".` : 'Use common, uncommon, rare, epic or legendary.'; }
  else if (m(/stat "/)) { what = 'A stat is unknown or above its allowed limit.'; fix = 'Keep stats small; the guide lists the maximum for each.'; }
  else if (m(/not listed in "sprites"/)) { what = 'A layer points at a PNG that is not described in "sprites".'; fix = 'Add that file with its pivot and size to "sprites".'; }
  else if (m(/asset index could not be loaded/)) { what = 'The Studio could not read the list of assets.'; fix = 'Make sure the dev server is running (npm run dev), then press Rescan.'; }
  else if (m(/parts\.json/)) { what = 'A body-part override in parts.json is not usable.'; fix = 'Check the painter id, file name, pivot and size for that part.'; }
  else if (m(/layer \d+/)) { what = 'One of the item\'s layers has a mistake.'; fix = did ? `Apply the suggestion: "${did[1]}".` : 'Compare that layer with the example in the guide.'; }
  return { problem, what, fix };
}

export function checkerColors(): [string, string] { return ['#2e241d', '#3a2e25']; }

/** Loads a sprite's image with a cache-busting query so a repainted PNG shows after Rescan (the dev server caches /assets for an hour). */
export function cacheBustingLoader(registry: AssetRegistry, stamp: number): (id: string) => Promise<CanvasImageSource> {
  return (id) => {
    const info = registry.spriteMeta(id);
    if (!info) return Promise.reject(new Error(`Unknown sprite "${id}"`));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image ${info.url}`));
      img.src = `${info.url}?rescan=${stamp}`;
    });
  };
}
