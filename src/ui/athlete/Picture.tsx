import { useEffect, useRef } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { portrait, type Action } from '../../render/athlete/portrait';
import { landscape } from '../../render/athlete/landscape';

import type { MuscleGroup } from '../../core/types';
interface PictureProps {
  rear?: boolean;
  targets?: MuscleGroup[];
  look: HeroAppearance;
  companion?: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  action?: Action;
  flags?: number;
  label: string;
  studio?: boolean;
}

export function Picture({
  companion,
  look,
  morph,
  motion,
  action = 'idle',
  flags = 0,
  label,
  studio = false,
  rear = false,
  targets,
}: PictureProps) {
  const other = useRef<HTMLCanvasElement>(null);
  const scene = useRef<HTMLCanvasElement>(null);
  const athlete = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = scene.current?.getContext('2d');
    if (!ctx) return;
    landscape(ctx, flags);
    ctx.fillStyle = '#352a40';
    for (const x of companion ? [78, 162] : [120]) ctx.fillRect(x - 24, 148, 48, 4);
  }, [flags, studio, companion]);
  useEffect(() => {
    const ctx = athlete.current!.getContext('2d')!;
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, 80, 112);
      portrait(ctx, look, morph, action, frame++, false, rear);
      if (targets?.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = '#52ffe5a8';
        for (const part of targets) {
          if (rear ? part === 'chest' : part === 'back' || part === 'glutes') continue;
          const [x, y, w, h] = {
            chest: [0, 34, 13, 10],
            back: [0, 31, 17, 15],
            core: [0, 45, 10, 10],
            shoulders: [11, 30, 13, 8],
            arms: action === 'proud' ? [15, 28, 18, 11] : [14, 37, 16, 10],
            forearms: action === 'proud' ? [20, 17, 15, 11] : [14, 47, 17, 11],
            glutes: [0, 56, 18, 11],
            thighs: [0, 67, 24, 13],
            calves: [0, 81, 24, 14],
          }[part];
          ctx.fillRect(40 + x, y, w, h);
          ctx.fillRect(40 - x - w, y, w, h);
        }
        ctx.restore();
      }
      if (companion && other.current) {
        const second = other.current.getContext('2d')!;
        second.clearRect(0, 0, 80, 112);
        portrait(second, companion, morph, action, frame + 7);
      }
    };
    draw();
    if (!motion) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) draw();
    }, 115);
    return () => window.clearInterval(timer);
  }, [look, morph, motion, action, companion, rear, targets]);
  return (
    <div className={studio ? 'rb-studio' : 'rb-picture'} role="img" aria-label={label}>
      {!studio && <canvas ref={scene} data-art="hearth" width={240} height={170} />}
      {companion && <canvas ref={other} data-art="partner" width={80} height={112} />}
      <canvas ref={athlete} data-art="portrait" width={80} height={112} />
    </div>
  );
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
