// World units are pixels on the 240 × 170 court. Each gate scores only
// after its trailing edge has cleared the cork, including its radius.
export const flightStart = {
  phase: 'ready' as 'ready' | 'flying' | 'miss',
  y: 92,
  v: 0,
  distance: 0,
  score: 0,
  hit: 0,
  streak: 0,
};
export type Flight = typeof flightStart;
export const shuttleX = 73;
export function gate(n: number, distance: number) {
  const y = 87 + Math.round(15 * Math.sin(n * 1.71) + 7 * Math.cos(2.2 * n));
  return { x: 216 + n * 124 - distance, y, gap: Math.max(23, 36 - n * 1.4) };
}
export function returnBird(s: Flight) {
  if (s.phase !== 'flying') return { ...flightStart, phase: 'flying' as const, v: -82, hit: 1 };
  return { ...s, v: -82, hit: 1 };
}
export function fly(s: Flight, elapsed: number): Flight {
  if (s.phase !== 'flying') return s;
  const t = Math.min(0.04, Math.max(0, elapsed / 1000));
  const v = Math.min(138, s.v + t * 221);
  const distance = s.distance + t * Math.min(133, 78 + 3 * s.score);
  const y = s.y + (t * (s.v + v)) / 2;
  const g = gate(s.score, distance);
  const off = Math.abs(y - g.y);
  const miss = y < 7 || y > 151 || (Math.abs(g.x - shuttleX) <= 11 && off + 4 >= g.gap);
  const passed = !miss && g.x < shuttleX - 11;
  return {
    phase: miss ? 'miss' : 'flying',
    distance,
    y,
    v,
    hit: Math.max(0, s.hit - t * 4),
    score: s.score + Number(passed),
    streak: passed ? (off < 13 ? s.streak + 1 : 0) : s.streak,
  };
}
