import type { Target, HeroAppearance, Morphology } from '../../core/types';
import { proportions } from './portrait';
import { paintTools } from './landscape';

// Paint mirrored patches on the sprite's alpha, following its shoulder and hip
// anchors. The map describes the resting and double-flex poses only.
export function spotlight(
  ctx: CanvasRenderingContext2D,
  look: HeroAppearance,
  morph: Morphology,
  targets: Target[],
  rear: boolean,
  flex: boolean
) {
  const { shoulder, waist, hip, arm, forearm, thigh, calf } = proportions(look, morph);
  const S = shoulder,
    H = hip,
    W = waist,
    A = S + arm,
    F = Math.ceil(thigh / 2) + 5,
    T = Math.max(H, thigh + 2);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.translate(40, 0);
  const { poly } = paintTools(ctx, 2);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    for (const region of targets) {
      if (
        rear
          ? ['chest', 'biceps', 'quads'].includes(region)
          : ['back', 'lats', 'upperBack', 'traps', 'glutes', 'hamstrings', 'triceps'].includes(region)
      )
        continue;
      const patch = (...pts: number[]) => poly('#66ffe0a8', ...pts);
      switch (region) {
        case 'chest':
          patch(0, 36, 6, 32, S, 34, S + 1, 40, S - 2, 43, 2, 45, 0, 43);
          break;
        case 'shoulders':
          patch(S - 3, 30, S + 3, 30, A, 34, A, 38, S, 39);
          break;
        case 'core':
          patch(0, 45, W - 1, 44, W, 54, 0, 55);
          break;
        case 'upperBack':
          patch(0, 31, S, 32, S - 1, 37, 4, 42, 0, 40);
          break;
        case 'lats':
          patch(4, 41, S + 2, 35, S + 3, 41, W, 49, W - 5, 48);
          break;
        case 'traps':
          patch(0, 27, 6, 25, S + 1, 32, 0, 35);
          break;
        case 'back':
          patch(0, 29, S + 1, 31, S + 3, 41, W, 49, 0, 48);
          break;
        case 'arms':
        case 'triceps':
        case 'biceps':
          if (flex) patch(S, 29, S + 7, 23, S + 13, 28, S + 14, 39, S, 42);
          else patch(S, 38, A + 4, 37, A + 5, 43, A - 1, 48, S, 47);
          break;
        case 'forearms': {
          const x = flex ? Math.min(33, S + 13) - 5 : S + arm / 2 + 1;
          const y = flex ? 18 : 47;
          const w = forearm / 2 + 1;
          patch(x - w, y, x + w, y, x + w + 1, y + 6, x + (flex ? 7 : 3), y + 12, x - (flex ? 0 : 3), y + 12, x - w - 1, y + 5);
          break;
        }
        case 'glutes':
          patch(0, 57, H, 56, T, 66, 4, 68, 0, 65);
          break;
        case 'quads':
        case 'thighs':
        case 'hamstrings':
          patch(2, 68, T + 5, 65, T + 4, 74, F + 3, 81, F - 5, 81);
          break;
        case 'calves':
          patch(
            F - calf / 2 - 3,
            81,
            F + calf / 2,
            81,
            F + calf / 2 + 1,
            88,
            F + 3,
            94,
            F - 3,
            94,
            F - calf / 2 - 3,
            87
          );
          break;
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
