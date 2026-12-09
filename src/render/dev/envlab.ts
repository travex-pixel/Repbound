// Dev-only lab for the environment and boss painters.
// ?scene=hearth&tier=0..3 | arena&variant=ring|wilds | boss&frame=<name> | bench&target=hut|arena | (none = overview grid)
// &still=1 renders one frame at t=2 (stable screenshots).
import { createHearth, type SanctuaryTier, type TimeOfDay } from '../env/hearth';
import { createArena, type ArenaVariant } from '../env/arena';
import { AnvilheartRig, type BossClip } from '../boss/anvilheart';
import type { EnvScene } from '../env/scene';

const q = new URLSearchParams(location.search);
const scene = q.get('scene') ?? 'grid';
const still = q.get('still') === '1';
const S = 2;
const root = document.getElementById('root') as HTMLElement;

interface Panel { ctx: CanvasRenderingContext2D; w: number; h: number; draw: (t: number) => void }
const panels: Panel[] = [];

function mkCanvas(w: number, h: number, scale: number, host: HTMLElement): CanvasRenderingContext2D {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.style.width = w * scale + 'px'; cv.style.height = h * scale + 'px';
  host.appendChild(cv);
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  return ctx;
}
function envPanel(host: HTMLElement, w: number, h: number, scale: number, env: EnvScene, extra?: (ctx: CanvasRenderingContext2D, t: number) => void): void {
  const ctx = mkCanvas(w, h, scale, host);
  panels.push({ ctx, w, h, draw: (t) => { env.drawBack(ctx, t); extra?.(ctx, t); env.drawFront(ctx, t); } });
}
/** Scale marker: a 60 px tall placeholder hero, lab only. */
function hero(ctx: CanvasRenderingContext2D, x: number, y: number, lit: number): void {
  const f = (c: string) => c;
  ctx.fillStyle = '#16110e'; ctx.fillRect(x - 9, y - 61, 18, 62);
  ctx.fillStyle = f('#d8b48a'); ctx.fillRect(x - 6, y - 58, 12, 12);
  ctx.fillStyle = '#3a2418'; ctx.fillRect(x - 7, y - 60, 14, 5);
  ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 6, y - 45, 12, 3);
  ctx.fillStyle = '#b9a176'; ctx.fillRect(x - 7, y - 42, 14, 22);
  ctx.fillStyle = '#5a4230'; ctx.fillRect(x - 6, y - 20, 12, 18);
  ctx.fillStyle = `rgba(255,150,60,${0.45 * lit})`; ctx.fillRect(x + 4, y - 58, 3, 56);
}

const win = { w: Math.floor(innerWidth / S), h: Math.floor(innerHeight / S) };

if (scene === 'hearth') {
  const tier = Number(q.get('tier') ?? 1) as SanctuaryTier;
  const env = createHearth(win.w, win.h, tier, { palette: q.get('palette') ?? undefined, timeOfDay: (q.get('tod') as TimeOfDay | null) ?? undefined, trophies: ['anvilheart-core', 'anvilbreaker', 'keepbanner'] });
  const spot = env.spots.centre;
  envPanel(root, win.w, win.h, S, env, (ctx) => { if (q.get('hero') !== '0') hero(ctx, spot.x, env.floorY, env.lightAt(spot.x, spot.y)); });
}

if (scene === 'arena') {
  const env = createArena(win.w, win.h, { variant: (q.get('variant') as ArenaVariant | null) ?? 'ring' });
  envPanel(root, win.w, win.h, S, env, (ctx) => {
    if (q.get('hero') === '0') return;
    env.contactShadow(ctx, env.spots.left.x, 11);
    hero(ctx, env.spots.left.x, env.floorY, env.characterLight(env.spots.left.x).warm);
  });
}

/** Build a rig advanced to a named still frame. */
function bossFrame(name: string): AnvilheartRig {
  const r = new AnvilheartRig();
  const adv = (sec: number): void => { for (let i = 0; i < Math.round(sec / 0.016); i++) r.update(0.016); };
  const [kind, arg] = name.split(':');
  const cap = (m: string): string => m[0].toUpperCase() + m.slice(1);
  r.update(0.5);
  if (kind === 'idle') adv(0.6);
  else if (kind === 'windup') { r.play(('windup' + cap(arg)) as BossClip); adv(arg === 'forgequake' ? 1.25 : arg === 'hammerfall' ? 1.05 : 0.65); }
  else if (kind === 'strike') { r.play(('strike' + cap(arg)) as BossClip); adv(arg === 'sweep' ? 0.2 : arg === 'barrage' ? 0.36 : 0.15); }
  else if (kind === 'hit') { r.play('hit'); adv(0.03); }
  else if (kind === 'stagger') { r.play('stagger'); adv(0.5); }
  else if (kind === 'phase2') { r.play('phase2'); adv(0.55); }
  else if (kind === 'phase2idle') { r.setPhase(2); adv(1.6); }
  else if (kind === 'phase3') { r.setPhase(2); adv(1); r.play('phase3'); adv(0.7); }
  else if (kind === 'phase3idle') { r.setPhase(3); adv(2.2); }
  else if (kind === 'death') { r.setPhase(3); adv(1); r.play('death'); adv(arg === '0' ? 0.85 : arg === '1' ? 1.42 : arg === '2' ? 2.1 : 3.4); }
  return r;
}
const BOSS_FRAMES = ['idle', 'windup:hammerfall', 'strike:hammerfall', 'windup:sweep', 'windup:runebolt', 'windup:forgequake', 'windup:barrage', 'phase2idle', 'phase3idle', 'death:0', 'death:1', 'death:2', 'death:3'];

if (scene === 'boss') {
  const env = createArena(win.w, win.h, { variant: (q.get('variant') as ArenaVariant | null) ?? 'ring' });
  const rig = bossFrame(q.get('frame') ?? 'idle');
  const live = q.get('live') === '1';
  envPanel(root, win.w, win.h, S, env, (ctx, t) => {
    if (live) rig.update(0.016 + 0 * t);
    env.contactShadow(ctx, env.spots.left.x, 11);
    hero(ctx, env.spots.left.x, env.floorY, env.characterLight(env.spots.left.x).warm);
    rig.draw(ctx, env.spots.right.x, env.floorY, -1);
  });
}
if (scene === 'bosssheet') {
  const grid = document.createElement('div'); grid.id = 'grid'; root.appendChild(grid);
  for (const name of BOSS_FRAMES) {
    const fig = document.createElement('figure'); const cap = document.createElement('figcaption'); cap.textContent = name; fig.appendChild(cap); grid.appendChild(fig);
    const cw = 150, ch = 150; const ctx = mkCanvas(cw, ch, 1.25, fig); const rig = bossFrame(name);
    panels.push({ ctx, w: cw, h: ch, draw: () => { ctx.fillStyle = '#2a2838'; ctx.fillRect(0, 0, cw, ch); ctx.fillStyle = '#3c3a4c'; ctx.fillRect(0, 128, cw, 22); rig.draw(ctx, 75, 128, -1); } });
  }
}
if (scene === 'bench') {
  const target = q.get('target') ?? 'hut';
  const env = target === 'arena' ? createArena(195, 422) : createHearth(195, 422, 1, { trophies: ['anvilheart-core'] });
  const cv = document.createElement('canvas'); cv.width = 195; cv.height = 422; root.appendChild(cv);
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
  const times: number[] = [];
  for (let i = 0; i < 320; i++) { const a = performance.now(); env.drawBack(ctx, i / 60); env.drawFront(ctx, i / 60); ctx.getImageData(0, 0, 1, 1); times.push(performance.now() - a); }
  const sorted = times.slice(20).sort((a, b) => a - b);
  (window as unknown as { __bench: unknown }).__bench = { p50: sorted[Math.floor(sorted.length * 0.5)], p95: sorted[Math.floor(sorted.length * 0.95)], n: sorted.length };
}

let t0 = performance.now();
function frame(ms: number): void {
  const t = still ? 2 : (ms - t0) / 1000;
  for (const p of panels) p.draw(t);
  (window as unknown as { __labReady?: boolean }).__labReady = true;
  if (!still) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
t0 = performance.now();
