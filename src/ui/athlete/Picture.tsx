import { useEffect, useRef } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { portrait, type Action } from '../../render/athlete/portrait';
import { landscape } from '../../render/athlete/landscape';

interface PictureProps {
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  action?: Action;
  flags?: number;
  label: string;
  studio?: boolean;
}

export function Picture({ look, morph, motion, action = 'idle', flags = 0, label, studio = false }: PictureProps) {
  const scene = useRef<HTMLCanvasElement>(null);
  const athlete = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = scene.current?.getContext('2d');
    if (!ctx) return;
    landscape(ctx, flags);
    ctx.fillStyle = '#352a40';
    ctx.fillRect(96, 148, 48, 4);
    ctx.fillRect(102, 147, 36, 6);
  }, [flags, studio]);
  useEffect(() => {
    const ctx = athlete.current!.getContext('2d')!;
    let frame = 0;
    const draw = () => {
      ctx.clearRect(0, 0, 80, 112);
      portrait(ctx, look, morph, action, frame++);
    };
    draw();
    if (!motion) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) draw();
    }, 115);
    return () => window.clearInterval(timer);
  }, [look, morph, motion, action]);
  return (
    <div className={studio ? 'rb-studio' : 'rb-picture'} role="img" aria-label={label}>
      {!studio && <canvas ref={scene} data-art="hearth" width={240} height={170} />}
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
