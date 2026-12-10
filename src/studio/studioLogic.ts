// Pure helpers for the Artist Studio: presets, look building, plain-words problem explanations.
// No DOM here so it can be unit-tested headless.
import type { BodyFrame, EquipSlot, FamilyId, HeroAppearance, HeroDress, HeroLook, ItemDef, Morphology, MuscleGroup, MuscleRecord, Physique, Stage } from '../core/types';
import { EQUIP_SLOTS, MUSCLE_GROUPS } from '../core/types';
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

// ------------------------------------------------------------------------------------------------ physique

export const FRAMES: readonly BodyFrame[] = ['male', 'female'];
export const DRESSES: readonly HeroDress[] = ['gear', 'training', 'minimal'];
export const GROUP_LABELS: Record<MuscleGroup, string> = {
  arms: 'Arms', forearms: 'Forearms', shoulders: 'Shoulders', chest: 'Chest', back: 'Back', core: 'Core', glutes: 'Glutes', thighs: 'Thighs', calves: 'Calves',
};
/** The sliders, grouped by body region. */
export const REGIONS: { id: string; label: string; groups: readonly MuscleGroup[] }[] = [
  { id: 'upper', label: 'Upper body', groups: ['arms', 'forearms', 'shoulders'] },
  { id: 'torso', label: 'Torso', groups: ['chest', 'back', 'core'] },
  { id: 'lower', label: 'Lower body', groups: ['glutes', 'thighs', 'calves'] },
];

const rec = (a: number[]): MuscleRecord => Object.fromEntries(MUSCLE_GROUPS.map((g, i) => [g, a[i]])) as MuscleRecord;
// Order of every row: arms, forearms, shoulders, chest, back, core, glutes, thighs, calves.
/** Hand-tuned physiques: what a hero who trained one way looks like. Size is volume; definition is how crisp the lines read. */
export const PHYSIQUE_PRESETS: { id: string; label: string; p: Physique }[] = [
  { id: 'novice', label: 'Novice', p: { size: rec([0.1, 0.12, 0.1, 0.1, 0.08, 0.14, 0.12, 0.12, 0.12]), definition: rec([0.05, 0.05, 0.05, 0.05, 0.05, 0.08, 0.05, 0.05, 0.05]) } },
  { id: 'arm', label: 'Arm', p: { size: rec([1, 0.9, 0.55, 0.3, 0.3, 0.2, 0.15, 0.15, 0.15]), definition: rec([0.95, 0.85, 0.6, 0.3, 0.3, 0.2, 0.15, 0.15, 0.15]) } },
  { id: 'chest', label: 'Chest', p: { size: rec([0.4, 0.3, 0.7, 1, 0.45, 0.3, 0.15, 0.15, 0.15]), definition: rec([0.4, 0.3, 0.65, 0.95, 0.4, 0.4, 0.15, 0.15, 0.15]) } },
  { id: 'leg', label: 'Leg', p: { size: rec([0.12, 0.12, 0.12, 0.15, 0.2, 0.35, 0.9, 1, 0.9]), definition: rec([0.1, 0.1, 0.1, 0.12, 0.15, 0.35, 0.7, 0.9, 0.85]) } },
  { id: 'endurance', label: 'Endurance', p: { size: rec([0.18, 0.25, 0.22, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45]), definition: rec([0.45, 0.6, 0.5, 0.4, 0.55, 0.85, 0.55, 0.8, 0.9]) } },
  { id: 'balanced', label: 'Balanced', p: { size: rec([0.62, 0.58, 0.64, 0.64, 0.62, 0.6, 0.6, 0.62, 0.6]), definition: rec([0.55, 0.5, 0.55, 0.55, 0.55, 0.6, 0.5, 0.55, 0.55]) } },
];

export const physiquePreset = (id: string): Physique => (PHYSIQUE_PRESETS.find((p) => p.id === id) ?? PHYSIQUE_PRESETS[0]).p;
export const clonePhysique = (p: Physique): Physique => ({ size: { ...p.size }, definition: { ...p.definition } });
export function withGroup(p: Physique, kind: 'size' | 'definition', g: MuscleGroup, v: number): Physique {
  const out = clonePhysique(p);
  out[kind][g] = Math.min(1, Math.max(0, v));
  return out;
}
const mean = (r: MuscleRecord): number => MUSCLE_GROUPS.reduce((a, g) => a + r[g], 0) / MUSCLE_GROUPS.length;
/** The aggregate morphology that goes with a physique (the rig reads the physique; the rest of the game reads these). */
export function morphologyFromPhysique(p: Physique, posture = 0.4): Morphology {
  return { armMass: p.size.arms, chestMass: p.size.chest, legMass: p.size.thighs, shoulderWidth: p.size.shoulders, leanness: mean(p.definition), posture, muscles: p };
}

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
  /** aggregate morphology preset id (used when no per-group physique is set) */
  morph: string;
  skinTone: number;
  equipment: Equipment;
  /** body frame (default male), dress mode (default gear) and per-group physique (default: the morph preset) */
  frame?: BodyFrame;
  dress?: HeroDress;
  physique?: Physique;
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
  const appearance: HeroAppearance = { skinTone: s.skinTone, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0, frame: s.frame ?? 'male' };
  const morphology = s.physique ? morphologyFromPhysique(s.physique) : (MORPH_PRESETS.find((p) => p.id === s.morph) ?? MORPH_PRESETS[0]).m;
  const dress = s.dress ?? 'gear';
  const gear = dress === 'gear';
  return {
    appearance, morphology, stage: s.stage,
    archetypeId: s.palette, primaryFamily: paletteInfo(s.palette).primary, palette: s.palette,
    layers: gear ? equipped.flatMap((i) => i.layers) : [],
    weaponKind: gear ? weapon?.weaponKind ?? 'fists' : 'fists',
    aura: gear ? s.stage / 3 * 0.7 : 0,
    dress,
  };
}

/** Same look with one slot swapped (side-by-side comparison). */
export function withSlot(s: StudioSettings, slot: EquipSlot, itemId: string | undefined): StudioSettings {
  const equipment = { ...s.equipment };
  if (itemId) equipment[slot] = itemId; else delete equipment[slot];
  return { ...s, equipment };
}

export { pngSpriteIds, spriteSourceFromRegistry, type PreloadedSprites } from '../assets/sprites';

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
  else if (m(/^Image failed to load:/)) { what = 'A preview PNG could not be opened.'; fix = 'Check that the PNG at the path below opens and its name matches the manifest, then press Rescan.'; }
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
