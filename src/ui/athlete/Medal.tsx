import { useEffect, useRef } from 'react';
import { eventInfo } from '../../core/character/events';
import type { Keepsake } from '../../core/types';

// Ribbon warp, contrasting thread, enamel sky and water. Draw all artwork
// locally so the case and the close-up use the same dies while offline.
const threads: Record<string, string[]> = {
  bondi26: ['#ec4666', '#5136a3', '#ff9a66', '#19bbc9'],
  sydney26: ['#226ac7', '#78e9ea', '#7770cc', '#1d8cca'],
  gold26: ['#1865c9', '#ffae27', '#ffc162', '#39c8ce'],
  half26: ['#0bab9a', '#183e95', '#f88f8b', '#32bace'],
  mel26: ['#a8df30', '#303442', '#ff734c', '#587bb6'],
  perth26: ['#a747aa', '#ffb251', '#ef739b', '#8c82de'],
  sun26: ['#ff7a30', '#3f2969', '#ea7768', '#38aaa1'],
  cairns26: ['#ed4041', '#253a49', '#22b4a3', '#2cb3ce'],
  tas26: ['#1b9676', '#afec92', '#7fccc4', '#2b8b8c'],
  akl26: ['#4eb5f1', '#213c98', '#ffa578', '#539cdd'],
  taupo26: ['#101926', '#f05256', '#90cbf3', '#4184ce'],
  tokyo26: ['#ee85b2', '#5849cb', '#f4ada6', '#777ddb'],
  boston26: ['#216bce', '#ffda37', '#5da4db', '#2585b5'],
  london26: ['#df3c56', '#4945a5', '#f28294', '#6989de'],
  berlin26: ['#27344e', '#e1454b', '#ffc34d', '#ab5742'],
  chicago26: ['#66b6df', '#ee4a4a', '#89cced', '#3386bc'],
  nyc26: ['#fc802d', '#395ab9', '#776cc2', '#f38a66'],
  cape26: ['#57b950', '#ffbc40', '#ef997b', '#55bba7'],
};
const navy = '#102042',
  paper = '#fff3cb',
  edge = '#492726',
  gold = '#ffca69';
export function Medal({ award }: { award: Keepsake }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!;
    c.setTransform(3, 0, 0, 3, 0, 0);
    c.clearRect(0, 0, 120, 148);
    const { id, pixels } = award;
    const { code, date, distance } = eventInfo(award);
    const [ribbon, thread, sky, sea] = threads[id] ?? ['#e66831', '#ffca69', '#5569a9', '#8461bc'];
    function rect(x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
    function poly(color: string | CanvasGradient, ...points: number[]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.closePath();
      c.fill();
    }
    function disc(x: number, y: number, r: number, color: string | CanvasGradient) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    }
    function text(label: string, x: number, y: number, size: number, color: string, max = 90) {
      c.font = '900 ' + size + 'px "Liberation Sans",sans-serif';
      c.fillStyle = color;
      c.textAlign = 'center';
      c.fillText(label, x, y, max);
    }
    function metal(x: number, w: number) {
      const m = c.createLinearGradient(x, 0, x + w, 0);
      ['#9d5229', '#ffce73', '#fff3bb', '#efaa42', '#b46930', '#ffd579', '#fff5cb', '#aa5826'].forEach(
        (col, i) => m.addColorStop(i / 7, col)
      );
      return m;
    }
    const alloy = metal(7, 106);
    if (pixels) {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 64;
      const g = tile.getContext('2d')!,
        img = g.createImageData(64, 64),
        raw = atob(pixels);
      for (let i = 0; i < 4096; i++) {
        const rgb = raw.charCodeAt(i * 2) * 256 + raw.charCodeAt(i * 2 + 1);
        img.data.set(
          [((rgb >> 11) * 255) / 31, (((rgb >> 5) & 63) * 255) / 63, ((rgb & 31) * 255) / 31, 255],
          i * 4
        );
      }
      g.putImageData(img, 0, 0);
      rect(2, 14, 116, 120, edge);
      rect(2, 14, 116, 116, alloy);
      rect(5, 17, 110, 110, navy);
      c.imageSmoothingEnabled = false;
      c.drawImage(tile, 8, 20, 104, 104);
      return;
    }
    if (award.personal?.kind === 'cup') {
      for (const x of [26, 94]) {
        disc(x, 49, 21, alloy);
        disc(x, 49, 15, navy);
        rect(x - 9, 66, 18, 5, gold);
      }
      poly(
        alloy,
        22,
        22,
        98,
        22,
        94,
        56,
        83,
        75,
        67,
        84,
        66,
        97,
        78,
        105,
        78,
        110,
        42,
        110,
        42,
        105,
        54,
        97,
        53,
        84,
        37,
        75,
        26,
        56
      );
      rect(17, 19, 86, 8, edge);
      rect(18, 18, 84, 6, alloy);
      poly('#fff4bf', 30, 29, 37, 29, 42, 64, 35, 54);
      disc(60, 51, 19, edge);
      disc(60, 50, 16, navy);
      poly(gold, 60, 36, 64, 46, 75, 46, 66, 53, 69, 64, 60, 57, 51, 64, 54, 53, 45, 46, 56, 46);
      rect(26, 108, 68, 29, edge);
      rect(29, 109, 62, 24, '#312838');
      rect(36, 112, 48, 18, alloy);
      text(date.slice(0, 4), 60, 126, 14, navy);
      return;
    }
    for (const d of [-1, 1]) {
      c.save();
      c.translate(60, 0);
      c.scale(d, 1);
      poly(navy, -7, 1, 36, 1, 14, 45, -25, 45);
      poly(d === 1 ? ribbon : thread, -5, 2, 34, 2, 13, 43, -23, 43);
      for (const x of [2, 25, 29]) poly(d === 1 ? thread : ribbon, x, 2, x + 2, 2, x - 19, 43, x - 21, 43);
      for (let y = 3; y < 38; y += 4) rect(31 - y * 0.5, y, 1.5, 2, paper);
      c.restore();
    }
    rect(38, 29, 44, 17, edge);
    rect(39, 28, 42, 15, alloy);
    rect(42, 31, 36, 5, navy);
    rect(45, 30, 30, 4, ribbon);
    disc(60, 91, 55, edge);
    disc(60, 89, 55, '#a66834');
    disc(60, 87, 55, alloy);
    disc(60, 87, 51, edge);
    disc(60, 87, 50, navy);
    for (let i = 0; i < 60; i++) {
      const theta = (i * Math.PI) / 30;
      rect(
        59 + 47 * Math.cos(theta),
        86 + 47 * Math.sin(theta),
        i % 5 ? 1 : 2,
        i % 5 ? 1 : 2,
        i % 5 ? '#ce9654' : paper
      );
    }
    disc(60, 87, 44, alloy);
    disc(60, 87, 42, navy);
    c.save();
    disc(60, 87, 40, sky);
    c.clip();
    disc(75, 67, id === 'bondi26' ? 10 : 15, paper);
    rect(8, 85, 104, 42, sea);
    for (let i = 0; i < 18; i++)
      rect(20 + ((i * 23) % 75), 87 + ((i * 3) % 15), 4 + (i % 9), 1, i % 3 ? paper : navy);
    function city(x: number, y: number, width: number, height: number) {
      rect(x, y, width, height, navy);
      for (let j = 0; j < height - 4; j += 5)
        for (let i = 0; i < width - 3; i += 4) rect(x + 2 + i, y + 2 + j, 1, 2, gold);
    }
    function bridge() {
      for (const x of [28, 85]) rect(x, 69, 7, 19, navy);
      for (let x = 31; x <= 88; x += 3) {
        const y = Math.round(58 + (x - 60) ** 2 / 55);
        rect(x, y, 3, 4, navy);
        rect(x, y + 3, 1, 80 - y, navy);
      }
      rect(19, 80, 88, 4, navy);
    }
    if (id === 'bondi26' || id === 'gold26' || id === 'half26' || id === 'sun26') {
      if (id === 'bondi26') {
        poly(navy, 19, 86, 20, 60, 33, 67, 38, 70, 39, 73, 53, 78, 66, 82, 72, 86);
        // Coastal beacon on the headland, breaking surf and a curving beach.
        poly(navy, 21, 68, 41, 70, 46, 75, 23, 77);
        poly(paper, 37, 62, 42, 62, 44, 73, 35, 73);
        rect(38, 68, 2, 5, navy);
        rect(34, 61, 11, 2, navy);
        rect(36, 58, 7, 3, paper);
        poly('#b72a41', 33, 59, 39, 55, 46, 59);
        rect(47, 63, 9, 1, paper);
        rect(51, 66, 8, 1, paper);
        poly(gold, 20, 87, 61, 88, 47, 91, 36, 96, 35, 105, 20, 105);
      } else if (id === 'sun26') {
        poly(navy, 18, 86, 37, 62, 45, 69, 54, 58, 74, 85, 107, 68, 108, 86);
      } else {
        for (const [i, h] of [18, 11, 25, 32, 16, 20, 10].entries()) city(20 + 6 * i, 85 - h, 6, h);
        rect(40, 48, 1, 15, navy);
      }
      poly(navy, 21, 101, 64, 94, 75, 84, 84, 79, 95, 80, 105, 90, 103, 112, 24, 109);
      poly(
        paper,
        23,
        102,
        64,
        92,
        76,
        81,
        87,
        76,
        96,
        79,
        98,
        84,
        91,
        82,
        86,
        86,
        89,
        89,
        81,
        86,
        72,
        94,
        54,
        100
      );
      poly(sea, 38, 104, 72, 96, 80, 89, 91, 92, 78, 94, 74, 101);
    } else if (id === 'sydney26' || id === 'boston26' || id === 'nyc26') {
      bridge();
      if (id === 'sydney26') {
        poly(navy, 37, 98, 42, 88, 88, 87, 95, 97);
        for (const x of [45, 60, 75]) poly(paper, x, 92, x - 7, 70, x + 4, 76, x + 11, 85, x + 14, 92);
        rect(38, 93, 55, 3, gold);
      } else if (id === 'nyc26') {
        city(49, 63, 11, 31);
        city(61, 72, 10, 22);
        rect(53, 49, 2, 17, navy);
      } else {
        city(44, 68, 13, 24);
        city(62, 77, 11, 15);
      }
    } else if (id === 'london26' || id === 'berlin26') {
      for (const x of [31, 41, 51, 61, 71, 81]) rect(x, 69, 7, 22, navy);
      rect(25, 63, 69, 8, navy);
      rect(24, 90, 72, 4, navy);
      if (id === 'london26') {
        for (const x of [34, 75]) {
          city(x, 59, 12, 33);
          poly(navy, x, 60, x + 6, 49, x + 12, 60);
        }
      } else {
        rect(30, 59, 59, 3, navy);
        rect(51, 53, 18, 6, navy);
      }
    } else if (
      id === 'cairns26' ||
      id === 'taupo26' ||
      id === 'cape26' ||
      id === 'tas26' ||
      id === 'tokyo26'
    ) {
      poly(navy, 10, 87, 33, 75, 49, 58, id === 'cape26' ? 78 : 56, 58, 81, 75, 103, 65, 108, 86);
      poly(paper, 39, 69, 49, 58, id === 'cape26' ? 78 : 56, 58, 65, 66, 54, 63, 50, 67, 48, 64);
      if (id === 'tokyo26')
        for (const x of [33, 35, 80, 85, 93]) {
          disc(x, x % 2 ? 78 : 72, 7, '#ff77a9');
          disc(x - 1, x % 2 ? 77 : 71, 3, paper);
        }
      if (id === 'tas26') bridge();
      if (id === 'cairns26' || id === 'taupo26') {
        for (const x of [40, 79]) {
          disc(x, 86, 14, gold);
          disc(x, 86, 11, navy);
          disc(x, 86, 3, paper);
        }
        poly(gold, 38, 87, 52, 68, 76, 68, 80, 86, 76, 86, 71, 73, 54, 73, 43, 87);
        rect(39, 85, 25, 3, gold);
      }
    } else if (id === 'mel26') {
      for (let i = 0; i < 6; i++) {
        const x = 22 + i * 14;
        rect(x, 66, 2, 17, navy);
        rect(x - 3, 65, 9, 4, paper);
      }
      disc(59, 114, 43, navy);
      disc(59, 117, 39, paper);
      disc(59, 121, 39, '#3a925f');
    } else if (id === 'akl26' || id === 'perth26') {
      rect(48, 53, 2, 39, navy);
      poly(paper, 47, 55, 47, 85, 25, 85);
      poly(navy, 52, 65, 52, 85, 70, 85);
      poly(navy, 25, 88, 73, 88, 65, 94, 32, 94);
      city(78, 72, 12, 13);
      rect(83, 55, 2, 22, navy);
    } else if (id === 'chicago26') {
      for (const [i, h] of [14, 23, 17, 25, 36, 15, 26, 16, 11].entries()) city(20 + 9 * i, 86 - h, 8, h);
      rect(57, 46, 1, 10, navy);
      rect(62, 46, 1, 10, navy);
    } else {
      poly(paper, 60, 55, 66, 70, 83, 70, 69, 80, 75, 95, 60, 86, 46, 95, 51, 80, 37, 70, 54, 70);
    }
    rect(15, 97, 90, 30, navy);
    rect(22, 97, 76, 2, gold);
    text(distance.toUpperCase(), 60, 111, 13, paper, 62);
    text(date.slice(0, 4), 60, 122, 10, gold);
    c.restore();
    poly(edge, 27, 40, 93, 40, 88, 57, 32, 57);
    poly(alloy, 27, 38, 93, 38, 87, 55, 33, 55);
    text(code, 60, 52, 15, navy);
  }, [award]);
  return <canvas width={360} height={444} aria-hidden="true" ref={ref} />;
}
