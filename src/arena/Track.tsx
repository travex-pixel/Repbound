import { useEffect, useRef } from 'react';
import { portrait, proportions } from '../render/athlete/portrait';
import { landscape, paintTools } from '../render/athlete/landscape';
import { sprintPose } from '../render/athlete/hurdles';
import { flightMs } from '../ui/athlete/hurdles';
import { marks, length, gates, takeoff, windowMs, type Lane } from './sprint';

const ink = '#101932',
  cream = '#fff6d8',
  gold = '#ffcd64',
  mint = '#76ffe3';
export const colors = [
  '#ff9964',
  '#70eacb',
  '#dfaaff',
  '#ffce61',
  '#8cc1ff',
  '#ff819b',
  '#ace274',
  '#fff7dd',
];
export function Track({
  lanes,
  time,
  motion,
  me,
}: {
  lanes: Lane[];
  time: number;
  motion: boolean;
  me: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sky = useRef<HTMLCanvasElement | undefined>(undefined);
  const n = lanes.length,
    H = 126 + Math.max(n, 1) * 63;
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    if (!sky.current) {
      const c = document.createElement('canvas');
      c.width = 240;
      c.height = 170;
      landscape(c.getContext('2d')!, 0, false, true);
      sky.current = c;
    }
    const { rect: r, poly: p } = paintTools(g);
    const t = Math.max(0, Math.min(time, length)),
      dist = t * 0.139,
      done = t >= length;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(sky.current, 0, 0, 240, 105, 0, 0, 386, 114);
    for (const x of [16, 354]) {
      r(ink, x + 7, 25, 3, 90);
      r('#776988', x + 8, 25, 1, 90);
      r(ink, x - 4, 15, 24, 14);
      for (let j = 0; j < 8; j++) {
        const a = x - 2 + (j % 4) * 5,
          b = 17 + (j >> 2) * 5;
        r(cream, a, b, 4, 4);
        r('#ffdf851e', a - 5, b - 5, 14, 14);
      }
    }
    for (let i = 0; i < 130; i++) {
      const x = i * 3,
        y = 91 + Math.floor(Math.sin(i * 124) * 4 + Math.cos(i * 81) * 3);
      r(ink, x, y, 4, 27);
      r(colors[i % 8], x, y + 6, 2, 2);
    }
    r('#253057', 0, 101, 386, 13);
    for (let i = 0; i < 27; i++) {
      const x = i * 16 - Math.floor((motion ? dist * 0.42 : 0) % 16);
      p(i % 2 ? gold : mint, x, 103, x + 8, 103, x + 4, 108);
    }
    r(ink, 0, 114, 386, H);
    function label(text: string, x: number, y: number, size: number, color = cream) {
      g.font = 'italic 900 ' + size + 'px sans-serif';
      g.textAlign = 'center';
      g.fillStyle = ink;
      g.fillText(text, x + 1, y + 2);
      g.fillStyle = color;
      g.fillText(text, x, y);
    }
    label('R E P B O U N D', 193, 22, 12, mint);
    label(
      done ? 'FINISH' : time < 0 ? 'SET   ' + Math.ceil(-time / 1000) : 'SUNSET   /   SPRINT',
      193,
      49,
      24
    );
    for (const [i, l] of lanes.entries()) {
      const y = 114 + i * 63,
        h = y + 47,
        runner = l.runner;
      const { look, morph, edge } = runner;
      const result = marks(l.jumps, edge, t);
      const x = 86 + Math.round(result.score * 1.8);
      r(i % 2 ? '#954555' : '#ae5049', 0, y + 1, 386, 61);
      r(i % 2 ? '#b45b59' : '#ce6854', 0, y + 7, 386, 48);
      r('#ffcca2', 0, y, 386, 2);
      for (let k = 0; k < 13; k++) r('#ffad83', k * 34 - Math.floor((motion ? dist : 0) % 34), y + 53, 11, 2);
      for (const [index, when] of [...gates, length].entries()) {
        const dx = x + Math.round((when - t) * 0.139);
        if (dx < 0 || dx > 405) continue;
        if (when === length) {
          for (let a = 0; a < 8; a++)
            for (let b = 0; b < 2; b++) r((a + b) % 2 ? cream : ink, dx + 7 * b, y + 4 + a * 7, 7, 7);
          continue;
        }
        const falling = t > when && marks(l.jumps, edge, when).last === 'Clipped';
        const hot = Math.abs(takeoff(index) - t) <= windowMs(index, edge);
        const d = Math.round(windowMs(index, edge) * 0.139);
        r(hot ? mint : '#29404a', dx - 53 - d, h + 4, d * 2, 5);
        r(gold, dx - 60, h + 4, 14, 5);
        g.save();
        g.translate(dx, h);
        if (falling) g.rotate(1.23);
        r(ink, -6, -19, 12, 5);
        r(ink, -4, -15, 3, 15);
        r(ink, -6, 0, 10, 2);
        for (let a = 0; a < 3; a++) r(a === 1 ? '#ef403b' : cream, -5 + 3 * a, -18, 3, 3);
        g.restore();
      }
      const since = t - (l.jumps.findLast((a) => a <= t) ?? -5000),
        air = Math.max(0, flightMs - since);
      const z = air / flightMs;
      const clip = result.last === 'Clipped' && gates.some((v) => t - v >= 0 && t - v < 280);
      const alt = 4 * z * (1 - z) * 33;
      r('#311d385e', x - 21, h - 2, 45, 5);
      g.save();
      g.translate(x, h - alt);
      g.scale(0.62, 0.62);
      g.transform(1, 0, done ? 0 : clip ? 0.19 : -0.105, 1, 0, 0);
      g.translate(-40, -105);
      if (done || time < 0) portrait(g, look, morph, done ? 'proud' : 'idle', 4);
      else
        portrait(
          g,
          look,
          morph,
          'run',
          Math.floor(dist / 5),
          false,
          false,
          2,
          sprintPose(motion ? dist : 20, air, proportions(look, morph).shoulder)
        );
      g.restore();
      r(ink, 0, y + 4, 54, 24);
      r(colors[i], 0, y + 4, 4, 24);
      label(l.runner.alias.slice(0, 7), 29, y + 19, 11, l.id === me ? gold : cream);
      r(ink, 339, y + 8, 47, 41);
      label(String(result.score).padStart(2, '0'), 362, y + 34, 22, colors[i]);
      if (!done && result.last && gates.some((g) => t >= g && t < g + 650))
        label(result.last, 241, y + 28, 15, result.last === 'Perfect' ? gold : cream);
    }
    r('#2b415c', 0, H - 7, 386, 6);
    r(mint, 0, H - 7, (386 * t) / length, 6);
  }, [lanes, time, H, me, motion]);
  return (
    <canvas className="ar-track" ref={ref} width={772} height={H * 2} aria-label="Sunset Sprint race lanes" />
  );
}
