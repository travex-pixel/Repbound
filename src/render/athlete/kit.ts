import { cloth } from './collections';
import { edition } from './seasons';
import type { TrainingWear } from '../../core/types';
import { paintTools, type Brush } from './landscape';
import { disk } from './actions';

const ink = '#12142a',
  steel = '#455375',
  ice = '#91f6eb',
  white = '#fff3d0';
export function headgear(g: Brush, w: TrainingWear, c: string, rear: boolean) {
  const { rect: r, poly: p } = paintTools(g, 2);
  if (w.lakeBand) {
    const t = edition(w.lakeBand);
    p(ink, -10, 9, 8, 8, 12, 12, 11, 15, -11, 15);
    r(t.shadow, -10, 10, 20, 4);
    r(t.main, -10, 10, 20, 3);
    r(t.light, -10, 10, 20);
    r(t.trim, -10, 13, 20);
    r(ink, -3, 10, 6, 4);
    r(t.trim, -1, 9, 2, 6);
    r(white, -2, 11, 4, 2);
    if (!w.headset) {
      p(ink, 8, 10, 17, 7, 15, 13, 19, 18, 12, 17, 9, 13);
      p(t.main, 9, 11, 16, 8, 14, 12, 17, 17, 13, 16);
      r(t.trim, 11, 11, 3, 2);
    }
  } else if (w.headwear === 'scarf') {
    p(ink, -12, 14, -10, 5, -5, 2, 5, 2, 11, 6, 12, 14);
    p(white, -11, 13, -9, 6, -4, 3, 4, 3, 10, 7, 11, 13);
    p(c, -11, 13, -10, 8, -5, 5, 4, 5, 10, 8, 11, 13, 4, 9, -3, 9);
    p(ink, -11, 13, -6, 11, 6, 11, 11, 13, 5, 12, -6, 12);
    p(white, -10, 12, -16, 15, -14, 18, -11, 16, -13, 24, -9, 21, -8, 13);
    for (const x of [-7, -2, 3, 8]) r(white, x, 7 + Math.abs(x) * 0.3, 1.66, 1.66);
  } else if (w.headwear === 'reverse') {
    p(ink, -11, 13, -11, 6, -6, 1, 6, 1, 11, 6, 12, 14);
    p('#32413f', -10, 11, -10, 6, -5, 2, 5, 2, 10, 6, 11, 12);
    p('#5f7470', -9, 10, -9, 6, -4, 2, 3, 2, -3, 4);
    r(ink, -1, 1, 2, 7);
    r(ink, -11, 11, 22, 2);
    if (rear) {
      p(ink, -10, 11, 10, 11, 13, 16, -9, 15);
      p('#5f7470', -9, 11, 9, 11, 11, 14, -7, 14);
    } else {
      p(ink, -5, 12, -4, 8, -2, 7, 3, 7, 5, 12);
      r('#ce9466', -5, 11, 10, 1.5);
      r(white, -3, 10.5, 2, 2);
    }
  } else if (w.headwear === 'band') {
    r(ink, -10, 10, 20, 5);
    r(c, -10, 10.5, 20, 3.5);
    r(white, -10, 11, 20, 0.5);
    r(ink, -2, 12, 4, 1);
  } else if (w.headwear === 'visor') {
    r(ink, -11, 10, 22, 4);
    r(white, -10, 10.5, 20, 2.5);
    r(c, -9, 12, 18, 0.5);
    if (!rear) {
      p(ink, -8, 12, 10, 12, 15, 15, 8, 16, -8, 14);
      p(white, -8, 12, 9, 12, 14, 14, 7, 15);
    }
  } else if (w.headwear === 'cap') {
    p(ink, -11, 12, -11, 6, -7, 2, 5, 1, 10, 5, 11, 13);
    p(steel, -10, 11, -10, 6, -6, 3, 4, 2, 9, 6, 10, 11);
    p('#7585ae', -9, 8, -7, 4, 2, 2, -2, 4, -5, 6);
    r(ink, -10, 10, 20, 3);
    r(c, -10, 10, 20, 1);
    if (!rear) {
      p(ink, -7, 11, 10, 10, 16, 13, 15, 14, 0, 13);
      r(c, 0, 11, 11, 1);
      r(white, 1, 5, 2, 3);
      r(white, 3, 7, 2, 1);
    } else r(white, -3, 10, 6, 1);
  }
  if (w.headset) {
    p(
      ink,
      -13,
      18,
      -13,
      9,
      -10,
      4,
      -6,
      2,
      6,
      2,
      11,
      5,
      13,
      9,
      13,
      18,
      10,
      18,
      10,
      9,
      6,
      4,
      -6,
      4,
      -10,
      9,
      -10,
      18
    );
    r(ice, -5, 3, 10, 1);
    p('#609993', -12, 14, -12, 8, -7, 3, -5, 3, -11, 9, -11, 14);
    p('#609993', 12, 14, 12, 8, 7, 3, 5, 3, 11, 9, 11, 14);
    for (const x of [-11, 11]) {
      disk(g, ink, x, 17, 4);
      disk(g, steel, x, 17, 3);
      r(ice, x - 1, 15, 2, 4);
      r(white, x - 1, 15, 2);
    }
  }
  if (w.glacier && !rear) {
    p(ink, -11, 14, -7, 13, 0, 14, 7, 13, 11, 14, 8, 19, 3, 20, 0, 17, -3, 20, -8, 19);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      p('#4281cb', 1, 15, 9, 14, 7, 18, 3, 19);
      p(ice, 2, 15, 9, 14, 8, 16, 3, 17);
      r(white, 4, 15, 2, 1);
      g.restore();
    }
  } else if (w.shield && !rear) {
    p(ink, -10, 14, 10, 14, 8, 19, 3, 20, 0, 18, -3, 20, -8, 19);
    p('#e96966', -9, 15, 9, 15, 7, 18, 3, 19, 0, 17, -3, 19, -7, 18);
    r('#ffca6a', -9, 15, 18, 1.5);
    for (const x of [-7, 3]) p(white, x, 18, x + 2, 15, x + 4, 15, x + 1, 18);
  } else if (w.shades && !rear) {
    r(ink, -10, 15, 20, 2);
    for (const x of [-8, 1]) {
      p(ink, x, 15, x + 7, 15, x + 6, 20, x + 1, 20);
      r('#23718b', x + 1, 16, 5, 2);
      r(ice, x + 1, 16, 5);
      r(white, x + 2, 16, 1, 2);
    }
  }
  if (w.hoops)
    for (const s of [-1, 1]) {
      r('#ba7e47', s * 10, 20, 1, 4);
      r('#ffd68b', s * 10 - 1, 23, 3, 1);
      r(white, s * 10, 21, 1, 1);
    }
  if (w.stud || w.band === 2) r(white, 9, 20, 1.5, 1.5);
}
export function wrist(g: Brush, w: TrainingWear, x: number, y: number, near: boolean, c: string) {
  const { rect: r } = paintTools(g);
  if (w.band === 1) {
    r(ink, x - 3, y - 2, 7, 5);
    r(c, x - 3, y - 1, 7, 3);
    r(white, x - 2, y, 4);
  }
  if (w.watch && near) {
    r(ink, x - 4, y - 2, 8, 5);
    r(steel, x - 3, y - 3, 6, 6);
    r(ink, x - 2, y - 2, 4, 4);
    r(ice, x - 1, y - 1, 2, 2);
  }
}
export function footwear(g: Brush, w: TrainingWear, x: number, y: number, kx: number, ky: number, c: string) {
  const { rect: r } = paintTools(g);
  if (w.sleeves) {
    r(ink, kx - 5, ky - 4, 10, 9);
    r(steel, kx - 4, ky - 3, 8, 7);
    r(c, kx - 4, ky - 3, 8, 1);
    r(ink, kx - 4, ky + 1, 8, 1);
  }
  if (w.socks) {
    r(white, x - 3, y - 8, 6, 8);
    r(c, x - 3, y - 7, 6);
    r(c, x - 3, y - 5, 6);
  }
  if (w.shoeStyle === 1) {
    r(ink, x - 4, y - 3, 8, 6);
    r(c, x - 3, y - 2, 6, 5);
    r(white, x - 2, y, 5);
    r(white, x - 2, y + 2, 5);
  }
  if (w.shoeStyle === 2) {
    r(ink, x - 4, y + 3, 7, 4);
    r(c, x - 3, y + 4, 6, 2);
    r(white, x - 2, y, 3, 4);
  }
  if (w.trainers) {
    const trim = cloth[w.trainers][3];
    r(trim, x - 3, y + 4, 11);
    r(trim, x - 3, y - 1, 2, 4);
    r(w.trainers === 'midnight' ? ice : trim, x + 4, y + 2, 3, 2);
    if(w.trainers==='noel'||w.trainers==='solstice'||w.trainers==='lagoon'){
      r(w.trainers==='noel'?'#10514a':w.trainers==='lagoon'?'#1c50b5':'#972f42',x-3,y+2,6,2);
      for(let i=0;i<3;i++)r(white,x-2+i*2,y+2-i,1,2);
    }
    if (w.trainers === 'sakura') {
      r('#e77da7', x - 1, y, 3, 2);
      r('#bb497e', x + 2, y + 2, 2, 2);
      r('#ffb3cc', x - 2, y + 4, 9);
    }
    if (w.trainers === 'varsity') {
      r(white, x - 3, y - 1, 6, 2);
      r(white, x + 2, y + 1, 3);
    }
    if (w.trainers === 'court') r(trim, x - 3, y - 2, 6);
  }
}
