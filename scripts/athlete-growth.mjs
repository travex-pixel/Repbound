// Offline art QA only. Synthetic ledgers never enter a save or the player app.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const dir = process.argv[2] ?? 'test-results/growth';
mkdirSync(dir, { recursive: true });
const code = execFileSync('node_modules/.bin/esbuild', ['--bundle', '--loader=ts'], {
  encoding: 'utf8',
  input: `
import {computeProgress} from './src/core/progression'
import {portrait} from './src/render/athlete/portrait'
Object.assign(window,{computeProgress,portrait})
`,
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('console', (m) => console.log(m.text()));
  await page.addScriptTag({ content: code });
  const data = await page.evaluate(() => {
    const outputs = {},
      metrics = [
        'frame,history,sessions,upperSpan,hipSpan,calfSpan,upperPixels,lowerPixels,changedSilhouettePixels',
      ];
    const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const sizes = canvas(390, 434),
      sg = sizes.getContext('2d');
    sg.fillStyle = '#142039';
    sg.fillRect(0, 0, 390, 434);
    sg.imageSmoothingEnabled = false;
    for (const [f, frame] of ['male', 'female'].entries()) {
      const board = canvas(1080, 2990),
        ctx = board.getContext('2d');
      ctx.fillStyle = '#111c2d';
      ctx.fillRect(0, 0, 1080, 2990);
      ctx.font = 'bold 18px sans-serif';
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#ffad62';
      ctx.fillText(
        'SYNTHETIC   /   ' +
          frame.toUpperCase() +
          '    •    0     /     10     /     30     /     60     /     100     /     200 sessions',
        18,
        30
      );
      for (const [i, title] of [
        'Chest + shoulders',
        'Back + biceps',
        'Recreation',
        'Lower body',
        'Powerlifting',
        'Running',
        'Court',
        'Hybrid',
        'Biceps',
        'Triceps',
        'Quads',
        'Posterior chain',
      ].entries()) {
        const rows = Array.from({ length: 200 }, (_, n) => {
          const date = new Date(Date.UTC(2024, 0, 1 + Math.floor((n * 7) / 3), 12)).toISOString();
          const type = i === 2 ? [5, 6, 12, 13][n % 4] : i === 7 ? [0, 3, 5, 6][n % 4] : i;
          return {
            id: 'w' + n,
            performedAt: date,
            loggedAt: date,
            category:
              type === 12
                ? 'walk'
                : type === 13
                  ? 'mobility'
                  : type === 5
                    ? 'run'
                    : type === 6
                      ? 'sport'
                      : 'strength',
            durationMin: [40, 50, 55][n % 3],
            rpe: 6 + (n % 3),
            source: { kind: 'manual' },
            targets: [
              ['chest', 'shoulders'],
              ['upperBack', 'lats', 'biceps'],
              ['shoulders', 'triceps', 'biceps'],
              ['quads', 'hamstrings', 'glutes', 'calves'],
              undefined,
              undefined,
              undefined,
              undefined,
              ['biceps'],
              ['triceps'],
              ['quads'],
              ['hamstrings', 'glutes'],
            ][type],
            exercises:
              type === 4
                ? ['bench-press', 'deadlift', 'squat'].map((exerciseId) => ({
                    exerciseId,
                    sets: 3,
                    reps: 5,
                    loadKg: 60 + Math.floor(n / 12),
                  }))
                : undefined,
          };
        });
        let base;
        ctx.fillStyle = '#88e4d3';
        ctx.fillText(title, 18, i * 245 + 60);
        for (const [col, n] of [0, 10, 30, 60, 100, 200].entries()) {
          const c = canvas(160, 224),
            g = c.getContext('2d');
          const look = { frame, hairStyle: 1, skinTone: 2, build: 0.5, hairColor: 0, eyeColor: 0, mark: 1 };
          const morph = window.computeProgress(rows.slice(0, n)).morphology;
          g.scale(2, 2);
          window.portrait(g, look, morph, 'idle', 0, false, [1, 9, 11].includes(i));
          const a = g.getImageData(0, 0, 160, 224).data.filter((_, i) => i % 4 === 3);
          base ??= a;
          const area = (y, h) => a.slice(y * 320, (y + h) * 320).filter(Boolean).length;
          const span = (y) => {
            const line = a.slice(y * 320, y * 320 + 160);
            return line.findLastIndex(Boolean) - line.findIndex(Boolean) + 1;
          };
          metrics.push(
            [
              frame,
              title,
              n,
              span(39),
              span(69),
              span(87),
              area(30, 25),
              area(68, 27),
              a.filter((v, i) => v !== base[i]).length,
            ].join(',')
          );
          ctx.drawImage(c, 10 + 180 * col, 61 + 245 * i, 160, 224);
          if (i === 7 && n === 100)
            for (const [j, h] of [112, 168, 224].entries()) {
              const sub = canvas(Math.round((h * 80) / 112), h),
                z = sub.getContext('2d');
              z.imageSmoothingEnabled = false;
              z.scale(h / 112, h / 112);
              const t = performance.now();
              for (let tick = 0; tick < 80; tick++) {
                z.clearRect(0, 0, 80, 112);
                window.portrait(z, look, morph, 'idle', tick % 16);
              }
              z.getImageData(0, 0, sub.width, h);
              console.log(frame, h, 'ms/draw', (performance.now() - t) / 80);
              sg.fillStyle = '#fff3df';
              sg.font = '14px sans-serif';
              sg.fillText(h + ' px', 39 + j * 130, 18 + f * 215);
              sg.drawImage(sub, 130 * j, 26 + 215 * f, 130, 182);
            }
        }
      }
      outputs[frame] = board.toDataURL();
    }
    outputs.sampling = sizes.toDataURL();
    return { outputs, metrics };
  });
  for (const [name, url] of Object.entries(data.outputs))
    writeFileSync(dir + '/' + name + '.png', Buffer.from(url.split(',')[1], 'base64'));
  writeFileSync(dir + '/metrics.csv', data.metrics.join('\n'));
} finally {
  await browser.close();
}
