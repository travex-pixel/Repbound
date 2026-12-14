import type { KitId, TrainingWear } from '../../core/types';
import { paintTools, type Brush } from './landscape';

// Fabric highlights, body, shadow, trim, shoe. Each layer works on its own.
const gold = '#ffca55',
  ice = '#8cfff1',
  paper = '#fff7d9',
  navy = '#161633';
export const cloth = {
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
      ? { top: id === 'founders' || id === 'midnight' ? 'tee' : 'singlet', jacket: id === 'founders' }
      : {}),
    ...(w.shorts ? { bottom: w.shorts === 'midnight' ? 'leggings' : 'shorts' } : {}),
    ...(w.trainers ? { shoeStyle: w.trainers === 'court' ? 1 : w.trainers === 'founders' ? 2 : 0 } : {}),
  };
}
export function print(g: Brush, id: KitId, waist: number, shoulder: number, rear: boolean, density: number) {
  const { poly: p, rect: r } = paintTools(g, density);
  const [, body, shade, trim] = cloth[id],
    edge = Math.min(shoulder, 12);
  // Custom sewn yokes, racing sash, reflective piping and race markings.
  if (id === 'founders') {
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
export function trimLeg(g: Brush, id: KitId, outer: number, hip: number, knee: number, density: number) {
  const { poly: p, rect: r } = paintTools(g, density);
  const [light, body, shade, trim] = cloth[id];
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
