import { sfx } from '../../audio/sfx';
import { lakeside, routines, loungeActions, type Retreat } from '../../core/character/retreat';
import { atmosphere, shelter, decking, corner, showcase } from '../../render/athlete/retreat';
import type { Keepsake } from '../../core/types';
import { Shuttle } from './Shuttle';
import { Games } from './Room';
import { parent } from '../../core/workouts/muscles';
import { spotlight } from '../../render/athlete/spotlight';
import type { Target } from '../../core/types';
import { Hurdles, type HurdleRecord } from './Hurdles';
import { DinkWall } from './DinkWall';
import { pickle } from '../../render/athlete/dink';
import { Garland } from './Garland';
import { companions } from '../../core/character/visits';
import { Canopy } from './Canopy';
import { LakeArt } from './LakeArt';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { landscape, paintTools } from '../../render/athlete/landscape';
import { hoop, ball, bottle, disk, racket, travel, weight } from '../../render/athlete/actions';
import { portrait } from '../../render/athlete/portrait';
import {
  type Route,
  routeFrame,
  aim,
  points,
  direct,
  greeting,
  moves,
  type Cue,
  type Move,
} from './director';
import type { Sport } from './model';
import { play } from '../hooks';

type Actor = { look: HeroAppearance; morph: Morphology; motion: boolean };
interface StageProps extends Actor {
  rack?:boolean;signature?:'proud'|'wave'|'smile'|'one';
  room?: Retreat;
  awards?: Keepsake[];
  route?: Route;
  track?: (x: number) => void;
  montage?: Move[];
  focus?: string;
  pump?: boolean;
  onAction?: (a: Move) => void;
  kind: Cue['kind'];
  move: Move;
  offset?: number;
  flags?: number;
  souvenirs?: number;
  night?: boolean;
  equipment?: Move;
  court?: boolean;
  onBeat?: (beat: string) => void;
  onEnd?: () => void;
}
const ink = '#11182c',
  gold = '#ffad55',
  mint = '#8bf4dd';
function background(
  flags: number,
  night: boolean,
  camp: boolean,
  souvenirs: number,
  lakeshore = false,
  room = lakeside
) {
  const layer = document.createElement('canvas');
  layer.width = 240;
  layer.height = 170;
  const ctx = layer.getContext('2d')!,
    { rect: r, poly: p } = paintTools(ctx);
  landscape(ctx, flags, true, lakeshore);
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
  // Three sessions of a discipline put a keepsake in the camp.
  if (souvenirs & 1) {
    for (const x of [14, 23, 32]) {
      disk(ctx, ink, x, 125, 8);
      disk(ctx, x === 23 ? gold : mint, x, 125, 6);
      disk(ctx, ink, x, 125, 4);
      r('#e6ece4', x - 1, 124, 3, 3);
    }
    r(ink, 5, 133, 36, 3);
  }
  if (souvenirs & 2) {
    for (const x of [36, 45]) {
      p(ink, x - 5, 58, x + 5, 58, x, 72);
      p(x === 36 ? mint : '#ff7353', x - 3, 59, x + 3, 59, x, 70);
      disk(ctx, ink, x, 72, 5);
      disk(ctx, gold, x, 72, 4);
      r('#fff6d2', x - 2, 70, 3, 2);
    }
  }
  if (souvenirs & 4) {
    p(ink, 198, 98, 218, 98, 218, 119, 208, 113, 198, 119);
    p('#cd483a', 200, 99, 216, 99, 216, 115, 208, 111, 200, 115);
    r('#fff5d7', 204, 101, 8, 2);
    r('#fff5d7', 209, 103, 2, 6);
  }
  if (room.Display === 'pennant') {
    r(ink, 193, 75, 3, 61);
    r('#b5836b', 194, 77, 1, 56);
    r(gold, 192, 74, 5, 4);
    p(ink, 193, 77, 228, 77, 218, 87, 227, 96, 193, 96);
    p(flags ? '#dd5836' : '#526181', 196, 79, 224, 79, 215, 87, 223, 94, 196, 94);
    p('#ffe5a3', 205, 81, 210, 86, 205, 92, 200, 86);
  }
  if (room.Stay === 'canvas') {
    r(ink, 52, 132, 17, 11);
    r('#ad5052', 53, 134, 15, 8);
    r(gold, 53, 135, 15);
    r(ink, 56, 130, 8, 3);
  }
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
  rack,signature,room = lakeside,
  awards,
  move,
  route,
  track,
  montage,
  focus,
  pump,
  onAction,
  offset = 0,
  flags = 0,
  souvenirs = 0,
  night = false,
  equipment,
  court,
  onBeat,
  onEnd,
}: StageProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const bg = useRef<HTMLCanvasElement | null>(null);
  const lastPose=useRef(0)
  const [phase, setPhase] = useState('');
  useEffect(() => {
    bg.current = background(flags, night, kind === 'camp', souvenirs, false, room);
  }, [flags, night, kind, souvenirs, room]);
  useEffect(() => {
    const el = ref.current!,
      g = el.getContext('2d')!;
    let timer = 0,
      elapsed = 0,
      last = performance.now(),
      previous = '',
      ended = false;
    let ballFrame = -1;
    const { rect: r, poly: p } = paintTools(g);
    const sprite = document.createElement('canvas');
    sprite.width = 720;
    sprite.height = 510;
    const paint = sprite.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    paint.setTransform(3, 0, 0, 3, 0, 0);
    g.imageSmoothingEnabled = false;
    function draw() {
      if (document.hidden) return;
      const now = performance.now();
      elapsed += motion ? Math.min(200, now - last) : now - last;
      last = now;
      const shot = route
        ? routeFrame(route, elapsed, motion)
        : direct({ kind, move, offset, montage }, elapsed, motion);
      if(rack){
        // Reverse a partial descent at the same height. Settle into the catches.
        const f=lastPose.current
        const press=move==='bench'||move==='incline'
        const start=press&&f<16?(f<4?31:Math.max(17,31-f)):f
        shot.frame=Math.min(31,start+Math.floor(elapsed/55))
      }else lastPose.current=shot.frame
      if(kind==='preview'&&shot.move==='sit')shot.frame=15+Math.round(5*Math.sin(elapsed/800))
      if(signature&&shot.beat==='cheer'&&kind==='reward')shot.move=signature;
      // Crossings, not equality, keep the sound in sync on slower phones.
      if (
        motion &&
        kind === 'camp' &&
        shot.move === 'playKeys' &&
        shot.beat === 'act' &&
        [6, 11, 15, 19, 24].includes(shot.frame) &&
        ballFrame !== shot.frame
      ) {
        ballFrame = shot.frame;
        if (el.closest('dialog') || !document.querySelector('dialog[open]')) {
          const pitch = [0.667, 0.8, 1, 1.333, 1][[6, 11, 15, 19, 24].indexOf(shot.frame)];
          sfx.play('ui_tap', { volume: 0.54, pitch });
        }
      }
      if (motion && kind !== 'preview' && shot.move === 'shoot' && shot.beat === 'act') {
        if ([3, 9].some((at) => ballFrame < at && shot.frame >= at)) play('bounce');
        if (ballFrame < 26 && shot.frame >= 26) {
          play(route?.miss ? 'rim' : 'net');
          if (route) onBeat?.('basket');
        }
        ballFrame = shot.frame;
      }
      const shift = route && shot.move === 'shoot' ? 24 : 0;
      track?.(shot.x + shift + travel(shot.move, shot.frame));
      if (el.dataset.action !== shot.move && shot.beat === 'act') onAction?.(shot.move);
      if (el.dataset.action !== shot.move) el.dataset.action = shot.move;
      el.dataset.x = String(shot.x);
      if (shot.beat !== previous) {
        previous = shot.beat;
        setPhase(previous);
        onBeat?.(previous);
      }
      const tick = motion ? Math.floor(elapsed / 165) : 0;
      g.drawImage(bg.current!, 0, 0);
      if (kind === 'camp' && !court) {
        atmosphere(g, room.Sky, tick, 170);
        decking(g, room.Deck);
        if (room.Stay !== 'canvas') shelter(g, room.Stay, tick, move === 'sleep' && shot.beat === 'act');
      }
      // Animated track lanes and a sunrise frame on a saved finish.
      if (kind === 'reward' && shot.beat === 'cheer') {
        r('#19172f6b', 0, 0, 240, 170);
        const pull = shot.done ? 1 : Math.min(1, shot.frame / 6);
        for (const sign of [-1, 1]) {
          const edge = 120 + sign * (106 - 34 * pull);
          for (let i = 0; i < 3; i++) {
            const sx = edge + sign * i * 8;
            p(
              i === 0 ? '#ffb55c' : i === 1 ? '#ff7247ba' : '#ffbd643d',
              sx,
              0,
              sx + sign * 6,
              0,
              sx + sign * 30,
              170,
              sx + sign * 24,
              170
            );
          }
          for (let i = 0; i < 10; i++) r('#ffda91', 120 + sign * (84 + (i % 2) * 3), 13 + i * 13, 2, 1);
        }
      }
      for (let i = 0; i < 12; i++)
        r(i % 2 ? '#ffe093' : '#72bebd', 60 + ((i * 19 + tick) % 118), 96 + ((i * 7) % 36), 3 + (i % 5));
      if (kind === 'camp') {
        for (let i = 0; i < 8; i++) {
          const u = (tick + i * 9) % 58,
            dy = 110 + ((i * 23) % 20);
          r(i % 2 ? '#fff9c9' : '#9fffee', 70 + u * 1.5, dy, 2 + (u % 6), 1);
        }
        for (let i = 0; i < 12; i++) {
          const u = (tick + i * 7) % 56;
          if (u < 40)
            r(
              night ? '#ffdf87' : '#fff4da',
              i % 2 ? 8 + i * 6 + Math.sin(tick / 4) * 3 : 230 - i * 4,
              128 - u,
              1,
              1
            );
        }
        // Court and a pair of shoes hanging by the laces.
        if (shot.move !== 'shoot') {
          g.save();
          if (!court && room.Display === 'fir') {
            // Hang the practice hoop above the tree, clear of the athlete's face.
            r(ink, 200, 42, 4, 86);
            r('#805163', 201, 42, 2, 86);
            g.translate(137, 22);
            g.scale(0.75, 0.75);
          } else g.translate(134, !court && room.Display !== 'pennant' ? 26 : 45);
          hoop(g);
          g.restore();
        }
        r(ink, 8, 57, 2, 78);
        r(ink, 8, 57, 30, 3);
        for (const x of [14, 22]) {
          const y = x === 14 ? 70 : 77;
          r('#efcf9e', x, 59, 1, y - 59);
          r(ink, x - 3, y - 5, 10, 12);
          r(ink, x + 5, y, 10, 7);
          r('#f57637', x - 2, y - 3, 7, 7);
          r(gold, x + 4, y + 1, 9, 4);
          r('#fff6dd', x - 2, y + 4, 16, 2);
          r('#fff6dd', x + 3, y, 4, 1);
        }
        if (!court) {
          // A paddle hangs from the same rail as the shoes.
          r(ink, 37, 57, 34, 3);
          r('#f5c48c', 38, 58, 31);
          r(ink, 63, 59, 2, 12);
          racket(g, [68, 60], [60, 75], true);
          pickle(g, 73, 80);
        }
        if (!court && room.Display !== 'pennant') {
          g.save();
          g.translate(0, -16);
          showcase(g, room.Display, awards ?? [], tick,shot.beat==='act' && move==='wave');
          g.restore();
        }
        if (flags && !court && room.Display === 'pennant') {
          r(ink, 200, 86, 16, 13);
          p(gold, 200, 86, 216, 86, 211, 94, 205, 94);
          r(gold, 207, 93, 2, 4);
          r(gold, 203, 97, 10, 2);
          r('#fff7bd', 202, 87, 10, 1);
        }

        if (court) {
          // A marked shooting lane replaces the fire during play.
          p('#142c4780', 159, 139, 231, 139, 231, 161, 159, 161);
          for (const y of [139, 160]) {
            r('#ffc479', 158, y, 74);
            for (const x of [173, 183, 193]) r('#ffe0a8', x, y === 139 ? 137 : 160, 2, 3);
          }
          r('#ffc479', 158, 139, 1, 22);
          for (let i = -10; i <= 10; i++) {
            const dx = 13 * Math.sqrt(1 - (i / 10) ** 2);
            r('#ffe0a8', 158 - dx, 150 + i, 2);
          }
          r(ink, 215, 114, 10, 31);
          r('#344565', 216, 115, 7, 28);
          r('#f79345', 216, 115, 2, 28);
          r(ink, 210, 143, 20, 3);
        } else {
          if (room.Lounge !== 'embers')
            corner(g, room.Lounge, tick, shot.beat === 'act' && move === loungeActions[room.Lounge]);
          else {
            for (let ring = 3; ring > 0; ring--)
              disk(g, night ? '#ff95251c' : '#ffad540b', 215, 141, ring * 9 + (tick % 3));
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
          }
        }
        const attached =
          shot.beat === 'act' ||
          (shot.move === 'pickup' && (shot.beat === 'ready' ? shot.frame >= 16 : shot.frame < 16));
        if (move !== 'curl' || !attached) weight(g, 27, 149);
        if (move !== 'drink' || !attached) bottle(g, 66, 149);
        if (
          !['sit', 'sip', 'read', 'playKeys'].includes(shot.move) &&
          (!attached || (move !== 'shoot' && move !== equipment))
        ) {
          if (equipment && ['smash', 'serve', 'paddle'].includes(equipment))
            racket(g, [162, 158], [182, 145], equipment === 'paddle');
          else if (court && shot.beat === 'cheer') {
            // Continue the rebound from the last flight sample, then settle by the player.
            const u = Math.min(1, shot.frame / 8);
            const startX = route?.miss ? (route.long ? 236 : 174) : 210;
            const startY = route?.miss ? 79 : 130;
            const hit = route?.miss ? 0.5 : 0.25;
            const lift =
              u < hit
                ? (148 - startY) * (1 - (u / hit) ** 2)
                : Math.abs(Math.sin(((u - hit) / (1 - hit)) * 2 * Math.PI)) * 28 * (1 - u);
            ball(g, startX + (173 - startX) * u, 148 - lift, (1 - u) * 3);
          } else ball(g, 173, 148);
        }
      }
      if(kind==='preview'&&shot.move==='sit'){
        for(const x of [94,142]){
          r(ink,x,132,5,20);r('#94a8bd',x+1,136,2,14);r(ink,x-4,150,13,3)
        }
        r(ink,83,131,74,8);r('#303956',84,132,72,4);r(gold,85,132,70)
      }
      const x = 120 + shot.x + shift;
      const shadow = x + travel(shot.move, shot.frame);
      const hidden = 'hidden' in shot && shot.hidden;
      if (shot.move !== 'swim' && shot.move !== 'sleep' && !hidden) {
        const width = ['bench', 'incline', 'pushup', 'brace'].includes(shot.move) ? 54 : 25;
        for (let j = -4; j <= 4; j++) {
          const w = width * Math.sqrt(1 - (j / 5) ** 2);
          r('#15183190', shadow - w, 151 + j, 2 * w, 1);
        }
        r(ink, shadow - 19, 151, 38, 3);
      }
      paint.clearRect(0, 0, 240, 170);
      paint.save();
      paint.translate(80, 45);
      if ('flip' in shot && shot.flip) {
        paint.translate(80, 0);
        paint.scale(-1, 1);
      }
      const impact = !!focus && kind === 'reward' && shot.beat === 'cheer';
      const parts = impact ? (focus.split(' + ') as Target[]) : [];
      const rear = shot.move!=='one' &&
        parts.some((k) =>
          ['back', 'traps', 'lats', 'triceps', 'hamstrings', 'glutes', 'upperBack'].includes(k)
        ) && !parts.some((k) => ['chest', 'biceps', 'quads'].includes(k));
      // A single half-second flex on a copy of the drawing inputs.
      // The held frame always returns to the player's actual proportions.
      let poseMorph = morph;
      if (impact && pump && motion && !shot.done && shot.frame < 9 && morph.muscles) {
        const size = { ...morph.muscles.size };
        const emphasis = 0.14 * Math.sin((Math.PI * shot.frame) / 9);
        for (const k of new Set(parts.map(parent))) size[k] += emphasis * (1 - size[k]);
        poseMorph = { ...morph, muscles: { ...morph.muscles, size } };
      }
      if (!hidden)
        portrait(paint, look, poseMorph, shot.move, shot.frame, route?.long ? 'long' : route?.miss, rear);
      if (impact) {
        paint.globalAlpha = shot.done ? 0.84 : 0.85 + 0.15 * Math.cos(shot.frame);
        spotlight(
          paint,
          look,
          poseMorph,
          parts.map((t) => (t === 'triceps' && !rear ? 'arms' : t)),
          rear,
          true
        );
      }
      if (shot.move === 'pickup' && 'hidden' in shot) {
        const n = Math.sin((Math.PI * shot.frame) / 32) ** 2;
        const holding = shot.beat === 'ready' ? shot.frame >= 16 : shot.frame < 16;
        if (holding) {
          if (move === 'curl') weight(paint, 17, 64 + 35 * n);
          if (move === 'drink') bottle(paint, 62, 63 + 34 * n);
          if (move === 'shoot') ball(paint, 70 + 9 * n, 65 + 32 * n);
        }
      }
      paint.restore();
      const burst = shot.beat === 'cheer' && motion && !shot.done && !route?.miss;
      // Settle into the doorway and return on the same axis.
      const enter =
        shot.move === 'sleep' && motion ? Math.max(0, Math.min(1, shot.frame / 4, (32 - shot.frame) / 4)) : 0;
      const magnify = enter
        ? 1.12 - 0.85 * enter
        : kind === 'camp'
          ? court || move === 'shoot'
            ? 1
            : 1.12
          : burst
            ? 1.24 + Math.sin(Math.min(1, shot.frame / 7) * Math.PI) * 0.09
            : shot.beat === 'cheer'
              ? 1.24
              : shot.beat === 'ready'
                ? 0.95
                : 1;
      if (burst) {
        for (let i = 0; i < 15; i++) {
          const a = (i * Math.PI) / 14;
          const u = Math.cos(a),
            v = Math.sin(a);
          p('#ffbb493b', x, 139, x + u * 123, 139 - v * 130, x + u * 93 + 6, 139 - v * 106);
        }
      }

      if (hidden && move === 'sleep') {
        for (let i = 0; i < 3; i++) {
          const y = 95 - ((i * 8 + tick) % 21);
          r('#fff1b2', 42 + i * 5, y, 5);
          r('#fff1b2', 42 + i * 5, y + 4, 5);
          r('#fff1b2', 44 + i * 5, y + 1, 1, 3);
        }
      }
      g.drawImage(sprite, x - 120 * magnify, 150 - enter * 15 - 150 * magnify, 240 * magnify, 170 * magnify);
      if (burst && !impact && shot.frame < 8) {
        paint.save();
        paint.globalCompositeOperation = 'source-in';
        paint.fillStyle = '#ffe476';
        paint.fillRect(0, 0, 240, 170);
        paint.restore();
        g.save();
        g.globalAlpha = 0.48 - shot.frame * 0.06;
        if (hidden && move === 'sleep') {
          for (let i = 0; i < 3; i++) {
            const y = 95 - ((i * 8 + tick) % 21);
            r('#fff1b2', 42 + i * 5, y, 5);
            r('#fff1b2', 42 + i * 5, y + 4, 5);
            r('#fff1b2', 44 + i * 5, y + 1, 1, 3);
          }
        }
        g.drawImage(sprite, x - 120 * magnify, 150 - 150 * magnify, 240 * magnify, 170 * magnify);
        g.restore();
      }
      if (shot.beat === 'cheer' && route?.miss) {
        // A comic sweat drop and two small rim sparks.
        const y = 27 + Math.floor(shot.frame * 1.4);
        p('#92efff', x + 19, y, x + 23, y + 7, x + 21, y + 10, x + 17, y + 10, x + 15, y + 7);
        r('#fff5ce', x + 17, y + 6, 2, 3);
        for (const side of [-1, 1]) r(gold, x + side * (21 + shot.frame), y - 5, 3, 4);
      }
      if (shot.move === 'sleep') {
        for (let i = 0; i < 2; i++) {
          const left = x + 22 + i * 9,
            top = 58 - i * 10 - (tick % 4);
          r(mint, left, top, 6, 2);
          r(mint, left, top + 6, 6, 2);
          for (let j = 0; j < 5; j++) r(mint, left + 4 - j, top + 1 + j, 2, 2);
        }
      }
      if (shot.beat === 'cheer' && !route?.miss) {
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
        timer = window.setTimeout(draw, motion ? (move === 'idle' ? 160 : 32) : 1320);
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
  }, [
    route,
    track,
    montage,
    rack,signature,room,
    awards,
    focus,
    pump,
    onAction,
    motion,
    kind,
    move,
    offset,
    flags,
    night,
    look,
    morph,
    equipment,
    court,
    onEnd,
    onBeat,
  ]);
  return (
    <canvas
      className="rb-scene"
      ref={ref}
      width={480}
      height={340}
      data-move={move}
      data-phase={phase}
      aria-label={'Athlete · ' + move}
    />
  );
}

type Round = { tries: number; total: number; result?: number; release?: number; aiming: boolean };
function Meter({ round, motion, fire }: { round: Round; motion: boolean; fire: (value: number) => void }) {
  const slider = useRef<HTMLInputElement>(null);
  // Keep one physical thumb for the entire round, including flight and mode changes.
  // Freeze the displayed sample at contact. Commit only on release inside the same control.
  const held = useRef<{ id: number; value: number } | null>(null);
  const direction = useRef(1);
  useEffect(() => {
    held.current = null;
    const input = slider.current;
    if (!input || !motion || !round.aiming) return;
    let elapsed = 0;
    let previous = performance.now();
    const start = input.valueAsNumber;
    const sign = direction.current;
    let id = 0;
    function update(now: number) {
      if (!input) return;
      if (!held.current && !document.hidden) {
        // A stalled frame or a backgrounded tab can't skip the entire gold window.
        elapsed += Math.max(0, Math.min(34, now - previous));
        const next = aim(elapsed, round.tries, start, sign);
        if (next !== input.valueAsNumber) direction.current = Math.sign(next - input.valueAsNumber);
        input.valueAsNumber = next;
      }
      previous = now;
      id = requestAnimationFrame(update);
    }
    id = requestAnimationFrame(update);
    return () => cancelAnimationFrame(id);
  }, [motion, round]);
  const cancel = () => {
    held.current = null;
  };
  const trigger = {
    disabled: !round.aiming,
    onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
      if (e.isPrimary && e.button === 0 && slider.current) {
        held.current = { id: e.pointerId, value: slider.current.valueAsNumber };
      }
    },
    onPointerUp(e: React.PointerEvent<HTMLButtonElement>) {
      const sample = held.current;
      if (!sample || e.pointerId !== sample.id) return;
      const box = e.currentTarget.getBoundingClientRect();
      if (
        e.clientX >= box.left &&
        e.clientX <= box.right &&
        e.clientY >= box.top &&
        e.clientY <= box.bottom
      ) {
        fire(sample.value);
      }
      cancel();
    },
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onBlur: cancel,
    onClick(e: React.MouseEvent<HTMLButtonElement>) {
      // Keyboard and assistive activation have no preceding pointer gesture.
      if (e.detail === 0 && slider.current) fire(slider.current.valueAsNumber);
    },
  };
  return (
    <div className="rb-shooter">
      <div className="court-lane">
        <input
          type="range"
          min={0}
          max={100}
          defaultValue={0}
          ref={slider}
          disabled={motion || !round.aiming}
          aria-label="Aim at 50"
        />
        {motion && <button className="court-hit" aria-label="Shoot on meter" {...trigger} />}
      </div>
      <button className="court-fire" {...trigger}>
        Shoot
      </button>
    </div>
  );
}
let lastGreeting=0
export function Camp({recall,greetingLine,sprint,talk=true,cool=false,away=false,
  room = lakeside,
  awards,
  shuttle,
  openAwards,
  friend,
  petLook,
  coat,
  lights,
  look,
  morph,
  motion,
  flags,
  souvenirs,
  last,
  onFlag,
  onRest,
  best,
  saveBest,
  hurdles,
  pickleball,
  challenge,
  owned,
  onRound,
  onStart,
  wearPrize,
}: Actor & {
  recall?:()=>void;greetingLine?:string;room?: Retreat;sprint?:()=>void;talk?:boolean;cool?:boolean;away?:boolean;
  awards?: Keepsake[];
  openAwards?: () => void;
  shuttle?: { best: number; saveBest: (v: number) => void };
  flags: number;
  souvenirs: number;
  last?: Sport;
  onFlag: () => void;
  friend?: number | null;
  petLook?: import('../../core/types').PetLook;
  coat?: number;
  lights?: number;
  onRest: () => void;
  best: number;
  hurdles?: HurdleRecord;
  pickleball?: { best: number; saveBest: (value: number) => void };
  challenge?: boolean;
  owned: boolean;
  onRound: () => void;
  onStart: () => void;
  wearPrize?: () => void;
  saveBest: (value: number) => void;
}) {
  const [contact, landed] = useState(false);
  const priorBest = useRef(best);
  const [manual, setManual] = useState(!motion);
  const [unlocked, reveal] = useState(false);
  const started = useRef(false);
  useEffect(() => {
    if (challenge && !started.current) {
      started.current = true;
      interact(8);
    }
  });
  const [trick, perform] = useState(0);
  const [playing, playWithFriend] = useState(false);
  const count = useRef(0),
    ambient = useRef(0),
    xNow = useRef(0),
    hit = useRef<HTMLButtonElement>(null);
  const [hint, guide] = useState(!last);
  const [hello,greet]=useState(false)
  useEffect(()=>{
    if(!talk)return
    const timer=setTimeout(()=>{
      if(Date.now()-lastGreeting<30000)return
      lastGreeting=Date.now()
      greet(true)
    },100)
    const end=setTimeout(()=>greet(false),3400)
    return ()=>{clearTimeout(timer);clearTimeout(end)}
  },[talk])
  const [spot, choose] = useState(-1);
  const [route, send] = useState<Route>({ from: 0, to: 0, move: 'idle', hold: true });
  const [arcade, openGame] = useState<'dink' | 'run' | 'shuttle'>();
  const [round, game] = useState<Round>();
  const [menu, list] = useState(false);
  const [isAmbient, auto] = useState(false);
  const [night] = useState(() => {
    const hour = new Date().getHours();
    return hour < 6 || hour >= 20;
  });
  const sport = last && ['Badminton', 'Pickleball', 'Racket sport'].includes(last) ? last : 'Basketball';
  const lounge = room.Lounge,
    wall = room.Display;
  const spots: [string, number, number, Move, number, string][] = [
    ['Greet your athlete', 120, 87, 'wave', 0, 'Good to see you!'],
    [
      'Shelter',
      44,
      112,
      'sleep',
      -72,
      room.Stay === 'canvas' ? 'A moment beneath the canvas' : 'Five more minutes…',
    ],
    ['Dumbbell', 27, 149, 'curl', -67, 'Slow on the way down'],
    ['Water bottle', 66, 147, 'drink', -75, 'Water break'],
    [sport + ' practice', 173, 148, moves[sport], sport === 'Basketball' ? 14 : 0, sport + ' practice'],
    [
      'Rest',
      lounge === 'embers' ? 215 : 205,
      lounge === 'embers' ? 141 : 126,
      loungeActions[lounge],
      lounge === 'embers' ? 47 : 74,
      {
        embers: 'Firelight and a little peace',
        book: 'Just one more chapter…',
        chaise:'Just me and my book',
        berry:'Thanks, Mochi!',tea: 'Freshly brewed',
        keys: 'Finding a tune',
      }[lounge],
    ],
    [
      wall==='fir'?'Light the tree':wall==='reef'?'Wave to the koi':wall === 'case' ? 'Trophy cabinet' : wall === 'bonsai' ? 'Water bonsai' : 'Achievement flag',
      207,
      wall === 'pennant' ? 94 : 79,
      wall==='fir'||wall==='reef'?'wave':wall === 'bonsai' ? 'tend' : 'proud',
      44,
      wall==='fir'?'Make a wish!':wall==='reef'?'They know me!':wall === 'case'
        ? 'Our favourite moments'
        : wall === 'bonsai'
          ? 'A splash for the little tree'
          : flags
            ? ['', 'First light', 'Trail finder', 'Lakeside regular'][flags]
            : 'A place for your first flag',
    ],
    ['Running shoes', 23, 70, 'run', 0, 'To the finish line!'],
    ['Play hoops', wall === 'fir' ? 193 : 204, wall === 'pennant' ? 58 : wall === 'fir' ? 34 : 39, 'walk', 14, 'Three shots · Aim for gold'],
  ];
  const position = useCallback((x: number) => {
    xNow.current = x;
    if (hit.current) {
      hit.current.style.left = (120 + x) / 2.4 + '%';
      hit.current.parentElement?.style.setProperty(
        '--friend-x',
        Math.min(70, Math.max(28, (120 + x) / 2.4 + (x > 10 ? -17 : 17))) + '%'
      );
    }
  }, []);
  const finish = useCallback(() => {
    const x = xNow.current;
    send({ from: x, to: x, move: 'idle', hold: true });
    choose(-1);
    auto(false);
    game((old) => (old ? { ...old, aiming: old.tries < 3 } : undefined));
  }, [game]);
  const lastMoment = useRef(-1);
  useEffect(() => {
    if (!motion || spot !== -1 || round || arcade || menu) return;
    const timer = setTimeout(
      () => {
        if (document.hidden || document.querySelector('dialog[open]')) {
          send((old) => ({ ...old }));
          return;
        }
        const choices = routines(room);
        const pool = choices.filter(
          (a) =>
            a.spot !== lastMoment.current &&
            (a.spot !== 6 || room.Display==='fir'||room.Display==='reef'||room.Display === 'bonsai' || flags || awards?.length)
        );
        const next =
          ambient.current++ === 0 && (room.Lounge !== 'embers'||cool)
            ? (cool&&room.Lounge==='embers'?choices[4]:choices[0])
            : pool[Math.floor(Math.random() * pool.length)];
        lastMoment.current = next.spot;
        auto(true);
        choose(next.spot);
        send({ from: xNow.current, to: next.to, move: next.move });
      },
      ambient.current ? 6700 + Math.random() * 6500 : cool?700:4100
    );
    return () => clearTimeout(timer);
  }, [motion, spot, round, route, arcade, room, menu, awards, flags,cool]);
  function interact(i: number, withFriend = false) {
    if (round || (!isAmbient && spot === i && (i !== 0 || withFriend === playing))) return;
    if(i===0&&!withFriend&&recall)return recall()
    guide(false);
    playWithFriend(withFriend);
    if (withFriend) perform((n) => n + 1);
    const x = xNow.current;
    const move = i === 0 ? greeting(count.current++, last) : spots[i][3];
    if (i === 5 || i === 1 || i === 0) onRest();
    if (i === 6 && wall === 'case' && openAwards) {
      openAwards();
      return;
    }
    if (i === 4 && sport === 'Badminton' && shuttle) {
      openGame('shuttle');
      return;
    }
    if (i === 4 && sport === 'Pickleball' && pickleball) {
      openGame('dink');
      return;
    }
    if (i === 7 && hurdles) {
      openGame('run');
      return;
    }
    if (i === 8) {
      onStart();
      reveal(false);
      game({ tries: 0, total: 0, aiming: false });
    }
    auto(false);
    choose(i);
    send({ from: x, to: i ? spots[i][4] : x, move, hold: i === 8 });
    play(i === 2 ? 'equip' : 'ui_confirm');
  }
  function fire(value: number) {
    if (!round?.aiming) return;
    priorBest.current = best;
    landed(false);
    const score = points(value);
    const next = {
      tries: round.tries + 1,
      total: round.total + score,
      aiming: false,
      result: score,
      release: value,
    };
    game(next);
    choose(8);
    send({ from: xNow.current, to: 14, move: 'shoot', miss: !score, long: value > 66 });
    // Include the device record in the same flush as the collection unlock.
    if (next.tries === 3 && next.total > best) saveBest(next.total);
    if (next.tries === 3 && !owned) {
      reveal(true);
      onRound();
    }
    if (!motion) play(score ? 'item_unlock' : 'rim');
  }
  const sound = useCallback(
    (beat: string) => {
      if (isAmbient) return;
      if (beat === 'act' && route.move !== 'idle') play('log_stamp');
      if (beat === 'basket') landed(true);
      if (beat === 'cheer' && !route.miss) play('item_unlock');
    },
    [isAmbient, route]
  );
  if (arcade === 'shuttle' && shuttle)
    return (
      <Shuttle
        {...shuttle}
        look={look}
        morph={morph}
        night={night}
        motion={motion}
        exit={() => {
          openGame(undefined);
          finish();
        }}
      />
    );
  if (arcade === 'run' && hurdles)
    return (
      <Hurdles
        look={look}
        morph={morph}
        night={night}
        motion={motion}
        {...hurdles}
        background={() => background(0, night, false, 0, true)}
        exit={() => {
          openGame(undefined);
          finish();
        }}
      />
    );
  if (arcade === 'dink' && pickleball)
    return (
      <DinkWall
        look={look}
        morph={morph}
        night={night}
        motion={motion}
        {...pickleball}
        background={() => background(0, night, false, 0)}
        exit={() => {
          openGame(undefined);
          finish();
        }}
      />
    );
  const buddy = companions[friend ?? 0];
  const gameWithFriend = spot === 0 && playing && !isAmbient;
  const specialty = ['flip', 'hop', 'sip', 'soar', 'nap', 'hang', 'roar'][friend ?? 0];
  const tricks = ['stars', specialty, specialty === 'hop' ? 'flip' : 'hop'];
  const reactions: Record<number, string> = {
    2: 'hop',
    3: 'sip',
    5: lounge === 'keys' ? 'hop' : loungeActions[lounge] === 'sip' ? 'sip' : 'nap',
    7: 'race',
  };
  const secret = gameWithFriend ? tricks[trick % tricks.length] : (reactions[spot] ?? '');
  const complete = round && round.tries === 3 && spot === -1;
  const pending = round && !complete && !round.aiming && round.tries > 0 && !contact;
  const result =
    round?.result === undefined
      ? ''
      : round.result === 3
        ? 'Swish! +3'
        : round.result === 2
          ? 'In! +2'
          : (round.release ?? 0) < 50
            ? 'Bonk! Too short'
            : 'Clang! Too long';
  return (
    <>
      {round && (
        <div className="court-board" data-scored={contact && !round.aiming && !complete && !!round.result}>
          <div>
            <small>Shot</small>
            <b>{Math.min(3, round.tries + (round.aiming || !round.tries ? 1 : 0))} / 3</b>
          </div>
          <div>
            <small>Score</small>
            <b>{round.total - (pending ? (round.result ?? 0) : 0)} / 9</b>
          </div>
          <div>
            <small>Best</small>
            <b>{pending ? priorBest.current : best}</b>
          </div>
        </div>
      )}
      {!round && shuttle && (
        <>
          <button className="play-sign" onClick={() => list(true)}>
            <svg width="12" height="14" aria-hidden viewBox="0 0 12 14">
              <path fill="#ffb273" d="M1 1L11 7L1 13Z" />
            </svg>{' '}
            Play
          </button>
          {menu && (
            <Games sprint={sprint?()=>{list(false);sprint()}:undefined}
              close={() => list(false)}
              select={(mode) => {
                list(false);
                guide(false);
                if (mode === 'basket') interact(8);
                else openGame(mode);
              }}
            />
          )}
        </>
      )}
      <Canopy night={night} sky={!round ? room.Sky : undefined} motion={motion} />
      <div className="rb-camp" data-night={night} data-acting={spot >= 0 && !isAmbient}>
        <Stage
          kind="camp"
          route={route}
          room={room}
          awards={awards}
          track={position}
          move={route.move}
          flags={flags}
          souvenirs={souvenirs}
          court={!!round}
          equipment={round ? 'shoot' : moves[sport]}
          night={night}
          look={look}
          morph={morph}
          motion={motion}
          onEnd={finish}
          onBeat={sound}
        />
        {!!lights && <Garland month={lights} />}
        {secret === 'stars' && <i className="falling-star" aria-hidden="true" />}
        {!round && (
          <>
            <div
              className="rb-ground"
              aria-hidden="true"
              onClick={(e) => {
                guide(false);
                const box = e.currentTarget.getBoundingClientRect();
                const to = Math.max(
                  -75,
                  Math.min(54, Math.round(((e.clientX - box.left) * 240) / box.width - 120))
                );
                choose(10);
                auto(false);
                send({ from: xNow.current, to, move: 'walk', hold: true });
              }}
            />
            {spots.map(([name, x, y], i) => (
              <button
                key={name}
                ref={i === 0 ? hit : undefined}
                className="rb-hit"
                aria-label={name}
                title={i === 7 ? 'Play hurdles' : undefined}
                data-active={spot === i}
                data-sfx="none"
                style={{ left: x / 2.4 + '%', top: y / 1.7 + '%' }}
                onClick={() => interact(i)}
                onKeyDown={(e) => {
                  if (!i && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                    e.preventDefault();
                    choose(10);
                    auto(false);
                    send({
                      from: xNow.current,
                      to: e.key === 'ArrowLeft' ? -52 : 48,
                      move: 'walk',
                      hold: true,
                    });
                  }
                }}
              />
            ))}
            {hurdles && spot === -1 && !hint && !hurdles.best && (
              <button className="race-sign" onClick={() => interact(7)}>
                Hurdles
              </button>
            )}
            {pickleball && (
              <button
                className="rb-hit"
                aria-label="Play pickleball"
                style={{ left: '26%', top: '43%' }}
                onClick={() => {
                  guide(false);
                  openGame('dink');
                }}
              />
            )}
            {friend != null && spot !== 1 && (
              <button
                className="rb-hit buddy"
                data-trick={secret}
                aria-label={'Play with ' + buddy}
                data-sfx="none"
                onClick={() => interact(0, true)}
              >
                <LakeArt look={petLook} id={friend} coat={coat} />
                {secret && (
                  <i aria-hidden="true">
                    {secret === 'nap' ? 'z Z' : secret === 'sip' ? '°º' : secret === 'stars' ? '✦ ✦ ✦' : '✦'}
                  </i>
                )}
              </button>
            )}
            {spot === 6 && wall === 'pennant' && !isAmbient && (
              <button className="rb-trophies" onClick={onFlag}>
                View keepsakes ›
              </button>
            )}
          </>
        )}
        {!round && (
          <span role="status">
            {talk&&hello&&spot===-1?(cool?'We earned a breather.':away?'Hey, welcome back!':last?greetingLine:'Hey! Tap the scenery.'):gameWithFriend
              ? buddy +
                (secret === 'stars'
                  ? ' found a shooting star!'
                  : secret === 'nap'
                    ? ' needs a little nap'
                    : secret === 'roar'
                      ? ' lets out a tiny roar!'
                      : secret === 'hang'
                        ? ' likes it upside down!'
                        : ' says hello!')
              : spot === 10
                ? 'On my way…'
                : spot === 9
                  ? 'Loosening up'
                  : (spots[spot]?.[5] ??
                    (hint
                      ? friend != null
                        ? 'Tap ' + buddy + ' to play'
                        : 'Tap your athlete or the scenery'
                      : ''))}
          </span>
        )}
      </div>
      {round && (
        <div className="court-panel">
          <div className="court-line">
            <strong role="status">
              {complete
                ? 'Final ' + round.total + '/9 · Best ' + Math.max(best, round.total)
                : !pending && result
                  ? result
                  : round.aiming
                    ? motion && !manual
                      ? 'Tap on gold'
                      : 'Slide to 50'
                    : round.tries
                      ? 'Taking the shot…'
                      : 'Three shots'}
            </strong>
            {motion && !complete && (
              <button className="kit-aim" aria-pressed={manual} onClick={() => setManual(!manual)}>
                {manual ? 'Timed aim' : 'Untimed aim'}
              </button>
            )}
            {!challenge && (
              <button
                aria-label="Exit hoops"
                className="rb-exit"
                onClick={() => {
                  game(undefined);
                  finish();
                }}
              >
                ×
              </button>
            )}
          </div>
          {complete ? (
            <div className="kit-score">
              {unlocked && owned ? (
                <strong>Court Legends unlocked!</strong>
              ) : (
                <strong>{round.total === 9 ? 'Perfect round!' : result}</strong>
              )}
              <div>
                {unlocked && owned && wearPrize && <button onClick={wearPrize}>Wear outfit</button>}
                <button className="rb-again" onClick={() => game({ tries: 0, total: 0, aiming: true })}>
                  Play again
                </button>
              </div>
            </div>
          ) : (
            <Meter round={round} motion={motion && !manual} fire={fire} />
          )}
        </div>
      )}
    </>
  );
}
