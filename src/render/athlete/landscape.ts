// Original pixel scenery. Paint once per screen at the logical resolution.
import { Rng } from '../../core/rng';
export type Brush = CanvasRenderingContext2D;

export function paintTools(ctx: Brush, density = 1) {
  const rect = (c: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = c;
    ctx.fillRect(
      Math.round(x * density) / density,
      Math.round(y * density) / density,
      Math.round(w * density) / density,
      Math.round(h * density) / density
    );
  };
  // Integer scanlines avoid edge blending in the atlas and on phone displays.
  function poly(c: string, ...points: number[]) {
    if (density !== 1) points = points.map((n) => n * density);
    const ys = points.filter((_, i) => i % 2).map(Math.round);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const xs: number[] = [];
      for (let i = 0; i < ys.length; i++) {
        const j = (i + 1) % ys.length;
        if (ys[i] > y === ys[j] > y) continue;
        xs.push(
          Math.round(points[i * 2] + ((points[j * 2] - points[i * 2]) * (y - ys[i])) / (ys[j] - ys[i]))
        );
      }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 2)
        rect(c, xs[i - 1] / density, y / density, (xs[i] - xs[i - 1]) / density, 1 / density);
    }
  }
  return { rect, poly };
}

export function landscape(ctx: Brush, memories = 0, camp = false, lakeshore = false) {
  const { rect: r, poly: p } = paintTools(ctx);
  const random = new Rng(613);
  const n = (limit: number) => Math.floor(random.next() * limit);
  const sky = ['#344672', '#535c8b', '#8475a1', '#bd8191', '#ea9782', '#ffb478', '#ffd283'];
  const shadow = '#142037';
  for (let y = 0; y < 89; y++) {
    r(sky[Math.min(6, Math.floor(y / 12))], 0, y, 240);
    for (let i = 0; i < 7; i++) r(sky[Math.min(6, Math.floor((y + 3) / 12))], n(240), y, 2 + n(18));
  }
  for (let i = 0; i < 43; i++) r('#ffe0aa', n(240), n(33));
  for (let y = -15; y <= 15; y++) {
    const span = Math.round(Math.sqrt(234 - y * y));
    r('#fff1ae', 164 - span, 48 + y, span * 2);
  }
  for (let i = 0; i < 17; i++) {
    const x = n(240),
      y = 21 + n(36);
    r('#ffbf89', x - 16, y, 35);
    r('#e69291', x - 13, y - 2, 24, 2);
    r('#e69291', x - 6, y - 4, n(12) + 3, 2);
  }
  // Light from the right picks out the top edge of each summit.
  for (const [x, y, w] of [
    [12, 28, 70],
    [73, 43, 57],
    [113, 60, 39],
    [210, 33, 63],
  ]) {
    p('#716487', x - w, 95, x, y, x + w, 95);
    p('#a06e86', x, y, x + w, 95, x + 8, 86, x + 11, y + 25, x - 1, y + 14);
    p(
      '#ffcb98',
      x - 15,
      y + 15,
      x,
      y,
      x + 19,
      y + 17,
      x + 11,
      y + 13,
      x + 8,
      y + 15,
      x,
      y + 5,
      x - 2,
      y + 10,
      x - 5,
      y + 9
    );
    p('#56537a', x - w, 95, x - 4, y + 16, x - 15, y + 41, x + 1, y + 30, x - 3, 95);
  }
  function pine(x: number, ground: number, h: number, c: string, lit: string) {
    r(c, x - 1, ground - h, 2, h);
    for (let i = 2; i < h * 0.92; i++) {
      const w = Math.floor(i * 0.205 * (0.8 + 0.25 * Math.sin((i * 24) / h))) + n(2);
      r(c, x - w, ground - h + i, 2 * w + 1);
      if (i % 3 === 0) r(lit, x - w, ground - h + i, Math.ceil(0.6 * w));
    }
  }
  for (let i = 0; i < 240; i += 3) pine(i, 91, 5 + n(9) + Math.abs(120 - i) / 6, '#414971', '#62547a');
  r('#387186', 0, 91, 240, 49);
  for (let i = 0; i < 500; i++) {
    const x = n(240),
      y = n(46);
    r(
      Math.abs(x - 164) < 7 + y * 0.46
        ? ['#ffbd7f', '#ffc994', '#df957f'][n(3)]
        : ['#559699', '#63a1a2', '#466384'][n(3)],
      x,
      91 + y,
      2 + n(10)
    );
  }
  for (const x of [0, 240]) {
    ctx.save();
    ctx.translate(x, 0);
    if (x) ctx.scale(-1, 1);
    p('#263951', 0, 79, 48, 102, 84, 107, 0, 107);
    for (let i = 0; i < 60; i += 4) pine(i, 103, 12 + n(20) + (60 - i) / 2, '#243951', '#39516b');
    for (let i = 0; i < 5; i++) pine(i * 8, 136, 84 + n(52) - 12 * i, shadow, '#284658');
    ctx.restore();
  }
  if (lakeshore) return;
  // A canvas shelter, with an illuminated ridge and a dark open flap.
  p(shadow, 21, 137, 44, 96, 73, 99, 94, 138);
  p('#9f4c41', 24, 135, 45, 98, 72, 101, 91, 135);
  p('#ed814c', 46, 98, 72, 101, 90, 134, 69, 130);
  p('#ffbc6b', 46, 98, 73, 101, 76, 106, 50, 102);
  p('#432d40', 29, 134, 45, 103, 54, 134);
  p('#ffb862', 24, 134, 45, 98, 38, 125);
  r('#ffda82', 41, 125, 4, 6);
  r('#22273c', 0, 135, 240, 35);
  for (let y = 138; y < 170; y += 8) {
    r('#824a47', 0, y, 240, 7);
    r('#c17755', 0, y, 240);
    for (let i = 0; i < 32; i++) r(i % 2 ? '#a25a48' : '#623a40', n(240), y + n(5) + 1, 1 + n(14));
    for (let x = n(70); x < 240; x += 70) r('#3d2939', x, y, 1, 7);
  }
  if (camp) return;
  for (let i = 0; i < 3; i++) {
    const x = 182 + i * 10;
    r(shadow, x, 112, 2, 26);
    if (memories > i) {
      p(['#ff914a', '#70dfca', '#ffdf70'][i], x + 2, 112, x + 17, 116, x + 2, 120);
    }
  }
  // Water bottle and a sports bag on the jetty.
  r(shadow, 169, 132, 19, 14);
  r('#c26349', 171, 134, 15, 10);
  r('#f1a85b', 171, 135, 15, 2);
  r(shadow, 175, 130, 8, 3);
  r(shadow, 191, 131, 6, 15);
  r('#6ed4bf', 192, 133, 4, 11);
  r('#ffe9bb', 192, 129, 4, 2);
  for (const x of [0, 240]) {
    ctx.save();
    ctx.translate(x, 0);
    if (x) ctx.scale(-1, 1);
    for (let i = 0; i < 38; i++) {
      const l = n(60),
        h = n(14) + 1;
      p('#172737', l, 170, l - 4, 170 - h, l + 6, 170);
    }
    ctx.restore();
  }
}
