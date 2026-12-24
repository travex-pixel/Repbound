import type { Retreat } from '../../core/character/retreat';
import type { Keepsake } from '../../core/types';
import { paintTools, type Brush } from './landscape';
import { disk, stroke } from './actions';
const ink = '#12192e',
  timber = '#693a3b',
  oak = '#b26448',
  honey = '#ffb664',
  cream = '#fff3b1',
  mint = '#75e4b7';
export function shelter(g: Brush, home: Retreat['Stay'], tick: number, open = false) {
  const { rect: r, poly: p } = paintTools(g);
  if (home === 'canvas') return;
  const cedar = home === 'cedar';
  r(ink, 14, 133, 79, 5);
  r(oak, 17, 133, 72, 2);
  if (home === 'villa') {
    // Whitewashed portico with arched windows and trailing bougainvillea.
    r(ink, 10, 95, 81, 39);
    r('#d89e87', 12, 97, 77, 35);
    r('#ffeed1', 12, 96, 67, 35);
    r('#ffcb91', 12, 127, 67, 4);
    for (const x of [25, 47, 68]) {
      disk(g, '#cf806d', x, 111, 9);
      r('#cf806d', x - 9, 111, 18, 20);
      disk(g, ink, x, 112, 8);
      r(ink, x - 8, 112, 16, 19);
      disk(g, honey, x, 112, 6);
      r(honey, x - 6, 112, 12, 18);
      r(cream, x - 5, 109, 9, 14);
      r('#875559', x - 1, 106, 2, 25);
      r('#875559', x - 6, 114, 12, 2);
      r('#295574', x - 9, 128, 18, 3);
    }
    for (const [x, y, w] of [
      [9, 92, 83],
      [30, 83, 35],
    ]) {
      r(ink, x, y, w, 7);
      r('#dc7657', x + 1, y + 2, w - 2, 4);
      r('#fff3d5', x + 2, y + 1, w - 4, 3);
      r('#c55548', x + 4, y - 2, w - 8, 3);
      for (let i = 4; i < w - 5; i += 4) r('#ffb486', x + i, y - 2, 2, 2);
    }
    r('#fff3d5', 33, 89, 28, 6);
    for (let x = 36; x < 60; x += 5) r('#975654', x, 90, 3, 3);
    for (const [x, y] of [
      [14, 91],
      [22, 88],
      [29, 94],
      [20, 96],
      [13, 101],
      [15, 108],
      [80, 94],
      [85, 100],
      [82, 106],
      [87, 114],
    ]) {
      disk(g, '#153a4a', x, y, 6);
      disk(g, '#218264', x - 1, y - 2, 4);
      for (let i = 0; i < 4; i++) {
        const u = x + Math.round(Math.sin(5 * i + y) * 4),
          v = y + i * 2 - 4;
        r('#ad3562', u, v, 4, 4);
        r('#ff6693', u, v, 3, 3);
        r('#ffd1b2', u, v, 1, 1);
      }
    }
    for (let i = 0; i < 4; i++) {
      const t = (tick / 2 + 7 * i) % 26;
      r('#ff8d9c', 19 + Math.sin(t * 0.32 + i) * 5, 105 + t, 2, 1);
    }
  } else if (cedar) {
    r(ink, 67, 81, 9, 32);
    r('#a75946', 69, 83, 5, 23);
    r('#383045', 65, 81, 12, 4);
    for (let i = 0; i < 5; i++) {
      const u = (tick + 6 * i) % 30;
      r('#ffe6c4' + (u < 12 ? '70' : '3d'), 69 + u * 0.47 + 2 * Math.sin(u * 0.6), 80 - u, 4 + u / 5, 3);
    }
    p(ink, 10, 133, 39, 84, 67, 88, 97, 135);
    p('#453046', 16, 133, 39, 92, 64, 95, 90, 133);
    p('#192537', 39, 87, 66, 90, 93, 133, 67, 133);
    for (let i = 0; i < 10; i++) {
      const x = 42 + i * 2.65;
      stroke(g, i % 2 ? '#4b7382' : '#375265', [x, 88 + i * 0.36], [x + 26 - i * 0.22, 131], 2);
    }
    stroke(g, honey, [39, 86], [66, 90], 2);
    p('#d17242', 17, 132, 39, 94, 60, 132);
    p('#894339', 22, 132, 39, 99, 56, 132);
    p(honey, 26, 119, 39, 99, 51, 119);
    p(cream, 30, 117, 39, 103, 46, 117);
    r(timber, 38, 98, 2, 23);
    r(timber, 28, 112, 21, 2);
    stroke(g, ink, [10, 132], [39, 85], 5);
    stroke(g, ink, [39, 85], [66, 133], 5);
    stroke(g, '#ff8250', [12, 131], [39, 86], 2);
    stroke(g, honey, [39, 86], [65, 132], 2);
    r(ink, 23, 118, 33, 3);
    r('#ffa25b', 24, 118, 32);
    for (const x of [23, 53, 72, 80]) {
      r(ink, x, 123, 5, 9);
      r(honey, x + 1, 124, 3, 6);
      r(cream, x + 1, 125, 2, 4);
    }
  } else {
    r(ink, 16, 98, 71, 37);
    r('#8d3943', 18, 101, 66, 31);
    for (const x of [20, 34, 50, 66]) {
      r(timber, x, 104, 14, 24);
      r(honey, x + 1, 106, 12, 21);
      r('#ffe39b', x + 2, 108, 9, 13);
      r(oak, x + 6, 106, 1, 21);
      for (let i = 0; i < 4; i++) r(oak, x, 109 + 5 * i, 14);
    }
    for (const x of [16, 31, 64, 83]) {
      r(ink, x, 101, 4, 32);
      r('#e26c48', x + 1, 101, 2, 30);
    }
    for (let j = 0; j < 2; j++) {
      g.save();
      g.translate(j ? 0 : 11, j ? 0 : -10);
      g.scale(j ? 1 : 0.76, 1);
      p(ink, 6, 98, 19, 97, 32, 89, 69, 89, 82, 97, 97, 98, 91, 105, 12, 105);
      for (let i = 0; i < 6; i++) r(i % 2 ? '#365568' : '#203449', 31 - i * 3, 91 + i * 2, 39 + i * 6, 2);
      p('#366474', 8, 98, 19, 100, 82, 100, 94, 98, 90, 103, 12, 103);
      r('#68938b', 14, 101, 75);
      r('#ff915c', 30, 90, 41);
      g.restore();
    }
    for (const x of [13, 80]) {
      r(ink, x, 104, 5, 15);
      disk(g, ink, x + 2, 111, 5);
      disk(g, '#ff5345', x + 2, 111, 4);
      r(honey, x + 1, 108, 3, 7);
      r(cream, x + 1, 109, 1, 4);
    }
    r(ink, 18, 127, 67, 5);
    r('#fb8356', 18, 127, 67);
  }
  const x = cedar ? 32 : 40;
  r(ink, x, cedar ? 120 : 104, 15, 14 + (cedar ? 0 : 16));
  const y = cedar ? 121 : 106;
  r(open ? cream : '#ea7748', x + 2, y, 11, 134 - y);
  if (!open) {
    r('#763539', x + 7, y, 2, 134 - y);
    r(cream, x + 4, 127, 2, 2);
  } else {
    p('#ffca6566', x + 2, 133, x + 13, 133, x + 22, 143, x - 4, 143);
    r('#ffe999', x + 1, 132, 13);
  }
  for (let i = 0; i < 3; i++) r(i === 1 ? timber : honey, x - 2 - i, 133 + i, 19 + i * 2);
}
export function showcase(
  g: Brush,
  wall: Retreat['Display'],
  awards: Keepsake[],
  tick: number,
  active = false
) {
  if (wall === 'pennant') return;
  const { rect: r, poly: p } = paintTools(g);
  if (wall === 'fir') {
    // Gold-tipped cedar, ceramic plinth, wrapped parcels and reactive fairy lights.
    r(ink, 181, 111, 54, 5);
    r('#e6aa6c', 182, 111, 52, 2);
    r('#833d3b', 204, 97, 9, 14);
    for (let i = 0; i < 3; i++) {
      const y = 107 - i * 8,
        w = 23 - i * 5;
      for (const [colour, top, lip] of [
        [ink, 0, 2],
        ['#0c4946', 1, 0],
        ['#188568', 2, -4],
        ['#60bf7e', 3, -8],
      ] as const)
        p(colour, 208, y - 17 + top, 208 + w - top, y + lip, 208, y + lip - 2, 208 - w + top, y + lip);
      for (let j = 0; j < 7; j++) {
        const x = 208 + ((j - 3) * (w - 6)) / 3,
          v = y - 6 + 2 * Math.sin(j / 2);
        if (j < 6) stroke(g, honey, [x, v], [x + (w - 6) / 3, y - 6 + 2 * Math.sin((j + 1) / 2)], 1);
        const lit = active || Math.floor(tick / 4 + i + j) % 4 === 0;
        if (lit) disk(g, '#ffdb6a59', x, v, 4);
        r(lit ? '#fffada' : (i + j) % 2 ? '#fd5b59' : '#ffc758', x - 1, v - 1, 2, 3);
      }
    }
    for (const [x, y, c] of [
      [186, 102, '#ce3547'],
      [196, 105, '#298490'],
      [219, 100, '#ba2044'],
    ] as const) {
      r(ink, x, y, 12, 11);
      r(c, x + 1, y + 1, 10, 110 - y);
      r(honey, x, y + 1, 12, 2);
      r(cream, x + 5, y, 2, 111 - y);
      r(cream, x + 3, y - 2, 2, 2);
      r(cream, x + 7, y - 2, 2, 2);
    }
    disk(g, active ? '#ffb335aa' : '#ffd77155', 208, 77, active ? 12 : 7);
    p('#ffc446', 208, 69, 210, 75, 216, 75, 211, 79, 213, 85, 208, 82, 203, 85, 205, 79, 200, 75, 206, 75);
    r(cream, 207, 73, 2, 8);
    r(cream, 204, 76, 8, 2);
    if (active)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + tick * 0.025,
          d = 10 + ((tick + i * 4) % 16);
        const x = 208 + Math.cos(a) * d,
          y = 84 + Math.sin(a) * d;
        r(cream, x - 2, y, 5);
        r(cream, x, y - 2, 1, 5);
      }
    return;
  }
  if (wall === 'reef') {
    r(ink, 181, 79, 54, 36);
    r('#284364', 183, 81, 50, 31);
    r('#0a495f', 184, 84, 48, 25);
    r('#10798b', 184, 84, 48, 14);
    r('#2fb9bd', 184, 84, 48, 7);
    r('#b4fff5', 184, 84, 48, 2);
    for (let i = 0; i < 9; i++) {
      r(i % 2 ? mint : '#65cac6', 185 + i * 5, 86 + Math.sin(i + tick / 4) * 1.4, 4);
      r(i % 2 ? oak : honey, 184 + i * 5, 108 - (i % 3), 6, 2 + (i % 3));
    }
    for (const x of [186, 189, 192, 224, 228]) {
      const y = 94 + (x % 7) * 1.4;
      p('#29bb96', x - 1, 108, x - 2, y + 4, x + Math.cos(tick / 5) * 2, y, x + 1, 108);
      r('#c8f28f', x - 1, y + 2, 1, 5);
    }
    for (let i = 0; i < 7; i++) {
      const d = (tick + 5 * i) % 18;
      r('#bafff1', 189 + (i % 3) * 17 + Math.cos((tick + i) / 3), 104 - d, 1 + (i % 2), 1 + (i % 2));
    }
    for (const i of [0, 1]) {
      const u = tick / 11 + i * 3;
      const x = Math.round(active ? 195 + i * 7 + Math.sin(u) * 2 : 208 + 12 * Math.sin(u)),
        y = Math.round(92 + 8 * i + Math.cos(u * 2) * 2);
      g.save();
      g.translate(x, y);
      g.scale(!active && Math.cos(u) > 0 ? -1 : 1, 1);
      const c = i ? '#ffb433' : '#ff6634';
      p(c, 3, 0, 8, -3, 7, tick % 3 ? 3 : 2);
      r(c, -5, -1, 10, 3);
      r(cream, -3, -2, 6, 5);
      r(c, -4, -2, 3, 4);
      r(c, 1, -1, 2, 2);
      r(ink, -4, -1, 1, 2);
      g.restore();
    }
    r('#aafff579', 185, 85, 2, 16);
    r('#aafff579', 230, 85, 1, 21);
    r(oak, 182, 111, 52, 2);
    r(honey, 182, 111, 51);
    if (active) {
      const y = 77 - (tick % 4);
      r('#ff92ab', 191, y, 3, 2);
      r('#ff92ab', 195, y, 3, 2);
      r('#ff92ab', 192, y + 2, 5, 2);
      r('#ff92ab', 194, y + 4, 1);
    }
    return;
  }
  if (wall === 'bonsai') {
    r(ink, 188, 110, 43, 4);
    r(oak, 189, 110, 41);
    p(ink, 197, 101, 223, 101, 219, 111, 201, 111);
    r('#338591', 200, 103, 20, 5);
    r(mint, 198, 102, 24);
    stroke(g, timber, [210, 102], [205, 97], 4);
    stroke(g, timber, [205, 97], [212, 90], 3);
    stroke(g, timber, [210, 99], [219, 96], 2);
    for (const [x, y, w] of [
      [207, 89, 9],
      [216, 93, 11],
      [202, 96, 10],
      [211, 86, 6],
    ]) {
      r(ink, x - w, y + 1, w * 2, 5);
      r('#186465', x - w, y, w * 2, 4);
      r('#5fbb86', x - w + 2, y - 2, 2 * w - 4, 4);
      r('#bfd985', x - w + 3, y - 2, w, 2);
    }
    r('#d7ed9e', 213 + Math.sin(tick / 2) * 4, 91 + (tick % 10), 2, 1);
    return;
  }
  r(ink, 182, 80, 53, 36);
  r(oak, 184, 81, 49, 33);
  r('#342639', 185, 84, 47, 28);
  r(honey, 184, 82, 49, 1);
  r('#72444a', 185, 109, 47, 2);
  r(honey, 185, 109, 47);
  for (const x of [193, 208, 223]) {
    r(cream, x - 3, 85, 6);
    p('#ffb86224', x - 3, 86, x + 3, 86, x + 7, 109, x - 7, 109);
    const a = awards[x === 208 ? 0 : x === 193 ? 1 : 2];
    if (!a) {
      r('#e0984e', x - 4, 106, 9, 2);
      r('#825346', x - 2, 105, 5);
      continue;
    }
    if (a.personal?.kind === 'cup') {
      r(honey, x - 7, 93, 14, 6);
      r('#703c38', x - 6, 94, 12, 4);
      p('#ffb042', x - 5, 91, x + 6, 91, x + 4, 100, x, 102, x - 4, 100);
      r(cream, x - 4, 92, 3, 6);
      r(honey, x - 1, 101, 3, 5);
      r('#ffdc79', x - 5, 105, 11, 2);
    } else {
      p('#ed634e', x - 6, 89, x + 6, 89, x + 2, 100, x - 2, 100);
      p('#2c3347', x - 2, 89, x + 3, 89, x, 97);
      disk(g, honey, x, 101, 5);
      disk(g, '#bb5836', x, 101, 4);
      disk(g, '#ffdc82', x, 100, 3);
    }
  }
  r('#99f8ff1a', 185, 86, 47, 23);
  p('#fffdda24', 188, 86, 192, 86, 209, 109, 205, 109);
  if (awards.length && tick % 36 < 5) {
    r(cream, 190, 92, 7);
    r(cream, 193, 89, 1, 7);
  }
}
export function corner(g: Brush, item: Retreat['Lounge'], tick: number, active = false) {
  const { rect: r, poly: p } = paintTools(g);
  if (item === 'embers') return;
  r('#080e21a8', 167, 145, 57, 6);
  for (const x of [172, 212]) {
    r(ink, x, 127, 5, 20);
    r(oak, x + 1, 132, 2, 14);
  }
  if (item === 'chaise') {
    // Brass reading lamp, scalloped ivory upholstery and jade velvet cushions.
    r(ink, 167, 104, 4, 37);
    r('#df935d', 168, 104, 2, 37);
    r(ink, 160, 141, 18, 4);
    r(honey, 161, 141, 16, 2);
    disk(g, active ? '#ffcd6a66' : '#ffca692a', 169, 113, active ? 19 : 11);
    p(ink, 162, 100, 176, 100, 180, 114, 158, 114);
    p('#ffc477', 163, 102, 175, 102, 178, 112, 160, 112);
    p(cream, 166, 102, 172, 102, 174, 112, 164, 112);
    r('#fff0b1', 160, 112, 18, 2);
    if (active) p('#ffda7844', 161, 114, 177, 114, 200, 143, 150, 143);
    for (const x of [185, 197, 209]) {
      disk(g, ink, x, 124, 9);
      r(ink, x - 9, 124, 18, 14);
      disk(g, '#fff2cb', x, 124, 7);
      r('#ecc8a4', x - 7, 124, 14, 10);
      r('#ac7469', x, 125, 2, 2);
      r('#fff6d6', x, 127, 2, 1);
    }
    r(ink, 169, 132, 57, 11);
    r('#bc8270', 171, 133, 53, 7);
    r('#ffe2c0', 175, 132, 43, 6);
    r('#fff9dd', 176, 132, 42, 2);
    r(honey, 170, 141, 54);
    for (const x of [170, 216]) {
      r(ink, x, 126, 10, 15);
      r('#c78b70', x + 1, 128, 8, 12);
      r('#fff2d8', x + 1, 127, 8, 6);
      r('#edc59b', x + 2, 130, 6, 4);
    }
    for (const x of [180, 212]) {
      p('#134051', x - 6, 124, x + 3, 122, x + 6, 131, x - 3, 133);
      p('#1e887b', x - 5, 125, x + 2, 123, x + 4, 130, x - 3, 131);
      r(cream, x - 2, 126, 4, 1);
      r(honey, x, 125, 1, 4);
    }
    return;
  }
  if (item === 'berry') {
    // Mochi peeks over the counter and blinks. The cup leaves the tray during a sip.
    const rose = '#dc5676',
      pink = '#ff9ba2',
      white = '#fff2d9';
    r(ink, 164, 120, 64, 26);
    r('#95355a', 166, 124, 60, 20);
    r(rose, 167, 125, 58, 17);
    for (let i = 0; i < 9; i++) r(pink, 168 + 6 * i, 130, 3, 11);
    r(ink, 162, 119, 68, 8);
    r(white, 163, 120, 66, 4);
    r(honey, 164, 124, 64, 2);
    r(ink, 186, 128, 19, 14);
    r(white, 187, 129, 17, 12);
    r(rose, 190, 132, 5, 4);
    r(rose, 196, 132, 5, 4);
    r(rose, 192, 135, 7, 3);
    r(rose, 194, 138, 3);
    const h = active ? -2 : tick % 24 === 1 ? 1 : 0;
    g.save();
    g.translate(215, 112 + h);
    for (const s of [-1, 1]) {
      g.save();
      g.scale(s, 1);
      p(ink, 2, -5, 9, -12, 10, 3, 0, 3);
      p(white, 3, -4, 8, -9, 8, 2, 0, 2);
      p(pink, 5, -4, 7, -7, 7, -3);
      g.restore();
    }
    r(ink, -11, -4, 22, 11);
    r(white, -10, -4, 20, 9);
    r(white, -8, -6, 16, 13);
    r('#f09b4f', -8, -6, 6, 3);
    r('#574056', 4, -6, 4, 3);
    for (const x of [-6, 4]) {
      r(ink, x, tick % 25 === 2 || active ? 0 : -2, 2, tick % 25 === 2 || active ? 1 : 3);
      r(pink, x - 1, 2, 4);
      r(white, x - 2, 6 - h, 6, 3);
    }
    r(timber, -1, 1, 2, 2);
    g.restore();
    r(ink, 168, 110, 12, 9);
    r('#368889', 169, 111, 10, 7);
    r(mint, 170, 112, 3, 6);
    for (const x of [168, 173, 178]) disk(g, x === 173 ? cream : pink, x, 106 + Math.sin(tick / 4 + x), 3);
    if (!active) {
      r(ink, 188, 108, 12, 11);
      r(white, 189, 109, 10, 9);
      r(timber, 190, 109, 8, 2);
      r(rose, 193, 113, 3, 3);
      for (let i = 0; i < 3; i++) {
        const t = (tick + i * 4) % 12;
        r('#fffaf2b3', 192 + Math.sin(t / 2) * 2, 107 - t, 3, 2);
      }
    }
  } else if (item === 'book') {
    r(ink, 168, 102, 52, 35);
    r(ink, 171, 98, 46, 37);
    r('#914048', 171, 104, 46, 29);
    r('#e66a4a', 173, 101, 42, 26);
    r('#ffb36d', 175, 101, 38, 2);
    for (let i = 0; i < 3; i++) {
      r('#ac4545', 179 + 14 * i, 113, 3, 3);
      r(honey, 179 + 14 * i, 113, 2);
    }
    r('#722d40', 171, 122, 46, 10);
    r('#ff9661', 173, 124, 42, 6);
    for (const x of [164, 214]) {
      r(ink, x, 117, 10, 21);
      r('#bf4742', x + 2, 119, 6, 16);
      r(honey, x + 1, 119, 8, 3);
    }
    r(ink, 228, 93, 2, 54);
    r(ink, 222, 145, 13, 2);
    disk(g, '#ffb34c27', 228, 104, 15);
    p('#ffb457', 224, 97, 232, 97, 236, 108, 220, 108);
    r(cream, 222, 106, 13, 2);
    if (!active) {
      r(ink, 182, 121, 19, 7);
      r('#48a68d', 182, 121, 19, 2);
      r(cream, 183, 124, 16, 2);
    }
  } else if (item === 'tea') {
    r(ink, 163, 117, 66, 12);
    r(honey, 164, 118, 64, 3);
    r(oak, 165, 121, 62, 5);
    r(ink, 213, 102, 13, 16);
    r('#50888f', 214, 105, 11, 11);
    r(mint, 215, 105, 3, 10);
    r(cream, 215, 103, 9, 2);
    for (let i = 0; i < 4; i++) {
      const d = (tick + i * 4) % 17;
      r('#fff6dd9c', 219 + 2 * Math.sin(d * 0.56), 102 - d, 3, 2);
    }
    r('#f47f47', 166, 114, 13, 3);
    disk(g, '#f7c772', 170, 111, 3);
    disk(g, '#c66b45', 175, 112, 3);
    if (!active) {
      r(ink, 190, 108, 11, 10);
      r('#f8f2df', 191, 109, 9, 8);
      r(timber, 192, 109, 7, 2);
    }
  } else {
    if (active) {
      r(ink, 161, 116, 66, 12);
      r('#545575', 163, 118, 62, 6);
    } else {
      r(ink, 161, 103, 66, 22);
      r('#425077', 163, 105, 62, 16);
      r('#20233d', 164, 106, 60, 6);
      r(mint, 189, 107, 10, 4);
      for (let j = 0; j < 7; j++)
        r(j % 2 ? mint : honey, 169 + j * 2, 110 - ((tick + j) % 4), 1, 1 + ((tick + j) % 4));
      for (let x = 165; x < 223; x += 3) {
        r(cream, x, 113, 2, 6);
        if (x % 7 > 1) r(ink, x + 2, 113, 2, 3);
      }
      for (let j = 0; j < 3; j++) r('#ff6357', 206 + 5 * j, 107, 3, 3);
    }
    if (active)
      for (let j = 0; j < 3; j++) {
        const k = (tick + j * 9) % 23;
        const x = 220 + 4 * Math.sin(k * 0.35);
        r(mint, x, 99 - k, 3, 2);
        r(cream, x + 3, 94 - k, 1, 7);
        r(cream, x + 3, 94 - k, 3);
      }
  }
}
export function decking(g: Brush, item: Retreat['Deck']) {
  if (item === 'pier') return;
  const { rect: r, poly: p } = paintTools(g);
  if (item === 'slate') {
    for (let j = 0; j < 4; j++) {
      r('#202038', 0, 136 + j * 9, 240, 9);
      for (let x = j % 2 ? -12 : 0; x < 240; x += 31) {
        r('#43496a', x, 137 + j * 9, 30, 8);
        r('#717e99', x, 137 + j * 9, 30);
        r('#59617d', x + 3, 140 + j * 9, 11, 1);
      }
    }
  } else {
    p(ink, 32, 138, 206, 138, 220, 166, 18, 166);
    p('#355b56', 33, 139, 205, 139, 218, 164, 20, 164);
    for (let j = 0; j < 11; j++) {
      r(j % 2 ? '#d59d60' : '#dca868', 39 - j, 141 + 2 * j, 160 + j * 2, 2);
      r('#ffc679', 39 - j, 141 + 2 * j, 160 + j * 2);
    }
    for (const x of [88, 150]) r('#715449', x, 141, 2, 22);
  }
}

export function atmosphere(g: Brush, sky: Retreat['Sky'], tick: number, h: number, overhead = false) {
  const { rect: r } = paintTools(g);
  if (sky === 'polar') {
    for (let x = 0; x < 240; x += 2) {
      const v = Math.sin((x + tick) * 0.04);
      const y = (overhead ? h * 0.5 : 15) + v * 8 + Math.sin(x * 0.09) * 3;
      for (let i = 0; i < 7; i++)
        r(
          ['#70ffd950', '#4adbd739', '#8bf9dc29', '#71e4dd20', '#4cbfde1c', '#b793f71c', '#cc82f917'][i],
          x,
          y - 3 * i,
          2,
          3
        );
      if (x % 14 === 0) r('#8afdd938', x, y - 14, 1, 13);
    }
  }
  for (const side of [0, 1]) {
    g.save();
    if (side) {
      g.translate(240, 0);
      g.scale(-1, 1);
    }
    const pink = sky === 'bloom';
    const palette = pink
      ? ['#312139', '#71365b', '#bd5880', '#ef8a99', '#ffbfba']
      : ['#091728', '#132843', '#1e4753', '#306264', '#528278'];
    const span = overhead ? 76 : 38;
    for (let i = 0; i < 5; i++) stroke(g, '#101b2c', [0, 4 + i * 5], [span - i * 10, 0], 3);
    for (let j = 0; j < 58; j++) {
      const x = (j * 29 + side * 11) % span,
        y = Math.floor(((j * 17) % 24) * (1 - x / span)) + (overhead ? 3 : 0) + Math.sin(x * 0.4) * 3;
      if (!overhead && x > 25 && j % 3 === 0) continue;
      const w = (j % 7) + 4;
      r(palette[0], x - w, y, w + 4, 7);
      r(palette[1], x - w, y, w + 4, 5);
      r(palette[2], x - w + 1, y - 1, w, 3);
      r(palette[3], x - w + 2, y - 2, w - 1, 2);
      if (j % 2) r(palette[4], x - w, y - 2, 2, 1);
    }
    if (overhead && h > 50)
      for (const x of [18, 52]) {
        const y = 33 + (x === 18 ? 13 : 0);
        r(ink, x, 4, 1, y);
        disk(g, '#ffc2761c', x, y, 13);
        r(ink, x - 4, y - 7, 9, 15);
        r(pink ? '#f35853' : '#f79643', x - 5, y - 5, 11, 11);
        r('#ffce72', x - 3, y - 5, 7, 11);
        r(cream, x - 1, y - 5, 3, 11);
        r(honey, x, y + 8, 1, 4);
      }
    g.restore();
  }
  if (!overhead && sky === 'bloom')
    for (let i = 0; i < 19; i++) {
      const y = (i * 29 + tick * 1.3) % 159;
      r(
        i % 2 ? '#ffc7ce' : '#ff96b1',
        (i * 49 + y * 0.45 + 9 * Math.sin(y / 10 + i)) % 240,
        y,
        2 + ((tick + i) % 3),
        2
      );
    }
}
