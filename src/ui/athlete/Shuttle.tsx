import { useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { landscape, paintTools } from '../../render/athlete/landscape';
import { portrait } from '../../render/athlete/portrait';
import { disk, stroke } from '../../render/athlete/actions';
import { play } from '../hooks';
import { Canopy } from './Canopy';
import { fly, gate, returnBird, shuttleX as x, flightStart, type Flight } from './flight';

type Props = {
  look: HeroAppearance;
  morph: Morphology;
  night: boolean;
  motion: boolean;
  best: number;
  saveBest: (v: number) => void;
  exit: () => void;
};
function draw(g: CanvasRenderingContext2D, s: Flight, { look, morph, motion }: Props) {
  const { rect: r, poly: p } = paintTools(g);
  const ink = '#14182b',
    yellow = '#ffd47e',
    mint = '#79ffdc',
    white = '#fff9d8';
  const active = s.phase === 'flying',
    miss = s.phase === 'miss';
  const y = s.y;
  // Sunset court, over-water reflection and the two visible lantern gates.
  for (let i = 0; i < 15; i++)
    r(
      i % 2 ? yellow : mint,
      54 + ((i * 23 + Math.round(s.distance / 6)) % 123),
      101 + ((i * 11) % 32),
      4 + (i % 7)
    );
  r(ink, 0, 137, 240, 33);
  r('#266177', 0, 140, 240, 30);
  for (const h of [142, 152, 166]) r('#aec9a4', 0, h, 240);
  for (let i = 0; i < 7; i++) stroke(g, '#aec9a4', [i * 45, 142], [i * 60 - 34, 167]);
  for (let j = Math.max(0, s.score - 1); j < s.score + 2; j++) {
    const { x: cx, y: cy, gap } = gate(j, s.distance);
    if (cx > 250 || cx < 0) continue;
    for (const side of [-1, 1]) {
      const end = cy + side * gap;
      const h = side === -1 ? 0 : end;
      const len = side === -1 ? end : 157 - end;
      r(ink, cx - 3, h, 6, len);
      r('#cd6448', cx - 1, h, 2, len);
      for (let a = 0; a + 21 < len; a += 10) r('#f3985f', cx - 2, end + (a + 18) * side, 4, 2);
      const v = end + side * 9;
      disk(g, '#ffc46235', cx, v, 14);
      r(ink, cx - 7, v - 9, 14, 19);
      r(ink, cx - 9, v - 6, 18, 13);
      r('#d64939', cx - 7, v - 6, 14, 13);
      r('#ff9b41', cx - 5, v - 6, 10, 13);
      r(white, cx - 2, v - 6, 4, 13);
      r(j < s.score ? mint : yellow, cx - 7, end + side, 14, 2);
    }
    if (j >= s.score) {
      p(ink, cx - 7, cy, cx, cy - 8, cx + 7, cy, cx, cy + 8);
      p(yellow, cx - 5, cy, cx, cy - 6, cx + 5, cy, cx, cy + 6);
      r(white, cx - 2, cy - 2, 3, 3);
    }
  }
  const arm = Math.min(74, Math.max(26, 39 + (y - 92) * 0.57));
  const lift = motion ? s.hit : 0;
  const offset = motion ? Math.min(0, y - 64) * 0.6 : 0;
  r('#112437aa', 10, 154, 49, 4);
  g.save();
  g.translate(4, 69 + offset);
  g.scale(0.82, 0.82);
  // Athlete follows through at the side of the shuttle lane.
  portrait(
    g,
    look,
    morph,
    miss ? 'rest' : 'idle',
    miss ? 14 : 0,
    false,
    false,
    2,
    miss
      ? undefined
      : {
          dx: 0,
          dy: 2 - lift * 2,
          right: [
            [22, 44],
            [34 - lift * 3, arm + 5 - lift * 10],
          ],
          left: [
            [-21, 49],
            [-10, 45],
          ],
          legs: [
            [
              [-13, 76],
              [-20, 98],
            ],
            [
              [14, 78],
              [19, 98],
            ],
          ],
          prop(ctx) {
            const u = arm - lift * 12;
            stroke(ctx, ink, [34 - lift * 3, arm + 5 - lift * 10], [44, u], 4);
            stroke(ctx, white, [34 - lift * 3, arm + 5 - lift * 10], [44, u], 2);
            const { rect } = paintTools(ctx);
            rect(ink, 34, u - 4, 22, 8);
            rect(mint, 35, u - 3, 20, 6);
            rect('#356683', 36, u - 2, 18, 4);
            for (let k = 0; k < 5; k++) rect(white, 37 + k * 4, u - 2, 1, 4);
          },
        }
  );
  g.restore();
  if (motion && active)
    for (let i = 1; i < 8; i++)
      r(i % 2 ? mint : '#fff6d780', x - 3 * i, y - i * s.v * 0.018 + Math.sin(i) * 2, 8 - i, 1);
  if (s.score && motion && gate(s.score - 1, s.distance).x > 20) {
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4,
        d = (x - gate(s.score - 1, s.distance).x) * 0.7;
      r(j % 2 ? yellow : mint, x + Math.sin(a) * d, y + Math.cos(a) * d, 3, 2);
    }
  }
  g.save();
  g.translate(x, y);
  g.rotate(Math.atan2(s.v, 92));
  p(ink, -13, -7, 2, -4, 2, 5, -13, 7);
  p(white, -12, -5, 1, -3, 1, 4, -12, 6);
  r('#739da5', -10, -1, 10, 2);
  disk(g, ink, 1, 0, 5);
  disk(g, miss ? '#ff644b' : yellow, 2, 0, 3);
  r(white, 1, -2, 2, 2);
  g.restore();
}
export function Shuttle(props: Props) {
  const { motion, exit, best } = props;
  const [practice, assist] = useState(!motion);
  const [s, show] = useState(flightStart);
  const live = useRef(flightStart),
    canvas = useRef<HTMLCanvasElement>(null);
  const tick = useRef<() => void>(() => {});
  const active = s.phase === 'flying';
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.imageSmoothingEnabled = false;
    const bg = document.createElement('canvas');
    bg.width = 240;
    bg.height = 170;
    landscape(bg.getContext('2d')!, 0, false, true);
    let raf = 0,
      last = performance.now();
    function paint() {
      g.drawImage(bg, 0, 0);
      draw(g, live.current, props);
    }
    function step(now: number) {
      raf = 0;
      if (document.hidden) return;
      const old = live.current;
      const next = fly(old, (now - last) * (practice ? 0.57 : 1));
      last = now;
      live.current = next;
      if (next.phase === 'miss') play('rim');
      if (next.score !== old.score) {
        play(next.streak ? 'net' : 'dink');
        if (!practice && next.score > best) props.saveBest(next.score);
      }
      if (next.phase !== old.phase || old.score !== next.score) show(next);
      paint();
      if (next.phase === 'flying') raf = requestAnimationFrame(step);
    }
    function resume() {
      cancelAnimationFrame(raf);
      if (document.hidden) return;
      paint();
      last = performance.now();
      if (live.current.phase === 'flying') raf = requestAnimationFrame(step);
    }
    tick.current = () => {
      if (!raf) resume();
      else paint();
    };
    resume();
    document.addEventListener('visibilitychange', resume);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [practice, props, best]);
  function tap() {
    const was = live.current.phase;
    live.current = returnBird(live.current);
    if (was !== 'flying') show(live.current);
    play('dink');
    tick.current();
  }
  const trigger = {
    'data-sfx': 'none',
    onPointerDown: (e: React.PointerEvent) => {
      if (e.isPrimary && e.button === 0) tap();
    },
    onClick: (e: React.MouseEvent) => {
      if (!e.detail) tap();
    },
  };
  return (
    <>
      <div className="court-board race-board">
        <div>
          <small>Badminton</small>
          <b>Flight</b>
        </div>
        <div>
          <small>Gates</small>
          <b>{s.score}</b>
        </div>
        <div>
          <small>{practice ? 'Mode' : 'Best'}</small>
          <b>{practice ? 'Slow' : best}</b>
        </div>
      </div>
      <Canopy night={props.night} />
      <div className="rb-camp dink-court">
        <canvas
          className="rb-scene"
          ref={canvas}
          width={480}
          height={340}
          aria-label="Shuttle flight court"
        />
        <button className="dink-glass" aria-label="Lift on court" {...trigger} />
      </div>
      <div className="court-panel dink-panel">
        <div className="court-line">
          <strong role="status">
            {active
              ? s.streak
                ? 'Sweet spot × ' + s.streak
                : 'Through the gaps!'
              : s.phase === 'miss'
                ? s.score
                  ? 'Cleared ' + s.score + (s.score === 1 ? ' gate' : ' gates')
                  : 'Feathers everywhere!'
                : 'Tap to stay up'}
          </strong>
          {!active && (
            <button
              aria-pressed={practice}
              onClick={() => {
                assist(!practice);
                show(flightStart);
                live.current = flightStart;
              }}
            >
              {practice ? 'Timed play' : 'Slow practice'}
            </button>
          )}
          <button className="rb-exit" aria-label="Exit badminton" onClick={exit}>
            ×
          </button>
        </div>
        <button className="court-fire" {...trigger}>
          {active ? 'Lift' : s.phase === 'miss' ? 'Retry flight' : 'Serve'}
        </button>
      </div>
    </>
  );
}
