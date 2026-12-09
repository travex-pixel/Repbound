'use client';
// One animated hero on a Canvas2D at true pixel scale: the canvas is drawn at game resolution and
// CSS-scaled by an integer zoom with pixelated sampling, so one sprite pixel is exactly zoom x zoom screen pixels.
import { useEffect, useRef, useState } from 'react';
import { HeroRig } from '../render/rig/HeroRig';
import type { ClipId } from '../render/rig/clips';
import type { HeroLook } from '../core/types';
import type { SpriteSource } from '../render/rig/HeroRig';
import type { Background, ExpressionChoice, Zoom } from './studioLogic';
import { checkerColors } from './studioLogic';

export const VIEW_H = 96;
const FEET_Y = 84;

export function drawBackground(ctx: CanvasRenderingContext2D, bg: Background, w: number, h: number): void {
  if (bg === 'plain') {
    ctx.fillStyle = '#221a15';
    ctx.fillRect(0, 0, w, h);
  } else if (bg === 'checker') {
    const [a, b] = checkerColors();
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? a : b;
      ctx.fillRect(x, y, 8, 8);
    }
  } else if (bg === 'hearth') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2a1710'); g.addColorStop(1, '#5a2c18');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3a2013'; ctx.fillRect(0, FEET_Y + 1, w, h - FEET_Y - 1);
    ctx.fillStyle = '#e2703a'; ctx.globalAlpha = 0.18; ctx.fillRect(0, FEET_Y, w, 1); ctx.globalAlpha = 1;
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1b2029'); g.addColorStop(1, '#3a4252');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4a5160'; ctx.fillRect(0, FEET_Y + 1, w, h - FEET_Y - 1);
    ctx.fillStyle = '#c9d3d8'; ctx.globalAlpha = 0.18; ctx.fillRect(0, FEET_Y, w, 1); ctx.globalAlpha = 1;
  }
}

interface Props {
  look: HeroLook;
  clip: ClipId;
  facing: 1 | -1;
  expression: ExpressionChoice;
  zoom: Zoom;
  bg: Background;
  sprites: SpriteSource | null;
  paused: boolean;
  testId?: string;
}

export function HeroCanvas({ look, clip, facing, expression, zoom, bg, sprites, paused, testId }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rig = useRef<HeroRig | null>(null);
  const live = useRef({ facing, bg, paused, w: 96 });
  const [w, setW] = useState(96);

  // Visible width in game pixels: as wide as the container allows at this zoom, up to a lunge's reach.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setW(Math.max(48, Math.min(128, Math.floor(el.clientWidth / zoom))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [zoom]);

  useEffect(() => {
    live.current = { facing, bg, paused, w };
  }, [facing, bg, paused, w]);

  useEffect(() => {
    if (!rig.current) rig.current = new HeroRig(look, sprites ?? undefined);
    else rig.current.setLook(look);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look]);

  useEffect(() => {
    const r = rig.current;
    if (r) r.play(clip, { loop: true });
  }, [clip]);

  useEffect(() => {
    rig.current?.setExpression(expression === 'auto' ? null : expression);
  }, [expression]);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const r = rig.current;
      const s = live.current;
      if (r) {
        if (!s.paused) r.update(dt);
        ctx.imageSmoothingEnabled = false;
        drawBackground(ctx, s.bg, s.w, VIEW_H);
        r.draw(ctx, s.w / 2, FEET_Y, s.facing);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [w]);

  return (
    <div ref={wrap} className="w-full overflow-hidden rounded-sm border border-line bg-ink-2 flex justify-center" data-testid={testId}>
      <canvas
        ref={canvas}
        width={w}
        height={VIEW_H}
        style={{ width: w * zoom, height: VIEW_H * zoom, imageRendering: 'pixelated' }}
        aria-label="Animated hero preview"
        role="img"
      />
    </div>
  );
}
