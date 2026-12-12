import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { landscape, paintTools } from '../../render/athlete/landscape';
import { ball, bottle, disk, racket, travel, weight } from '../../render/athlete/actions';
import { portrait } from '../../render/athlete/portrait';
import { direct, greeting, moves, type Cue, type Move } from './director';
import type { Sport } from './model';
import { play } from '../hooks';

type Actor = { look: HeroAppearance; morph: Morphology; motion: boolean };
interface StageProps extends Actor {
  kind: Cue['kind'];
  move: Move;
  offset?: number;
  flags?: number;
  night?: boolean;
  equipment?: Move;
  onBeat?: (beat: string) => void;
  onEnd?: () => void;
}
const ink = '#11182c',
  gold = '#ffad55',
  mint = '#8bf4dd';
function background(flags: number, night: boolean, camp: boolean) {
  const layer = document.createElement('canvas');
  layer.width = 240;
  layer.height = 170;
  const ctx = layer.getContext('2d')!,
    { rect: r, poly: p } = paintTools(ctx);
  landscape(ctx, flags, true);
  if (night) {
    r('#12144988', 0, 0, 240, 136);
    disk(ctx, '#fff0cf', 164, 48, 14);
    disk(ctx, '#555283', 159, 45, 12);
    for (let i = 0; i < 32; i++) r('#ffeeca', (i * 43) % 231, (i * 17) % 32);
  }
  // Far shore lanterns and their reflections
  for (let i = 0; i < 14; i++) {
    const x = ((i * 41) % 140) + 50;
    r(gold, x, 88 - (i % 3), 2, 2);
    r('#ffe2a8', x, 95 + (i % 4), 2);
  }
  if (!camp) return layer;
  r(ink, 193, 75, 3, 61);
  r('#b5836b', 194, 77, 1, 56);
  r(gold, 192, 74, 5, 4);
  p(ink, 193, 77, 228, 77, 218, 87, 227, 96, 193, 96);
  p(flags ? '#dd5836' : '#526181', 196, 79, 224, 79, 215, 87, 223, 94, 196, 94);
  p('#ffe5a3', 205, 81, 210, 86, 205, 92, 200, 86);
  r(ink, 52, 132, 17, 11);
  r('#ad5052', 53, 134, 15, 8);
  r(gold, 53, 135, 15);
  r(ink, 56, 130, 8, 3);
  if (flags > 0) {
    for (let i = 0; i < flags; i++) {
      r(ink, 179 - i * 8, 104, 2, 30);
      p([gold, mint, '#ff7074'][i], 180 - i * 8, 104, 190 - i * 8, 109, 180 - i * 8, 115);
    }
    // Light string, shelter awning and a trophy on the deck
    for (let i = 0; i < 48; i++) {
      const y = 89 + 7 * Math.sin((Math.PI * i) / 48);
      r(ink, 9 + i, y);
      if (i % 7 === 0) r('#ffdc8b', 9 + i, y + 1, 2, 3);
    }
    if (flags >= 2) {
      r(mint, 43, 96, 31, 3);
      r('#ffbd6f', 26, 126, 8, 8);
      r(ink, 25, 125, 10, 2);
    }
    if (flags >= 3) {
      r(ink, 157, 130, 13, 6);
      r(gold, 162, 121, 3, 10);
      p(gold, 156, 116, 171, 116, 166, 126, 161, 126);
      r('#fffadd', 158, 117, 8, 2);
    }
  }
  for (const x of [0, 232])
    for (let i = 0; i < 30; i++) r(i % 2 ? '#234752' : '#132238', x + (i % 9), 158 - ((i * 13) % 16), 3, 23);
  return layer;
}

export function Stage({
  look,
  morph,
  motion,
  kind,
  move,
  offset = 0,
  flags = 0,
  night = false,
  equipment,
  onBeat,
  onEnd,
}: StageProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bg = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState('');
  useEffect(() => {
    bg.current = background(flags, night, kind === 'camp');
  }, [flags, night, kind]);
  useEffect(() => {
    const el = ref.current!,
      g = el.getContext('2d')!;
    let timer = 0,
      elapsed = 0,
      last = performance.now(),
      previous = '',
      ended = false;
    const { rect: r, poly: p } = paintTools(g);
    const sprite = document.createElement('canvas');
    sprite.width = 240;
    sprite.height = 170;
    const paint = sprite.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    function draw() {
      if (document.hidden) return;
      const now = performance.now();
      elapsed += motion ? Math.min(200, now - last) : now - last;
      last = now;
      const shot = direct({ kind, move, offset }, elapsed, motion);
      if (shot.beat !== previous) {
        previous = shot.beat;
        setPhase(previous);
        onBeat?.(previous);
      }
      const tick = motion ? Math.floor(elapsed / 165) : 0;
      g.drawImage(bg.current!, 0, 0);
      for (let i = 0; i < 12; i++)
        r(i % 2 ? '#ffe093' : '#72bebd', 60 + ((i * 19 + tick) % 118), 96 + ((i * 7) % 36), 3 + (i % 5));
      if (kind === 'camp') {
        // Low fire on a stone ring
        for (let i = 0; i < 8; i++) r('#353042', 201 + i * 4, 146 + (i % 2) * 2, 5, 5);
        for (let i = 0; i < 5; i++) {
          const x = 206 + i * 5,
            y = 131 + ((tick + i * 3) % 7) - 7 * Math.sin(i * 0.8);
          p('#ef562e', x - 5, 146, x, y, x + 6, 145);
          p(gold, x - 3, 145, x + 1, y + 4, x + 4, 146);
          r('#ffebad', x, 143, 3, 3);
          r('#ffbd6e', x + ((tick + i) % 3), y - 6, 1, 2);
        }
        if (move !== 'curl' || shot.beat !== 'act') weight(g, 27, 149);
        if (move !== 'drink' || shot.beat !== 'act') bottle(g, 66, 149);
        if (shot.move !== 'sit' && (move !== equipment || shot.beat !== 'act')) {
          if (equipment && ['smash', 'serve', 'paddle'].includes(equipment))
            racket(g, [162, 158], [182, 145], equipment === 'paddle');
          else ball(g, 173, 148);
        }
      }
      const x = 120 + shot.x;
      const shadow = x + travel(shot.move, shot.frame);
      if (shot.move !== 'swim') {
        r('#251f35aa', shadow - 25, 148, 50, 5);
        r(ink, shadow - 19, 151, 38, 3);
      }
      paint.clearRect(0, 0, 240, 170);
      paint.save();
      paint.translate(80, 45);
      portrait(paint, look, morph, shot.move, shot.frame);
      paint.restore();
      const magnify = kind === 'camp' && move !== 'shoot' ? 1.2 : shot.beat === 'ready' ? 0.95 : 1;
      g.drawImage(sprite, x - 120 * magnify, 150 - 150 * magnify, 240 * magnify, 170 * magnify);
      if (shot.move === 'sleep') {
        for (let i = 0; i < 2; i++) {
          const left = x + 22 + i * 9,
            top = 58 - i * 10 - (tick % 4);
          r(mint, left, top, 6, 2);
          r(mint, left, top + 6, 6, 2);
          for (let j = 0; j < 5; j++) r(mint, left + 4 - j, top + 1 + j, 2, 2);
        }
      }
      if (shot.beat === 'cheer') {
        for (let i = 0; i < 10; i++) {
          const u = i % 2 ? 1 : -1,
            px = 120 + u * (40 + i * 2),
            py = 115 - ((tick * 3 + i * 11) % 78);
          r(i % 2 ? mint : gold, px, py, 3, 3);
          r('#ffe7ab', px + 1, py - 1, 1, 5);
        }
      }
      if (shot.done) {
        ended = true;
        onEnd?.();
        return;
      }
      if (motion || (kind === 'camp' && move !== 'idle'))
        timer = window.setTimeout(draw, motion ? (move === 'idle' ? 180 : 66) : 2410);
    }
    function visibility() {
      clearTimeout(timer);
      if (!document.hidden && !ended) {
        last = performance.now();
        draw();
      }
    }
    document.addEventListener('visibilitychange', visibility);
    draw();
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [motion, kind, move, offset, flags, night, look, morph, equipment, onEnd, onBeat]);
  return (
    <canvas
      className="rb-scene"
      ref={ref}
      width={240}
      height={170}
      data-move={move}
      data-phase={phase}
      aria-label={'Athlete · ' + move}
    />
  );
}

export function Camp({
  look,
  morph,
  motion,
  flags,
  last,
  onFlag,
  onRest,
}: Actor & { flags: number; last?: Sport; onFlag: () => void; onRest: () => void }) {
  const count = useRef(0);
  const [spot, choose] = useState<number | null>(null);
  const [reaction, setReaction] = useState<Move>('wave');
  const sport = last && ['Badminton', 'Pickleball', 'Racket sport'].includes(last) ? last : 'Basketball';
  const spots: [string, number, number, Move, number, string][] = [
    ['Greet your athlete', 120, 98, reaction, 0, 'Good to see you!'],
    ['Shelter', 44, 112, 'sleep', -50, 'A little quiet time'],
    ['Dumbbell', 27, 149, 'curl', -50, 'One smooth curl'],
    ['Water bottle', 66, 147, 'drink', -33, 'Water break'],
    [sport + ' practice', 173, 148, moves[sport], 0, sport + ' practice'],
    ['Rest', 215, 141, 'sit', 42, 'Rest is part of training'],
    ['Achievement flag', 204, 87, 'idle', 0, 'Milestones'],
  ];
  const finishCamp = useCallback(() => choose(null), []);
  const active = spots[spot ?? 0];
  const [night] = useState(() => {
    const hour = new Date().getHours();
    return hour < 6 || hour >= 20;
  });
  return (
    <div className="rb-camp" data-night={night} data-acting={spot !== null}>
      <Stage
        kind="camp"
        move={spot === null ? 'idle' : active[3]}
        offset={active[4]}
        flags={flags}
        equipment={moves[sport]}
        night={night}
        look={look}
        morph={morph}
        motion={motion}
        onEnd={finishCamp}
      />
      {spots.map(([name, x, y], i) => (
        <button
          key={i}
          className="rb-hit"
          aria-label={name}
          data-active={spot === i}
          data-sfx="none"
          style={{ left: x / 2.4 + '%', top: y / 1.7 + '%' }}
          onClick={() => {
            if (i === 6) return onFlag();
            if (spot !== null) return;
            if (!i) setReaction(greeting(count.current++, last));
            if (i === 5 || i === 1 || !i) onRest();
            choose(i);
            play(i === 2 ? 'equip' : i === 4 ? 'log_stamp' : 'ui_confirm');
          }}
        />
      ))}
      <span role="status">{spot === null ? 'Tap your athlete or the camp' : active[5]}</span>
    </div>
  );
}
