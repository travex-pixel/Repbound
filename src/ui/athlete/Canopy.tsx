import { useEffect, useRef } from 'react';
import { atmosphere } from '../../render/athlete/retreat';
import type { Retreat } from '../../core/character/retreat';
import { Rng } from '../../core/rng';
import { paintTools } from '../../render/athlete/landscape';

// Draw up from the horizon at the same pixel pitch as the 240-wide camp. The
// canvas is purely decorative and redraws only when the available sky changes.
export function Canopy({
  night,
  sky: theme,
  motion = false,
}: {
  night: boolean;
  motion?: boolean;
  sky?: Retreat['Sky'];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let clock = 0;
    const observer = new ResizeObserver(([entry]) => {
      window.clearInterval(clock);
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const h = Math.min(480, Math.ceil((height * 240) / width));
      canvas.height = h;
      const g = canvas.getContext('2d')!;
      const { rect: r } = paintTools(g);
      const random = new Rng(294);
      const n = (limit: number) => Math.floor(random.next() * limit);
      const sky = night
        ? ['#091327', '#111d39', '#162443', '#1d2b4e', '#25335a']
        : ['#0e1830', '#172544', '#223459', '#2c406b', '#344672'];
      for (let y = 0; y < h; y++) {
        const band = Math.max(0, 4 - Math.floor((h - y) / Math.min(h / 4.7 + 2, 24)));
        r(sky[band], 0, y, 240);
        for (let j = 0; j < 3; j++) r('#061c340d', n(240), y, 2 + n(18));
      }
      for (let i = 0; i < h; i++) {
        const x = n(240),
          y = n(h);
        if (i % 17 === 0) {
          r('#ffe0c890', x - 1, y, 3);
          r('#ffe0c890', x, y - 1, 1, 3);
        }
        r(i % 4 ? '#b2bee2' : '#fff4cc', x, y);
      }
      if (h > 41) {
        for (let i = 0; i < 25; i++)
          r(i < 6 ? '#ffdfbb' : i < 14 ? '#f3beab99' : '#ffcb9844', 84 + i, h - 14 - Math.floor(i * 0.56), 2);
        r('#fff2c2', 84, h - 15, 1, 3);
        r('#fff2c2', 83, h - 14, 3);
      }
      // Warm festoon lamps and the edge of the pine canopy.
      if (h > 23) {
        for (let x = 0; x < 240; x++) {
          const y = Math.floor(2 + Math.min(h * 0.35, 18) * Math.sin((x * Math.PI) / 240));
          r('#0a1120', x, y);
          if (x % 23 === 5) {
            r('#141e32', x - 1, y, 3, 3);
            r('#ffb35822', x - 5, y, 11, 8);
            r('#ffb35833', x - 3, y + 1, 7, 6);
            r('#ff9b50', x - 1, y + 2, 3, 4);
            r('#fff9b6', x - 1, y + 2, 3, 2);
            r('#fff9b6', x, y + 4);
          }
        }
        for (const side of [0, 1]) {
          for (let i = 0; i < 42; i++) {
            const length = n(9) + (41 - i) * 0.49;
            const x = side ? 239 - i : i;
            r('#132341', x, 0, 1, length + 2);
            r('#091629', x, 0, 1, length);
          }
        }
      }
      if (theme) atmosphere(g, theme, 0, h, true);
      if (theme && h >= 76) {
        const cable = (x: number) => Math.round(h * 0.34 + Math.sin(x * 0.013) * 0.155 * h + 0.09 * x);
        for (let x = 0; x < 240; x++) {
          r('#10142b', x, cable(x), 1, 2);
          r('#7a6687', x, cable(x));
        }
        const still = document.createElement('canvas');
        still.width = 240;
        still.height = h;
        still.getContext('2d')!.drawImage(canvas, 0, 0);
        let pos = 21;
        function car() {
          if (document.hidden) return;
          g.drawImage(still, 0, 0);
          const x = pos - 14,
            y = cable(x);
          r('#0c1322', x - 3, y, 7, 3);
          r('#131632', x - 1, y + 2, 3, 6);
          r('#172039', x - 10, y + 7, 21, 15);
          r('#11152d', x - 8, y + 6, 17, 18);
          r('#c54a4c', x - 9, y + 8, 19, 14);
          r('#ff9960', x - 9, y + 8, 19, 2);
          for (let i = -7; i < 9; i += 5) {
            r('#432642', x + i, y + 11, 4, 7);
            r('#ffda8c', x + i, y + 11, 4, 6);
          }
          r('#32283f', x - 2, y + 14, 3, 3);
          r('#482541', x - 3, y + 16, 5, 2);
          r('#ffb056', x - 7, y + 19, 15);
          r('#fffed2', x + 8, y + 18, 2, 2);
          pos = (pos + 1) % 270;
        }
        car();
        if (motion) clock = window.setInterval(car, 160);
      }
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      window.clearInterval(clock);
    };
  }, [night, theme, motion]);
  return <canvas ref={ref} className="lake-canopy" aria-hidden width={240} height={1} />;
}
