import { count, takeoff, marks } from '../../src/arena/sprint';
let seed = 314159;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
function run(noise: number) {
  return Array.from({ length: count }, (_, i) =>
    Math.round(takeoff(i) + noise * (random() + random() + random() - 1.5) * 2)
  ).filter((v, i, a) => !i || v - a[i - 1] >= 760);
}
for (const noise of [100, 170, 250]) {
  for (const edge of [0, 10, 20, 30]) {
    seed = 314159;
    let wins = 0,
      ties = 0,
      turns = 0,
      sum = 0;
    for (let i = 0; i < 10000; i++) {
      const a = run(noise),
        b = run(170);
      const diff = (at?: number) => marks(a, edge, at).score - marks(b, 0, at).score;
      const d = diff();
      wins += +(d > 0);
      ties += +(d === 0);
      turns += +(diff(11000) < 0 && d > 0);
      sum += d;
    }
    console.log({ noise, edge, wins, ties, comebacks: turns, meanMargin: sum / 10000 });
  }
}
