import { useRef, useEffect } from 'react';
import { paintTools } from '../../render/athlete/landscape';
import { Rng } from '../../core/rng';

// A rooftop track on the opposite shore. Single static paint beneath the rig.
export function Skylight() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    const { rect: r, poly: p } = paintTools(g);
    const rng = new Rng(91),
      n = (limit: number) => Math.floor(rng.next() * limit);
    const sky = ['#121e39', '#212c50', '#343860', '#524370', '#815472', '#b76869', '#ef825c', '#fcaf62'];
    sky.forEach((c, i) => {
      r(c, 0, i * 17, 180, 17);
      for (let j = 0; j < 12; j++) r(c, n(180), i * 17 - n(4), n(18) + 1);
    });
    for (let i = 0; i < 75; i++) r(i % 3 ? '#7989ab' : '#ffd9a3', n(180), n(60));
    for (let y = -24; y <= 24; y++) {
      const w = Math.round(Math.sqrt(24 * 24 - y * y));
      r(y < 6 ? '#fff1ac' : '#ffcc80', 40 - w, 90 + y, w * 2);
    }
    for (let i = 0; i < 17; i++) r(i % 2 ? '#ffb77d' : '#e58979', n(122), 85 + n(25), 6 + n(38));
    for (let i = 0; i < 3; i++) {
      const base = ['#604663', '#342e50', '#191f39'][i];
      for (let x = 0; x < 180; ) {
        const w = 5 + n(12),
          y = 109 + i * 14 - n(23);
        r(base, x, y, w, 168 - y);
        r(base, x + 1, y - n(4), 3, 4);
        if (n(4) === 1) r(base, x + 3, y - 10, 1, 10);
        for (let u = x + 2; u < x + w - 1; u += 3)
          for (let v = y + 3; v < 150; v += 5) if (n(6) === 0) r(n(4) ? '#d88a72' : '#ffdf86', u, v, 1, 2);
        x += w;
      }
    }
    for (let x = 0; x < 180; x += 18) r('#111832', x, 135, 2, 34);
    r('#111832', 0, 135, 180, 3);
    r('#ba7263', 0, 135, 180);
    r('#17223b', 0, 166, 180, 54);
    for (let i = -7; i <= 7; i++)
      p('#35405b', 79 + 14 * i, 166, 80 + 14 * i, 166, 82 + 38 * i, 220, 79 + 38 * i, 220);
    for (const y of [168, 174, 185, 206]) r('#344462', 0, y, 180);
    for (let y = -9; y <= 9; y++) {
      const w = Math.round(65 * Math.sqrt(1 - (y / 9) ** 2));
      r(Math.abs(y) > 7 ? '#ffba64' : '#522f46', 79 - w, 204 + y, w * 2);
      r(y < 1 ? '#17213b' : '#28304a', 79 - w * 0.89, 204 + y, w * 1.78);
    }
    r('#15162a', 41, 204, 78, 2);
  }, []);
  return <canvas ref={ref} className="skyline" width="180" height="220" aria-hidden="true" />;
}
