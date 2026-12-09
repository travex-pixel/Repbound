import type { BoneId, HeroAppearance, Morphology, Stage, ItemDef } from '../../../core/types';
import type { Dims } from '../skeleton';
import type { Hair, Pal, Skin } from '../palettes';

export type Expression = 'neutral' | 'determined' | 'happy' | 'strain' | 'hurt' | 'sleep';

/** Everything a part painter needs. The context's transform is already the bone's matrix (bone space). */
export interface PaintEnv {
  ctx: CanvasRenderingContext2D;
  t: number;
  /** 0..1 wind from fast motion: lengthens and straightens ribbons, lifts hair */
  gust: number;
  stage: Stage;
  appearance: HeroAppearance;
  morph: Morphology;
  dims: Dims;
  pal: Pal;
  skin: Skin;
  hair: Hair;
  eye: string;
  weaponKind: NonNullable<ItemDef['weaponKind']>;
  blink: boolean;
  expr: Expression;
  /** per-hero phase so ribbons of different heroes do not move in lockstep */
  phase: number;
  /** 1 = painted at source density; 2 = inspection render at 2x (the same painters, extra half-pixel detail). */
  detail: number;
  /** follow-through springs: fx >0 trailing backward, fy >0 flutter up (both about -1..1.5), lag behind body motion */
  fx: number;
  fy: number;
}

export interface PartArgs {
  bone: BoneId;
  tint?: string;
}

export type Painter = (env: PaintEnv, args: PartArgs) => void;
