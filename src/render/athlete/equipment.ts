import { paintTools, type Brush } from './landscape';

type Point = [number, number];
const ink = '#101328',
  ivory = '#fff3d6';

// Local axes follow the grip and the centre of the face. Draw solid scanlines
// instead of rotating a bitmap so the edge guard stays crisp through the swing.
export function paddle(g: Brush, start: Point, face: Point) {
  const [x, y] = start;
  const dx = face[0] - x,
    dy = face[1] - y;
  const length = Math.max(1, Math.hypot(dx, dy));
  const u = dx / length,
    v = dy / length;
  const { poly } = paintTools(g, Math.abs(g.getTransform().a) >= 2 ? 2 : 1);
  function panel(c: string, ...coords: number[]) {
    const xy: number[] = [];
    for (let i = 0; i < coords.length; i += 2) {
      xy.push(x + u * coords[i] - v * coords[i + 1], y + v * coords[i] + u * coords[i + 1]);
    }
    poly(c, ...xy);
  }
  const collar = length - 8;
  panel(ink, -3, -2.3, collar + 2, -2.3, collar + 2, 2.3, -3, 2.3);
  panel(ivory, -2, -1.4, collar, -1.4, collar, 1.4, -2, 1.4);
  for (let k = 0; k < collar - 1; k += 2) panel('#79849c', k - 1, -1.4, k, -1.4, k + 1.5, 1.4, k + 0.5, 1.4);
  panel('#ff6555', collar - 2, -2, collar, -2, collar, 2, collar - 2, 2);

  function shell(c: string, inset: number) {
    const w = 7.7 - inset,
      t = length + 10 - inset;
    panel(
      c,
      length - 9 + inset,
      -2,
      length - 5 + inset,
      -w + 1,
      length - 3,
      -w,
      t - 3,
      -w,
      t - 1,
      -w + 0.8,
      t,
      -w + 2.8,
      t,
      w - 2.8,
      t - 1,
      w - 0.8,
      t - 3,
      w,
      length - 3,
      w,
      length - 5 + inset,
      w - 1,
      length - 9 + inset,
      2
    );
  }
  shell(ink, 0);
  shell('#ff704c', 0.65);
  shell('#22263e', 2.05);
  panel('#484660', length - 6, -2, length - 3, -5.8, length + 6, -5.8, length + 8, -4, length + 2, -3);
  panel('#141a2d', length - 4, 1, length + 7, -2, length + 8, 3, length + 6, 5.8, length - 2, 5.8);
  // Coral fins, a bright rail and a small white court mark.
  for (const s of [-1, 1]) {
    panel('#ff594e', length - 6, 0, length - 3, 5 * s, length + 4, 5.9 * s, length - 1, 3.6 * s);
    panel('#ffa178', length - 1, 2 * s, length + 6, 5.6 * s, length + 7, 4.3 * s);
  }
  panel(ivory, length + 3, -1.5, length + 4, -1.5, length + 4, 1.5, length + 3, 1.5);
  panel(ivory, length + 5, -1, length + 6, -1, length + 6, 1, length + 5, 1);
  panel('#ffdcba', length - 3, -7, length + 6, -7, length + 7, -6, length - 2, -6);
}

// Each texel is evaluated on the visible hemisphere. The channels and
// ivory inserts turn together while the lighting stays in world space.
export function basketball(g: Brush, x: number, y: number, spin = 0) {
  const cream = ['#fff9db', '#ffe6ae', '#e5a16b', '#aa5641'];
  const leather = ['#ff9c45', '#f77825', '#d74b18', '#97321b'];
  const step = Math.abs(g.getTransform().a) >= 2 ? 0.5 : 1;
  const { rect } = paintTools(g, 1 / step);
  const a = spin - 0.36,
    c = Math.cos(a),
    s = Math.sin(a);
  for (let j = -10; j < 10; j += step) {
    let start = -10,
      previous = '';
    for (let i = -10; i <= 10; i += step) {
      const px = (i + step / 2) / 9,
        py = (j + step / 2) / 9;
      const d = px * px + py * py;
      let colour = '';
      if (d < 1.19) colour = ink;
      if (d < 1) {
        const z = Math.sqrt(1 - d);
        const u = px * c + py * s,
          v = -px * s + py * c;
        const bend = Math.abs(u) - 0.45 * z;
        const arch = Math.abs(u) - 1.12 * z;
        const seam = Math.min(Math.abs(u), Math.abs(v + 0.11 * z), Math.abs(bend), Math.abs(arch));
        const light = 0.72 * z - 0.42 * px - 0.53 * py;
        const panel = bend > 0 && arch < 0;
        const k = light > 0.91 ? 0 : light > 0.63 ? 1 : light > 0.24 ? 2 : 3;
        colour = seam < (step === 1 ? 0.065 : 0.055) ? '#431e27' : panel ? cream[k] : leather[k];
        if (d > 0.81 && py < -0.45) colour = '#ffc473';
      }
      if (colour !== previous) {
        if (previous) rect(previous, x + start, y + j, i - start, step);
        previous = colour;
        start = i;
      }
    }
  }
}

// The face and edge views use the same bumper colours. Plates are
// illustrative equipment, independent of any weight recorded in the log.
export function bumper(g: Brush, [cx, cy]: Point, near: boolean) {
  const { rect: r } = paintTools(g, 2);
  const radius = near ? 12 : 11;
  const x = Math.round(cx * 2) / 2,
    y = Math.round(cy * 2) / 2;
  function ellipse(c: string, dx: number, dy: number, w: number, h: number) {
    for (let j = -h; j < h; j += 0.5) {
      const half = Math.sqrt(1 - ((j + 0.25) / h) ** 2) * w;
      r(c, x + dx - half, y + dy + j, 2 * half, 0.5);
    }
  }
  const dir = near ? 1 : -1;
  ellipse(ink, -dir * 3, -dir, radius * 0.88, radius);
  ellipse('#701c37', -dir * 2, -dir * 0.5, radius * 0.83, radius - 1);
  r(near ? '#ff9868' : '#bf3048', x - dir * 3 - 3, y - radius + 1, 6, 1.5);
  ellipse(ink, 0, 0, radius * 0.88, radius);
  ellipse(near ? '#ff5143' : '#a92c41', 0, 0, radius * 0.88 - 1, radius - 1);
  ellipse(near ? '#b41936' : '#7b1b35', 0, 1, radius * 0.88 - 1.5, radius - 2);
  ellipse(near ? '#e62a38' : '#92253b', 0, 0, radius * 0.88 - 2.5, radius - 3);
  // Fine registration marks remain legible at phone resolution.
  for (const sign of [-1, 1]) {
    for (let k = -2; k <= 2; k++) {
      r(near ? ivory : '#ffae90', x + k * 1.5 - 0.5, y + sign * (radius - 4 - k * k * 0.23) - 0.5, 1, 1.5);
    }
    r(near ? ivory : '#ffae90', x + sign * 7 - 0.5, y - 1, 1, 2);
  }
  ellipse(ink, 0, 0, 5, 5.5);
  ellipse('#9daec5', 0, 0, 4, 4.5);
  ellipse('#37415b', 0, 0.75, 3.5, 3.5);
  ellipse('#f3fbff', 0, -1, 3, 2.5);
  ellipse(ink, 0, 0, 2, 2);
  if (near) {
    r(ink, x + 1, y - 1.5, 6, 5);
    r('#8297b0', x + 1, y - 0.5, 5, 3);
    r('#e9faff', x + 1, y - 0.5, 5, 1);
    ellipse(ink, 7, 1.5, 2.3, 2.8);
    ellipse('#fa3947', 7, 1.5, 1.25, 1.6);
  }
}

export function barbell(g: Brush, grip: number, y: number) {
  const { rect: r } = paintTools(g, 2);
  const edge = Math.max(35, grip + 9);
  const end = edge + 14;
  r(ink, -end, y - 2, end * 2, 4);
  r('#a4bbd1', -edge, y - 1, 2 * edge, 2);
  r('#f9fcff', -edge, y - 1, edge * 2, 0.75);
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    for (let k = 7; k < edge - 4; k += 2) r('#647696', k, y, 0.75, 1);
    r(ink, edge - 6, y - 1.5, 1, 3);
    r(ink, edge - 2, y - 3.5, 16, 7);
    r('#899ab4', edge - 1, y - 2.5, 14, 5);
    r('#ebf8ff', edge - 1, y - 2, 13, 1.5);
    r('#ff4553', end - 2, y - 2, 1, 4);
    r(ink, edge - 2, y - 5, 3, 10);
    r('#d4e5ef', edge - 1, y - 4, 1.5, 8);
    const plate = (offset: number, hi: string, body: string, shadow: string) => {
      const x = edge + offset;
      r(ink, x, y - 12, 5, 24);
      r(ink, x + 1, y - 13, 3, 26);
      r(shadow, x + 0.5, y - 11, 4, 22);
      r(body, x + 0.5, y - 11, 3.5, 17);
      r(body, x + 1, y - 12, 3, 23);
      r(shadow, x + 1, y + 7, 3, 5);
      r(hi, x + 0.5, y - 8, 3.5, 2);
      r(hi, x + 1, y - 12, 3, 0.75);
    };
    plate(0, '#ff9483', '#ec2a3a', '#8a1530');
    plate(5, '#92deff', '#1767d4', '#113880');
    r(ink, edge + 10, y - 4, 1.5, 8);
    g.restore();
  }
}

// Hexagonal free weights use a shorter grip and a flat contact patch.
export function weight(g: Brush, x: number, y: number) {
  const { rect: r, poly: p } = paintTools(g);
  r(ink, x - 15, y - 2, 30, 5);
  r('#98acc0', x - 14, y - 1, 28, 3);
  r('#e5edf8', x - 14, y - 1, 28);
  for (const d of [-1, 1]) {
    g.save();
    g.translate(x, y);
    g.scale(d, 1);
    p(ink, 5, -5, 7, -8, 14, -8, 17, -4, 17, 5, 14, 9, 7, 9, 5, 6);
    p('#485772', 6, -5, 8, -7, 13, -7, 16, -4, 16, 4, 13, 7, 7, 7, 6, 5);
    p('#7989a3', 7, -5, 8, -7, 13, -7, 15, -5);
    p('#252b41', 7, 4, 15, 4, 13, 7, 7, 7);
    r('#c8dae2', 8, -7, 5);
    r('#141732', 10, -4, 1, 9);
    r('#151932', 12, -3, 4, 7);
    r('#ff924b', 13, -2, 2, 5);
    r('#ffdfac', 13, -2, 2, 1);
    g.restore();
  }
}
