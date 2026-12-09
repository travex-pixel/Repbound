import { rand01 } from '../../engine/math';
import type { Pal } from '../palettes';

/**
 * Family aura, stateless (positions are functions of time) so it costs nothing to keep and replays exactly.
 * Iron: rising embers. Gale: wind ribbons circling. Flow: lotus motes and a ground ring.
 * `strength` is HeroLook.aura (0..1). Drawn at internal resolution with the additive composite.
 * (x, y) is the hero's ground point; `front` selects the third of the particles drawn in front of the hero.
 */
export function paintAura(ctx: CanvasRenderingContext2D, pal: Pal, strength: number, t: number, x: number, y: number, front: boolean, seed = 0): void {
  if (strength <= 0.02) return;
  const n = Math.round(4 + strength * 16);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fams = pal.secondaryFamily ? [pal.family, pal.secondaryFamily] : [pal.family];
  for (let i = 0; i < n; i++) {
    if ((i % 3 === 0) !== front) continue;
    const fam = fams.length > 1 && i % 4 === 1 ? fams[1] : fams[0];
    const col = fam === pal.family ? pal.aura[0] : pal.aura[1];
    const r1 = rand01(i * 7 + seed), r2 = rand01(i * 13 + 3 + seed), r3 = rand01(i * 29 + 5 + seed);
    if (fam === 'iron') {
      const u = (t * (0.3 + r3 * 0.25) + r1) % 1;
      const px = x + (r2 - 0.5) * 30 + Math.sin(t * 2 + i) * 2.5;
      const py = y - 4 - u * 62;
      ctx.globalAlpha = (1 - u) * 0.9;
      ctx.fillStyle = u < 0.5 ? '#ffd98a' : col;
      ctx.fillRect(Math.round(px), Math.round(py), r3 > 0.6 ? 2 : 1, r3 > 0.6 ? 2 : 1);
    } else if (fam === 'gale') {
      const a = t * (1.6 + r3) + r1 * 6.283;
      const rr = 16 + r2 * 8;
      const px = x + Math.cos(a) * rr;
      const py = y - 10 - r2 * 40 + Math.sin(a) * 4;
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(a * 0.7 + i);
      ctx.fillStyle = col;
      const len = 4 + Math.round(r3 * 5);
      const dir = Math.sin(a) > 0 ? -1 : 1;
      ctx.fillRect(Math.round(px), Math.round(py), len * dir, 1);
      ctx.fillRect(Math.round(px) + dir * len, Math.round(py) + 1, 2 * dir, 1);
    } else if (fam === 'flow') {
      const u = (t * (0.16 + r3 * 0.14) + r1) % 1;
      const px = x + (r2 - 0.5) * 36 + Math.sin(t * 1.3 + i * 2) * 4;
      const py = y - 3 - u * 66;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.95;
      ctx.fillStyle = i % 2 ? col : '#fff6e0';
      const px0 = Math.round(px), py0 = Math.round(py);
      ctx.fillRect(px0, py0, 1, 1);
      ctx.fillRect(px0 - 1, py0, 3, 1);
      ctx.fillRect(px0, py0 - 1, 1, 3);
    } else {
      const u = (t * 0.25 + r1) % 1;
      ctx.globalAlpha = (1 - u) * 0.8;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x + (r2 - 0.5) * 30), Math.round(y - 4 - u * 56), 1, 1);
    }
  }
  if (!front && pal.family === 'flow' && strength > 0.45) {
    ctx.globalAlpha = 0.25 * strength;
    ctx.strokeStyle = pal.aura[0];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 16 + Math.sin(t * 2) * 1.5, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
