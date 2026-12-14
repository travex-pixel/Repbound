// Player appearance: defaults, option counts and repair. Pure; shared by the save sanitiser,
// the UI pickers and (bundled) the server functions that accept a friend's hero card.
import {GROWTH_STYLES, HEMS, CUTS, KIT_IDS, type KitId} from '../types';
import type { BodyFrame, HeroAppearance, TrainingBottom, TrainingTop, TrainingWear } from '../types';

export const BODY_FRAMES: readonly BodyFrame[] = ['male', 'female'];
export const TRAINING_TOPS: readonly TrainingTop[] = ['singlet', 'tee', 'sports-top', 'none'];
export const TRAINING_BOTTOMS: readonly TrainingBottom[] = ['shorts', 'leggings', 'trousers'];

/**
 * How many options each index field offers. The renderer takes indices modulo these counts; the
 * pickers show exactly this many. Owned by the rig: change it together with the painters.
 */
export const APPEARANCE_COUNTS = {
  skinTone: 8,
  hairColor: 8,
  hairStyle: { male: 6, female: 6 } as Record<BodyFrame, number>,
  eyeColor: 6,
  faceShape: 4,
  eyeShape: 3,
  browStyle: 3,
  noseStyle: 3,
  mouthStyle: 3,
  facialHair: 4, // male frame only; 0 is none
  mark: 5, // 0 cheek plaster (the default look), 1 none, 2 freckles, 3 scar, 4 beauty mark
  wearColor: 6,
};

export type FullAppearance = Required<HeroAppearance>;

export function defaultWear(frame: BodyFrame): TrainingWear {
  return frame === 'female' ? { top: 'sports-top', bottom: 'leggings', color: 0 } : { top: 'singlet', bottom: 'shorts', color: 0 };
}

/** Every field present. Saves made before frames existed read as the male frame, as they were drawn. */
export function appearanceOf(a: HeroAppearance): FullAppearance {
  const frame: BodyFrame = a.frame === 'female' ? 'female' : 'male';
  return {
    skinTone: a.skinTone,
    hairColor: a.hairColor,
    hairStyle: a.hairStyle,
    build: a.build,
    eyeColor: a.eyeColor,
    frame,
    growthStyle: a.growthStyle ?? 'Athletic',
    height: a.height ?? 0.5,
    faceShape: a.faceShape ?? 0,
    eyeShape: a.eyeShape ?? 0,
    browStyle: a.browStyle ?? 0,
    noseStyle: a.noseStyle ?? 0,
    mouthStyle: a.mouthStyle ?? 0,
    facialHair: frame === 'male' ? a.facialHair ?? 0 : 0,
    mark: a.mark ?? 0,
    wear: a.wear ?? defaultWear(frame),
  };
}

const INDEX_KEYS = ['skinTone', 'hairColor', 'hairStyle', 'eyeColor', 'faceShape', 'eyeShape', 'browStyle', 'noseStyle', 'mouthStyle', 'facialHair', 'mark'] as const;
const REQUIRED = new Set<string>(['skinTone', 'hairColor', 'hairStyle', 'eyeColor']);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Repair an untrusted appearance. Optional fields stay absent when absent (older saves; read them
 * through appearanceOf); present but invalid values are reset and reported through `fix`.
 * Idempotent, and a valid appearance comes back equal. Never throws.
 */
export function sanitizeAppearance(raw: unknown, fix: (msg: string) => void = () => {}, path = 'hero.appearance'): HeroAppearance {
  const a = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const out: HeroAppearance = { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 };
  let frame: BodyFrame = 'male';
  if (a.frame === 'male' || a.frame === 'female') out.frame = frame = a.frame;
  else if (a.frame !== undefined) fix(`${path}.frame invalid: reset`);
  for (const k of INDEX_KEYS) {
    const v = a[k];
    if (isNum(v) && v >= 0 && v < 1e6) out[k] = Math.floor(v);
    else if (v !== undefined || REQUIRED.has(k)) {
      fix(`${path}.${k} invalid: reset`);
      if (!REQUIRED.has(k)) out[k] = 0;
    }
  }
  if (frame === 'female' && out.facialHair) out.facialHair = 0;
  if (isNum(a.build)) out.build = clamp01(a.build);
  else fix(`${path}.build invalid: reset`);
  if (isNum(a.height)) out.height = clamp01(a.height);
  else if (a.height !== undefined) {
    fix(`${path}.height invalid: reset`);
    out.height = 0.5;
  }
  if (GROWTH_STYLES.some(style => style === a.growthStyle))
    out.growthStyle = a.growthStyle as HeroAppearance['growthStyle'];
  else if (a.growthStyle !== undefined) fix('Unknown growth style');
  if (a.wear !== undefined) {
    const w = (typeof a.wear === 'object' && a.wear !== null ? a.wear : {}) as Record<string, unknown>;
    const d = defaultWear(frame);
    const top = TRAINING_TOPS.includes(w.top as TrainingTop) ? (w.top as TrainingTop) : d.top;
    const bottom = TRAINING_BOTTOMS.includes(w.bottom as TrainingBottom) ? (w.bottom as TrainingBottom) : d.bottom;
    const color = isNum(w.color) && w.color >= 0 && w.color < 1e6 ? Math.floor(w.color) : 0;
    if (top !== w.top || bottom !== w.bottom || color !== w.color) fix(`${path}.wear invalid: repaired`);
    out.wear = { top, bottom, color };
    for (const k of ['jersey','shorts','trainers'] as const){
      const id=w[k] as KitId;
      if(KIT_IDS.includes(id))out.wear[k]=id;
      else if(id!==undefined)fix('Unknown clothing design');
    }
    if (isNum(w.trouserColor) && Number.isInteger(w.trouserColor) && w.trouserColor >= 0 && w.trouserColor < 12)
      out.wear.trouserColor = w.trouserColor;
    else if (w.trouserColor !== undefined) fix('Invalid trouser colour');
    if (HEMS.includes(w.hem as typeof HEMS[number])) out.wear.hem = w.hem as TrainingWear['hem'];
    else if (w.hem !== undefined) fix('Unknown hem');
    if (CUTS.includes(w.cut as (typeof CUTS)[number])) out.wear.cut = w.cut as TrainingWear['cut'];
    else if (w.cut !== undefined) fix('Unknown garment cut');
    for (const key of [
      'shades',
      'headset',
      'watch',
      'sleeves',
      'belt',
      'socks',
      'stud',
      'jacket',
      'bag',
      'towel',
      'chain',
      'halfTights',
      'hoops',
      'tie',
      'warmers',
      'shield',
      'sling',
      'pendant',
      'gauntlet',
      'pearls',
      'glacier',
    ] as const) {
      if (typeof w[key] === 'boolean') out.wear[key] = w[key];
      else if (w[key] !== undefined) fix(`${path}.wear.${key} invalid: reset`);
    }
    for (const k of ['lakeKit', 'lakeBand'] as const) {
      const v = w[k];
      if (isNum(v) && Number.isInteger(v) && v >= 1 && v <= 12) out.wear[k] = v;
      else if (v !== undefined) fix('Invalid lake clothing');
    }
    if (
      w.headwear === 'cap' ||
      w.headwear === 'band' ||
      w.headwear === 'visor' ||
      w.headwear === 'reverse' ||
      w.headwear === 'scarf'
    )
      out.wear.headwear = w.headwear;
    else if (w.headwear !== undefined) fix(`${path}.wear.headwear invalid: reset`);
    if (
      w.shoeStyle === 0 ||
      w.shoeStyle === 1 ||
      w.shoeStyle === 2 ||
      w.shoeStyle === 3 ||
      w.shoeStyle === 4 ||
      w.shoeStyle === 5
    )
      out.wear.shoeStyle = w.shoeStyle;
    else if (w.shoeStyle !== undefined) fix(`${path}.wear.shoeStyle invalid: reset`);
    for (const key of ['shoes', 'band'] as const) {
      const v = w[key];
      if (v === undefined) continue;
      if (isNum(v) && Number.isInteger(v) && v >= 0 && v < (key === 'shoes' ? 12 : 3)) out.wear[key] = v;
      else fix(`${path}.wear.${key} invalid: reset`);
    }
  }
  return out;
}
