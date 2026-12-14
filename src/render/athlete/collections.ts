import type { KitId, TrainingWear } from '../../core/types';
import { paintTools, type Brush } from './landscape';

// Fabric highlights, body, shadow, trim, shoe. Each layer works on its own.
const gold = '#ffca55',
  ice = '#8cfff1',
  paper = '#fff7d9',
  navy = '#161633';
export const cloth = {
  lagoon: ['#64ffef', '#23bbdf', '#1365ab', '#c6fffd', '#3ddccc'],
  solstice: ['#fff9d9', '#ffd899', '#e89450', '#ff602f', '#fff0da'],
  noel: ['#ff6d66', '#cf2745', '#781d3f', '#ffda80', '#b41f38'],
  sakura: ['#ffe3da', '#ec83a2', '#a44271', '#ffdad6', '#fff4e9'],
  varsity: ['#3dbc96', '#12635c', '#102d37', '#ffcc67', '#156264'],
  founders: ['#fff5bf', '#137578', '#0d3952', gold, '#1db6a6'],
  midnight: ['#515b77', '#232640', '#0e1028', '#ff743d', '#323358'],
  court: ['#be87ff', '#7237ca', '#41266c', gold, '#9f64ff'],
  race: ['#ffffff', '#fff3d9', '#91bccc', '#f03a3b', '#ff4939'],
} as const;

export function tailored(w: TrainingWear): TrainingWear {
  const id = w.jersey;
  return {
    ...w,
    ...(id || w.lakeKit ? { cut: undefined } : {}),
    ...(w.shorts ? { halfTights: false, hem: undefined, trouserColor: undefined } : {}),
    ...(id
      ? {
          top:
            id === 'sakura' || id === 'lagoon'
              ? 'sports-top'
              : id === 'varsity' || id === 'founders' || id === 'midnight'
                ? 'tee'
                : 'singlet',
          jacket: id === 'founders',
        }
      : {}),
    ...(w.shorts
      ? {
          bottom:
            w.shorts === 'noel' || w.shorts === 'sakura' || w.shorts === 'midnight' ? 'leggings' : 'shorts',
        }
      : {}),
    ...(w.trainers
      ? {
          shoeStyle:
            w.trainers === 'varsity' || w.trainers === 'court' ? 1 : w.trainers === 'founders' ? 2 : 0,
        }
      : {}),
  };
}
export function print(
  g: Brush,
  id: KitId,
  waist: number,
  shoulder: number,
  rear: boolean,
  density: number,
  development = 0
) {
  const { poly: p, rect: r } = paintTools(g, density);
  const [, body, shade, trim] = cloth[id],
    edge = Math.min(shoulder, 12);
  // Custom sewn yokes, racing sash, reflective piping and race markings.
  // Contour piping widens with the fabric stretched across the chest or back.
  const arc = Math.min(shoulder - 1, 9 + Math.sqrt(development) * 5);
  if (id === 'lagoon') {
    const surf = '#2356b6';
    for (const d of [-1, 1]) {
      p(surf, d * 5, 31, d * 7, 29, d * 9, 30, d * 7, 35);
      p(trim, d * 5, 32, d * 6, 30, d * 7, 30, d * 6, 34);
      p(shade, d * arc, 36, d * arc, 40, d * waist * 0.8, 44, d * 3, 43);
    }
    p(surf, -arc, 41, -5, 40, 3, 38, arc, 32, arc, 36, 6, 41, 1, 43, -waist, 44);
    p(trim, -arc, 40, -4, 39, 3, 37, arc, 32, arc, 33, 4, 38, -4, 40, -arc, 41);
    p(ice, -4, 43, 5, 40, arc, 36, arc, 38, 5, 42, 0, 44);
    r('#142e73', -waist, 43, waist * 2, 2);
    r(trim, -waist, 43, waist * 2, 0.65);
    r(paper, -6, 36, 3, 1);
    r(paper, -5, 35, 1, 3);
    if (rear) for (const d of [-1, 1]) p(ice, d * 6, 31, d * 8, 31, -d * 4, 42, -d * 6, 42);
  } else if (id === 'solstice') {
    // Sunset reflected on the water, with a side-bound racer cut.
    for (const d of [-1, 1]) {
      p(trim, d * 5, 32, d * 6, 29, d * 8, 30, d * 6, 33, 0, 37, 0, 36);
      p('#b8384c', d * arc, 36, d * arc, 40, d * waist, 52, d * (waist - 4), 52);
      p(trim, d * arc, 37, d * (waist - 1), 48, d * (waist - 3), 48);
    }
    for (let i = 0; i <= 5; i++) {
      const w = Math.round(Math.sqrt(36 - (5 - i) ** 2));
      r(i < 2 ? '#ff9b31' : trim, -w, 37 + i, w * 2);
    }
    for (let y = 0; y < 4; y++) {
      const w = 7 - y;
      r(y < 2 ? '#c63749' : '#822240', -w, 43 + y * 2, 2 * w, 1);
      r(paper, -2 + (y % 2), 43 + y * 2, 3 - y * 0.5, 1);
    }
    for (const [x, y] of [
      [-5, 37],
      [1, 39],
      [4, 36],
    ]) {
      r(navy, x - 1, y, 1);
      r(navy, x, y + 1, 1);
      r(navy, x + 1, y, 1);
    }
    if (rear) {
      r(navy, -waist + 1, 51, waist * 2 - 2);
      r(trim, -waist + 1, 52, waist * 2 - 2);
    }
  } else if (id === 'noel') {
    for (const d of [-1, 1]) {
      p(paper, 0, 33, 6 * d, 29, 8 * d, 30, 0, 36);
      p(shade, d * arc, 38, d * waist, 42, d * waist, 52, d * (waist - 3), 50);
      for (let j = 0; j < 2; j++) {
        const x = d * (5 + j * 3);
        r(trim, x, 37 + j, 1, 1);
        r(paper, x, 45 - j, 1, 1);
      }
      for (let i = 0; i < 4; i++) {
        r(paper, d * i, 41 + i, 1, 1);
        r(paper, d * i, 41 - i, 1, 1);
      }
    }
    r(paper, -4, 41, 9);
    r(paper, 0, 37, 1, 9);
    r(trim, -1, 40, 3, 3);
    r('#08514b', -waist, 47, 2 * waist, 5);
    for (let x = -waist + 1; x < waist - 1; x += 4) {
      r(paper, x, 49, 3);
      r(paper, x + 1, 48, 1, 3);
    }
    r(trim, -waist, 52, 2 * waist);
  } else if (id === 'sakura') {
    // Ballet crossover with embroidered five-petal blossom.
    for (const d of [-1, 1]) {
      p(shade, d * edge, 38, d * edge, 41, d * 6, 44, 0, 44);
      p(trim, 5 * d, 31, 7 * d, 30, 9 * d, 34, 6 * d, 33);
    }
    p(shade, -8, 32, 7, 42, 4, 43, -9, 34);
    p(trim, -8, 31, 6, 41, 3, 41, -9, 33);
    p(shade, 8, 31, 10, 34, -5, 44, -10, 44);
    p(trim, 8, 31, 9, 33, -8, 44, -11, 43);
    r('#7d375f', -waist, 43, waist * 2, 2);
    r(trim, -waist, 43, waist * 2, 0.66);
    const x = rear ? 0 : 6,
      y = rear ? 38 : 39;
    for (const [dx, dy] of [
      [-1, -2],
      [1, -1],
      [0, 1],
      [-2, 1],
      [-3, -1],
    ])
      r(paper, x + dx, y + dy, 1.7, 1.7);
    r(gold, x - 1, y, 1.5, 1.5);
  } else if (id === 'varsity') {
    // Knit collar, cream chevrons, embroidered athletic club patch.
    for (const d of [-1, 1]) {
      p(shade, 0, 43, edge * d, 38, waist * d, 43, 0, 48);
      p(paper, 0, 41, edge * d, 36, edge * d, 39, 0, 44);
      p(gold, 0, 45, edge * d, 40, edge * d, 41, 0, 46);
      p(paper, 0, 34, 6 * d, 29, 8 * d, 35, 5 * d, 34, 0, 37);
      p(shade, d * waist, 52, d * waist, 45, d * (waist - 4), 53);
    }
    if (!rear) {
      r(shade, -1, 34, 2, 6);
      r(gold, 0, 35, 1);
      r(gold, 0, 38, 1);
      r(shade, 5, 36, 5, 5);
      r(gold, 6, 37, 3, 3);
      r(body, 7, 38, 1);
    } else {
      r(shade, -4, 37, 8, 9);
      r(paper, -2, 38, 4, 7);
      r(shade, -1, 39, 2, 5);
    }
    r(paper, -waist + 1, 51, 2 * waist - 2);
    r(gold, -waist + 1, 53, 2 * waist - 2);
  } else if (id === 'founders') {
    for (const d of [-1, 1]) {
      p(paper, 2 * d, 35, 6 * d, 29, edge * d, 32, edge * d, 39, 7 * d, 38, 2 * d, 40);
      p(gold, 2 * d, 40, edge * d, 36, edge * d, 38, 2 * d, 42);
      p(shade, 3 * d, 52, (waist - 2) * d, 45, (waist - 1) * d, 52);
    }
    if (rear) {
      r(body, -6, 33, 12, 12);
      p(gold, 0, 32, 2, 37, 7, 37, 3, 40, 4, 45, 0, 42, -4, 45, -3, 40, -7, 37, -2, 37);
    } else {
      r(navy, -1, 33, 2, 20);
      r(paper, 0, 34, 0.5, 18);
      r(gold, -0.5, 35, 1, 3);
      r(shade, 4, 34, 4, 4);
      r(gold, 5, 35, 2, 2);
    }
  } else if (id === 'midnight') {
    p(shade, -waist, 46, edge, 34, waist, 45, -waist + 1, 52);
    p(trim, -waist, 44, edge, 33, edge, 35, -waist, 47);
    p(paper, -waist + 1, 48, 3, 41, 1, 43, -waist + 1, 49);
    for (let i = 0; i < 3; i++) r(trim, waist - 4 - i * 2, 50 - i, 1, 2 + i);
    r(ice, -6, 35, 3);
  } else {
    for (const d of [-1, 1]) {
      p(trim, d * 4, 32, d * 6, 29, edge * d, 31, (edge - 2) * d, 39, (edge - 3) * d, 34);
      p(trim, 0, 35, 6 * d, 31, 6 * d, 33, 0, 37);
      p(shade, d * (waist - 4), 52, d * waist, 42, d * waist, 53);
      r(trim, d > 0 ? waist - 2 : -waist, 45, 2, 7);
    }
    if (id === 'race') {
      r(shade, -7, 38, 14, 11);
      r(navy, -6, 38, 12, 10);
      r(trim, -6, 38, 12, 2);
      r(ice, -5, 47, 10);
    } else {
      r(body, -6, 37, 12, 11);
      r(trim, -waist, 52, waist * 2);
    }
    if (id === 'race') {
      // Race bib 21, with pinned corners and a split finish stripe.
      for (const x of [-5.5, 4.5]) r(paper, x, 38.5, 1);
      r(paper, -4, 41, 4);
      r(paper, -1, 42, 1);
      r(paper, -4, 43, 4);
      r(paper, -4, 44, 1);
      r(paper, -4, 45, 4);
      r(paper, 2, 41, 1, 5);
      r(paper, 1, 42, 1);
      r(paper, 1, 45, 3);
      return;
    }
    // Court number 07. A gold star sits above the back number.
    if (rear) p(gold, 0, 30, 1, 32, 4, 32, 2, 34, 2, 36, 0, 35, -2, 36, -2, 34, -4, 32, -1, 32);
    const y = 39,
      c = gold;
    r(c, -4, y, 3, 5);
    r(body, -3, y + 1, 1, 3);
    r(c, 0, y, 4);
    r(c, 3, y, 1, 2);
    r(c, 2, y + 2, 1, 1);
    r(c, 1, y + 3, 1, 2);
  }
}
export function trimLeg(
  g: Brush,
  id: KitId,
  outer: number,
  hip: number,
  knee: number,
  density: number,
  development = 0
) {
  const { poly: p, rect: r } = paintTools(g, density);
  const [light, body, shade, trim] = cloth[id];
  const side = outer - 2 - 3 * Math.sqrt(development);
  if (id === 'lagoon' || id === 'solstice') {
    const cool = id === 'lagoon';
    const binding = cool ? ice : paper;
    p(cool ? '#2356b6' : '#8a2646', 0, 55, hip - 1, 55, outer, 66, 3, 69, 0, 65);
    p(cool ? '#153678' : '#551c3d', 0, 57, hip - 5, 61, side, 66, 3, 68, 0, 65);
    p(cool ? body : trim, hip - 3, 56, hip - 1, 55, outer, 66, side, 67);
    p(binding, 3, 67, side, 65, outer, 61, outer, 64, side, 66, 3, 68);
    p(binding, 0, 56, hip - 1, 53, hip - 1, 55, 0, 58);
    if (!cool) {
      r(trim, 1, 56, 1, 4);
      r(paper, 1, 60, 1);
    }
    return;
  }
  if (id === 'noel') {
    p('#112c36', 0, 54, hip - 1, 54, hip - 1, 59, 0, 58);
    r(trim, 0, 55, hip - 1);
    r(paper, 0, 55, 2, 3);
    p('#c62742', hip - 3, 58, hip - 1, 58, outer, 68, side, 70);
    p(paper, side, 68, outer, 66, outer, 68, side, 70);
    p(trim, knee - 3, 75, knee + 2, 73, knee + 2, 74, knee - 3, 76);
    return;
  }
  if (id === 'sakura') {
    p('#713b64', 0, 53, hip - 1, 53, hip, 59, 0, 57);
    p('#f49cb5', 0, 56, hip - 1, 53, hip - 1, 54, 0, 57);
    p('#ba6991', hip - 3, 56, hip - 1, 56, knee + 2, 76, knee + 1, 72);
    p(trim, hip - 3, 59, hip - 1, 58, hip - 1, 60, hip - 3, 61);
    return;
  }
  if (id === 'varsity') {
    p(paper, 0, 55, hip - 1, 55, outer, 67, 3, 69, 0, 65);
    p('#beab97', 0, 57, hip - 2, 63, 3, 68, 0, 65);
    p(body, hip - 3, 56, hip - 1, 56, outer, 67, outer - 3, 67);
    p(body, 3, 66, outer, 64, outer, 65, 3, 67);
    p(gold, 3, 68, outer, 66, outer, 67, 3, 69);
    r(shade, 0, 55, hip - 1, 2);
    return;
  }
  if (id === 'midnight') {
    p(trim, hip - 2, 56, hip - 1, 56, knee + 3, 77, knee + 1, 75);
    p(ice, 3, 60, hip - 3, 58, hip - 4, 59, 4, 61);
    return;
  }
  const long = id === 'court',
    y = long ? 70 : 66;
  if (long) p(navy, 0, 55, hip, 54, outer + 1, y + 1, 2, y + 3, 0, 65);
  p(id === 'race' ? '#203c59' : body, 0, 55, hip - 1, 55, outer, y, 3, y + 2, 0, 64);
  p(id === 'race' ? '#152341' : shade, 1, 56, hip - 3, 60, outer - 5, y, 3, y + 1, 0, 64);
  p(trim, hip - 4, 56, hip - 2, 56, outer - 1, y, outer - 3, y);
  p(trim, 3, y, outer, y - 2, outer, y, 3, y + 1);
  if (long || id === 'founders') p(paper, 3, y - 1, outer, y - 3, outer, y - 2, 3, y);
  if (id === 'race') p(light, outer - 6, 64, outer - 1, 60, outer - 1, 62, outer - 5, 65);
  r(navy, 0, 55, hip - 1, 2);
  r(trim, 1, 55, 1, 3);
}
