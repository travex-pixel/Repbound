import { spotlight } from '../../render/athlete/spotlight';
import { useEffect, useRef } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { portrait, type Action } from '../../render/athlete/portrait';
import { landscape } from '../../render/athlete/landscape';

import type { Target } from '../../core/types';
interface PictureProps {
  rear?: boolean;
  targets?: Target[];
  look: HeroAppearance;
  companionMorph?: Morphology;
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
  companionMorph,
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
    ctx.setTransform(3, 0, 0, 3, 0, 0);
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, 80, 112);
      portrait(ctx, look, morph, action, frame++, false, rear);
      if (targets?.length) spotlight(ctx, look, morph, targets, rear, action === 'proud');
      if (companion && other.current) {
        const second = other.current.getContext('2d')!;
        second.setTransform(3, 0, 0, 3, 0, 0);
        second.clearRect(0, 0, 80, 112);
        portrait(
          second,
          companion,
          companionMorph ?? morph,
          action,
          companionMorph ? frame - 1 : frame + 7,
          false,
          rear
        );
      }
    };
    draw();
    if (!motion || athlete.current?.closest('[data-motion=off]')) return;
    const timer = window.setInterval(
      () => {
        if (!document.hidden) draw();
      },
      studio ? 180 : 115
    );
    return () => window.clearInterval(timer);
  }, [look, morph, motion, action, companion, companionMorph, rear, targets, studio]);
  return (
    <div className={studio ? 'rb-studio' : 'rb-picture'} role="img" aria-label={label}>
      {!studio && <canvas ref={scene} data-art="hearth" width={240} height={170} />}
      {companion && <canvas ref={other} data-art="partner" width={240} height={336} />}
      <canvas ref={athlete} data-art="portrait" width={240} height={336} />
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
