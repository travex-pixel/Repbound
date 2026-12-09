// Rig lab: a dev page that lays out every stage, family and clip so the art can be judged at phone size.
import type { FamilyId, HeroLook, Morphology, PartLayer, Stage } from '../../core/types';
import { drawText, textWidth } from '../engine/pixelfont';
import { internalSize } from '../engine/Stage';
import { HeroRig } from '../rig/HeroRig';
import type { ClipId } from '../rig/clips';
import { INK } from '../rig/palettes';

const FAMS: FamilyId[] = ['iron', 'gale', 'flow'];
const WEAPON: Record<FamilyId, { kind: HeroLook['weaponKind']; id: string }> = {
  iron: { kind: 'hammer', id: 'forge-hammer' },
  gale: { kind: 'twinblades', id: 'storm-twinblades' },
  flow: { kind: 'staff', id: 'lotus-staff' },
};
const NATURAL: Record<FamilyId, Morphology> = {
  iron: { armMass: 0.85, chestMass: 0.85, legMass: 0.6, shoulderWidth: 0.85, leanness: 0.15, posture: 0.4 },
  gale: { armMass: 0.3, chestMass: 0.3, legMass: 0.85, shoulderWidth: 0.3, leanness: 0.9, posture: 0.5 },
  flow: { armMass: 0.5, chestMass: 0.5, legMass: 0.5, shoulderWidth: 0.5, leanness: 0.5, posture: 1 },
};
const STAGE_K = [0.1, 0.4, 0.7, 1];
const AURA = [0.05, 0.3, 0.6, 1];

interface LookOpts {
  family: FamilyId;
  stage: Stage;
  morph?: Morphology;
  palette?: string;
  archetype?: string;
  aura?: number;
  weapon?: boolean;
  hairStyle?: number;
  skin?: number;
}

export function makeLook(o: LookOpts): HeroLook {
  const nat = NATURAL[o.family];
  const k = STAGE_K[o.stage];
  const morph: Morphology = o.morph ?? {
    armMass: nat.armMass * k, chestMass: nat.chestMass * k, legMass: nat.legMass * k,
    shoulderWidth: nat.shoulderWidth * k, leanness: nat.leanness * k, posture: 0.25 + (nat.posture - 0.25) * k,
  };
  const w = WEAPON[o.family];
  const armed = o.weapon ?? o.stage >= 1;
  const layers: PartLayer[] = [];
  if (armed) {
    layers.push({ bone: 'weapon', sprite: `proc:weapon.${w.id}`, z: 1 });
    if (w.kind === 'twinblades') layers.push({ bone: 'handB', sprite: `proc:weapon.${w.id}`, z: 1 });
  }
  return {
    appearance: { skinTone: o.skin ?? 2, hairColor: 0, hairStyle: o.hairStyle ?? 0, build: 0.5, eyeColor: 0 },
    morphology: morph, stage: o.stage, archetypeId: o.archetype ?? o.family, primaryFamily: o.family,
    palette: o.palette ?? o.family, layers, weaponKind: armed ? w.kind : 'fists', aura: o.aura ?? AURA[o.stage],
  };
}

interface Cell { rig: HeroRig; x: number; y: number; label?: string; facing?: 1 | -1 }

function frozen(look: HeroLook, clip: ClipId, at: number, seed: number): HeroRig {
  const r = new HeroRig(look, undefined, seed);
  r.play(clip, { startAt: at, speed: 0 });
  for (let i = 0; i < 90; i++) r.update(1 / 60);
  return r;
}

function build(w: number): { cells: Cell[]; labels: { text: string; x: number; y: number }[]; h: number } {
  const cells: Cell[] = [];
  const labels: { text: string; x: number; y: number }[] = [];
  let y = 8;
  const cw = Math.floor(w / 4);
  labels.push({ text: 'FAMILY X STAGE', x: 4, y });
  y += 10;
  let seed = 1;
  for (const f of FAMS) {
    for (let s = 0 as Stage; s < 4; s = (s + 1) as Stage) {
      const rig = new HeroRig(makeLook({ family: f, stage: s }), undefined, seed++);
      cells.push({ rig, x: cw * s + cw / 2 - 2, y: y + 82 });
    }
    labels.push({ text: f.toUpperCase(), x: 4, y: y + 4 });
    y += 92;
  }
  labels.push({ text: 'MORPHOLOGY 0 / 1 / UPPER / LEGS', x: 4, y });
  y += 10;
  const m = (v: Partial<Morphology>, base: number): Morphology => ({ armMass: base, chestMass: base, legMass: base, shoulderWidth: base, leanness: 0.5, posture: 0.5, ...v });
  const morphs: Morphology[] = [
    { armMass: 0, chestMass: 0, legMass: 0, shoulderWidth: 0, leanness: 0, posture: 0 },
    { armMass: 1, chestMass: 1, legMass: 1, shoulderWidth: 1, leanness: 0, posture: 1 },
    m({ legMass: 0 }, 1),
    m({ armMass: 0, chestMass: 0, shoulderWidth: 0 }, 1),
  ];
  morphs.forEach((mo, i) => cells.push({ rig: new HeroRig(makeLook({ family: 'iron', stage: 2, morph: mo, aura: 0, weapon: false }), undefined, seed++), x: cw * i + cw / 2 - 2, y: y + 82 }));
  y += 92;
  labels.push({ text: 'EXTREMES 0 VS 1 LEAN 0: CLOTH THEN ROBE', x: 4, y });
  y += 10;
  const ext = (v: number): Morphology => ({ armMass: v, chestMass: v, legMass: v, shoulderWidth: v, leanness: 0, posture: v });
  ([[1, 0], [1, 1], [2, 0], [2, 1]] as [Stage, number][]).forEach(([st, v], i) => cells.push({ rig: new HeroRig(makeLook({ family: 'flow', stage: st, morph: ext(v), aura: 0, weapon: false }), undefined, seed++), x: cw * i + cw / 2 - 2, y: y + 82 }));
  y += 92;
  labels.push({ text: 'SAME OUTFIT NO AURA: IRON GALE FLOW', x: 4, y });
  y += 10;
  const cw3 = Math.floor(w / 3);
  const neutral = (f: FamilyId): HeroLook => makeLook({ family: f, stage: 2, palette: 'balanced', archetype: f, aura: 0, weapon: false, morph: { armMass: 0.5, chestMass: 0.5, legMass: 0.5, shoulderWidth: 0.5, leanness: 0.5, posture: 0.5 } });
  FAMS.forEach((f, i) => cells.push({ rig: new HeroRig(neutral(f), undefined, seed++), x: cw3 * i + cw3 / 2, y: y + 80 }));
  y += 90;
  FAMS.forEach((f, i) => cells.push({ rig: frozen(neutral(f), 'run', 0.12, seed++), x: cw3 * i + cw3 / 2, y: y + 80 }));
  y += 90;
  FAMS.forEach((f, i) => cells.push({ rig: frozen(neutral(f), 'strikeHeavy', 0.14, seed++), x: cw3 * i + cw3 / 2 - 6, y: y + 80 }));
  y += 90;
  labels.push({ text: 'CLIPS', x: 4, y });
  y += 10;
  const clips: [ClipId, number][] = [['idle', 0.5], ['windupHeavy', 0.4], ['strikeHeavy', 0.14], ['dodge', 0.12], ['hit', 0.06], ['victory', 0.55], ['sit', 0.8], ['sleep', 1.4], ['transform', 1.3]];
  const per = Math.floor(w / 65);
  clips.forEach(([c, at], i) => {
    const col = i % per, row = Math.floor(i / per);
    const cw2 = w / per;
    cells.push({ rig: frozen(makeLook({ family: 'gale', stage: 3 }), c, at, seed++), x: cw2 * col + cw2 / 2 - 2, y: y + 82 + row * 92 });
    labels.push({ text: c.toUpperCase(), x: cw2 * col + 3, y: y + 92 * row + 2 });
  });
  y += Math.ceil(clips.length / per) * 92 + 8;
  return { cells, labels, h: y };
}

/** ?faces=iron: the six expressions at 1:1 as on a 390 px phone (195 px internal canvas, S=2). &zoom=N for a close look. */
function faces(famQ: string): void {
  const exprs = ['neutral', 'determined', 'happy', 'strain', 'hurt', 'sleep'] as const;
  const q = new URLSearchParams(location.search);
  const sc = Number(q.get('zoom') ?? 2);
  const stage = Number(q.get('stage') ?? 1) as Stage;
  const host = document.getElementById('host') as HTMLElement;
  const fams = famQ === 'all' ? FAMS : [famQ as FamilyId];
  const panels = fams.map((fam) => {
    const canvas = document.createElement('canvas');
    canvas.width = 195; canvas.height = 150;
    canvas.style.width = `${195 * sc}px`; canvas.style.height = `${150 * sc}px`; canvas.style.display = 'block';
    host.appendChild(canvas);
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.imageSmoothingEnabled = false;
    const rigs = exprs.map((x, i) => { const r = new HeroRig(makeLook({ family: fam, stage }), undefined, 5 + i); r.setExpression(x); r.reducedMotion = true; return r; });
    return { ctx, rigs };
  });
  const frame = (): void => {
    for (const { ctx, rigs } of panels) {
      ctx.fillStyle = '#243455'; ctx.fillRect(0, 0, 195, 150);
      rigs.forEach((r, i) => { r.update(1 / 60); r.draw(ctx, 32 + (i % 3) * 65, 70 + Math.floor(i / 3) * 75, 1); });
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Alpha silhouette of a rig, flat colour, drawn with feet at (x, y). */
const silTmp = typeof document !== 'undefined' ? document.createElement('canvas') : null;
function drawSil(ctx: CanvasRenderingContext2D, rig: HeroRig, x: number, y: number, col: string): void {
  if (!silTmp) return;
  const r = rig.renderToCanvas();
  silTmp.width = (r.canvas as HTMLCanvasElement).width; silTmp.height = (r.canvas as HTMLCanvasElement).height;
  const c = silTmp.getContext('2d') as CanvasRenderingContext2D;
  c.drawImage(r.canvas as CanvasImageSource, 0, 0);
  c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, silTmp.width, silTmp.height);
  c.globalCompositeOperation = 'source-over';
  ctx.drawImage(silTmp, Math.round(x) - r.originX, Math.round(y) - r.originY);
}

/** ?silhouettes=1: Iron / Gale / Flow in the same outfit, no aura, idle and run, as flat silhouettes; then Flow stages 0-3. */
function silhouettes(): void {
  const host = document.getElementById('host') as HTMLElement;
  const w = 195, h = 270;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.style.width = `${w * 2}px`; canvas.style.height = `${h * 2}px`;
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  const neutral = (f: FamilyId, st: Stage = 2): HeroLook => makeLook({ family: f, stage: st, palette: 'balanced', archetype: f, aura: 0, weapon: false, morph: { armMass: 0.5, chestMass: 0.5, legMass: 0.5, shoulderWidth: 0.5, leanness: 0.5, posture: 0.5 } });
  const rigs: { rig: HeroRig; x: number; y: number; col: string }[] = [];
  const cols = ['#f0a060', '#60d0c8', '#d8c8f0'];
  let seed = 1;
  FAMS.forEach((f, i) => {
    rigs.push({ rig: frozen(neutral(f), 'idle', 0.5, seed++), x: 32 + i * 65, y: 70, col: cols[i] });
    rigs.push({ rig: frozen(neutral(f), 'run', 0.12, seed++), x: 32 + i * 65, y: 145, col: cols[i] });
  });
  for (let st = 0 as Stage; st < 4; st = (st + 1) as Stage) rigs.push({ rig: frozen(makeLook({ family: 'flow', stage: st, aura: 0, weapon: false }), 'idle', 0.5, seed++), x: 24 + st * 48, y: 225, col: '#d8c8f0' });
  ctx.fillStyle = '#243455'; ctx.fillRect(0, 0, w, h);
  for (const r of rigs) drawSil(ctx, r.rig, r.x, r.y, r.col);
}

/** ?portrait=iron,2[,expr]: the 2x inspection render beside the 1x game render, both shown at the same on-screen size. */
function portrait(spec: string): void {
  const [fam, st, expr = 'determined'] = spec.split(',');
  const host = document.getElementById('host') as HTMLElement;
  const canvas = document.createElement('canvas');
  canvas.width = 390; canvas.height = 260;
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  const rig = new HeroRig(makeLook({ family: fam as FamilyId, stage: Number(st) as Stage }), undefined, 3);
  rig.setExpression(expr as never);
  rig.reducedMotion = true;
  for (let i = 0; i < 60; i++) rig.update(1 / 60);
  ctx.fillStyle = '#243455'; ctx.fillRect(0, 0, 390, 260);
  const lo = rig.renderToCanvas();
  ctx.drawImage(lo.canvas as CanvasImageSource, 0, 0, 128, 112, 0, 40, 192, 168);
  ctx.fillStyle = '#10142a'; ctx.fillRect(193, 0, 3, 260);
  const hi = rig.renderPortrait();
  ctx.drawImage(hi.canvas as CanvasImageSource, 0, 0, 256, 224, 198, 40, 192, 168);
  drawText(ctx, '1X GAME', 6, 6, '#f0c866', 3);
  drawText(ctx, '2X INSPECT', 202, 6, '#f0c866', 3);
}

function solo(spec: string): void {
  const [fam, st, clip = 'idle', expr, sc = '6'] = spec.split(',');
  const look = makeLook({ family: fam as FamilyId, stage: Number(st) as Stage });
  const rig = new HeroRig(look, undefined, 3);
  rig.play(clip as ClipId);
  if (expr) rig.setExpression(expr as never);
  const host = document.getElementById('host') as HTMLElement;
  const canvas = document.createElement('canvas');
  canvas.width = 90; canvas.height = 100;
  canvas.style.width = `${90 * Number(sc)}px`; canvas.style.height = `${100 * Number(sc)}px`;
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  let last = performance.now();
  const frame = (now: number): void => {
    rig.update(Math.min(0.05, (now - last) / 1000)); last = now;
    ctx.fillStyle = '#243455'; ctx.fillRect(0, 0, 90, 100);
    rig.draw(ctx, 42, 92, 1);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** ?perf=1: time update+draw of 6 heroes (with the post pass) over 300 frames; result on window.__PERF__. */
function perf(): void {
  const canvas = document.createElement('canvas');
  canvas.width = 195; canvas.height = 150;
  document.getElementById('host')?.appendChild(canvas);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const rigs = ([['iron', 3], ['gale', 3], ['flow', 3], ['iron', 2], ['gale', 1], ['flow', 0]] as [FamilyId, Stage][]).map(([f, s], i) => new HeroRig(makeLook({ family: f, stage: s }), undefined, i + 1));
  rigs.forEach((r, i) => r.play((['run', 'strikeHeavy', 'idle', 'walk', 'practise', 'cheer'] as ClipId[])[i], { loop: true }));
  const times: number[] = [];
  for (let f = 0; f < 330; f++) {
    const t0 = performance.now();
    ctx.fillStyle = '#243455'; ctx.fillRect(0, 0, 195, 150);
    rigs.forEach((r, i) => { r.update(1 / 60); r.draw(ctx, 20 + (i % 3) * 65, 60 + Math.floor(i / 3) * 70, 1); });
    if (f >= 30) times.push(performance.now() - t0);
  }
  const sorted = [...times].sort((a, b) => a - b);
  (window as unknown as { __PERF__: unknown }).__PERF__ = { frames: times.length, p50: sorted[Math.floor(sorted.length * 0.5)], p95: sorted[Math.floor(sorted.length * 0.95) - 1], max: sorted[sorted.length - 1] };
}

function main(): void {
  if (new URLSearchParams(location.search).get('perf')) return perf();
  const q = new URLSearchParams(location.search).get('solo');
  const fq = new URLSearchParams(location.search).get('faces');
  if (fq) return faces(fq);
  if (new URLSearchParams(location.search).get('silhouettes')) return silhouettes();
  const pq = new URLSearchParams(location.search).get('portrait');
  if (pq) return portrait(pq);
  if (q) return solo(q);
  const host = document.getElementById('host') as HTMLElement;
  const { w, s } = internalSize(window.innerWidth, 800);
  const { cells, labels, h } = build(w);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w * s}px`;
  canvas.style.height = `${h * s}px`;
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  const times: number[] = [];
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.fillStyle = '#243455';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2d4066';
    for (let y = 0; y < h; y += 2) if (y % 4 === 0) ctx.fillRect(0, y, w, 1);
    for (const l of labels) drawText(ctx, l.text, l.x, l.y, '#f0c866', 3);
    for (const c of cells) {
      c.rig.update(dt);
      c.rig.draw(ctx, c.x, c.y, c.facing ?? 1);
    }
    times.push(performance.now() - now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  (window as unknown as { __RIGLAB__: unknown }).__RIGLAB__ = { w, h, s, cells: cells.length, textWidth: textWidth('X'), ink: INK, times };
}

/** Entry point; the lab route calls this after its host element exists. */
export function startRiglab(): void { main(); }
