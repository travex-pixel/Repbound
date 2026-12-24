// Synthesises the soundtrack for the concept video: a soft bed, rep and tap cues,
// the rest-over bell with a phone buzz, lantern notes and the summit swell.
import fs from 'node:fs';
const SR = 44100, DUR = 30.5, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const REP0 = 4.95, REP = 0.86, REPS = 6, TAP = 10.4, BELL = 16.0, LIGHT = [20.3, 21.35, 22.1, 22.8], BEACON = 23.3;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 * 2 - 1; };

function add(t0, dur, fn, gain = 1, pan = 0) {
  const a = Math.max(0, Math.round(t0 * SR)), b = Math.min(N, Math.round((t0 + dur) * SR));
  for (let i = a; i < b; i++) { const v = fn((i - a) / SR, i) * gain; L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); }
}
const pluck = (t0, m, g = 0.2, pan = 0, dec = 5) => add(t0, 1.6, (t) => Math.exp(-t * dec) * (Math.sin(2 * Math.PI * hz(m) * t) + 0.35 * Math.exp(-t * 9) * Math.sin(4 * Math.PI * hz(m) * t)) * Math.min(1, t * 400), g, pan);
const pad = (t0, dur, notes, g) => notes.forEach((m, k) => add(t0, dur + 0.8, (t) => { const env = Math.min(1, t / 0.9) * Math.min(1, (dur + 0.8 - t) / 0.8); return env * (Math.sin(2 * Math.PI * hz(m) * t + Math.sin(t * 0.7 + k) * 0.6) + 0.3 * Math.sin(2 * Math.PI * hz(m) * 2.003 * t)); }, g, k % 2 ? 0.4 : -0.4));
function bell(t0, f0, g) { // inharmonic partials, long decay
  [[1, 1, 1.5], [2.0, 0.6, 2.2], [2.76, 0.45, 3.0], [4.07, 0.3, 4.2], [5.4, 0.2, 5.5], [0.5, 0.35, 1.2]].forEach(([r, a, d]) => add(t0, 4.5, (t) => a * Math.exp(-t * d) * Math.sin(2 * Math.PI * f0 * r * t) * Math.min(1, t * 900), g));
  add(t0, 0.03, () => rand() * 0.5, g);
}
function noise(t0, dur, g, shape, lp = 0.1, pan = 0) { let y = 0; add(t0, dur, (t) => { y += (rand() - y) * lp; return y * shape(t / dur); }, g, pan); }

// bed: Dm9, Bbmaj7, Fadd9, C; one chord per 2.4 s
const CH = [[50, 57, 65, 64 + 12], [46, 53, 62, 69], [41, 53, 60, 67], [48, 55, 64, 67]];
for (let bar = 0; bar * 2.4 < DUR; bar++) {
  const c = CH[bar % 4], t0 = bar * 2.4, late = t0 > 24;
  pad(t0, 2.4, c.map((m) => m + 12), 0.028 + (late ? 0.012 : 0));
  add(t0, 2.4, (t) => Math.sin(2 * Math.PI * hz(c[0] - 12) * t) * Math.min(1, t * 4) * Math.min(1, (2.4 - t) * 3), 0.07);
  const arp = [c[1] + 12, c[2] + 12, c[3] + 12, c[2] + 12, c[1] + 24, c[3] + 12, c[2] + 12, c[3] + 12];
  arp.forEach((m, i) => { if (t0 + i * 0.3 > 0.6) pluck(t0 + i * 0.3, m + (late && i % 2 ? 12 : 0), 0.05 + (i % 4 === 0 ? 0.02 : 0), i % 2 ? 0.35 : -0.35, 6); });
}
// fire crackle and lake air
noise(0, DUR, 0.06, () => 1, 0.02);
for (let i = 0; i < 90; i++) { const t = (rand() * 0.5 + 0.5) * DUR; noise(t, 0.012 + Math.abs(rand()) * 0.02, 0.05 + Math.abs(rand()) * 0.06, (u) => 1 - u, 0.6, rand() * 0.6); }
// reps: weight settling low, bright tick at lockout
for (let i = 0; i < REPS; i++) {
  const t0 = REP0 + i * REP;
  add(t0 + 0.45 * REP, 0.25, (t) => Math.exp(-t * 22) * Math.sin(2 * Math.PI * (70 - t * 60) * t), 0.3);
  pluck(t0 + 0.95 * REP, 74 + (i === REPS - 1 ? 7 : 0), 0.13, 0, 9);
  noise(t0 + 0.52 * REP, 0.4, 0.035, (u) => Math.sin(u * Math.PI), 0.25);
}
// tap: stamp and a two-note reward
add(TAP, 0.12, (t) => Math.exp(-t * 60) * Math.sin(2 * Math.PI * 180 * t), 0.5);
[[0.06, 81], [0.16, 86], [0.28, 93]].forEach(([d, m]) => pluck(TAP + d, m, 0.16, 0, 7));
// scene changes
for (const c of [4.0, 11.2, 24.6]) noise(c - 0.3, 0.7, 0.09, (u) => Math.sin(u * Math.PI) ** 2, 0.08);
// rest: three pips, then the bell rings twice and the phone buzzes
[15.1, 15.4, 15.7].forEach((t) => add(t, 0.09, (x) => Math.sin(2 * Math.PI * 880 * x) * Math.min(1, x * 300) * Math.min(1, (0.09 - x) * 80), 0.1));
bell(BELL, 660, 0.34); bell(BELL + 0.55, 660, 0.26); bell(BELL + 0.55, 990, 0.1);
for (const t of [BELL + 0.2, BELL + 0.62]) add(t, 0.3, (x) => Math.sign(Math.sin(2 * Math.PI * 155 * x)) * 0.5 * Math.min(1, x * 60) * Math.min(1, (0.3 - x) * 60), 0.07);
// lanterns climb a scale; the beacon swells
[[LIGHT[0], 74], [LIGHT[1], 77], [LIGHT[2], 79], [LIGHT[3], 81]].forEach(([t, m]) => { pluck(t, m, 0.2, 0.2, 4); pluck(t + 0.02, m + 12, 0.08, -0.2, 5); });
noise(BEACON - 0.25, 1.6, 0.16, (u) => Math.sin(Math.min(1, u * 1.3) * Math.PI) ** 1.5, 0.12);
[62, 69, 74, 77, 81, 86].forEach((m, i) => add(BEACON + i * 0.04, 3.2, (t) => Math.min(1, t * 6) * Math.exp(-t * 1.1) * (Math.sin(2 * Math.PI * hz(m) * t) + 0.2 * Math.sin(4 * Math.PI * hz(m) * t)), 0.07, i % 2 ? 0.3 : -0.3));
// closing chord
[50, 62, 69, 74, 77, 81].forEach((m, i) => add(28.7 + i * 0.05, 1.8, (t) => Math.min(1, t * 5) * Math.exp(-t * 1.6) * Math.sin(2 * Math.PI * hz(m) * t), 0.06, i % 2 ? 0.3 : -0.3));

// master: fades, soft limit, 16-bit stereo WAV
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const t = i / SR, f = Math.min(1, t / 0.5, (DUR - t) / 0.6);
  buf.writeInt16LE(Math.round(Math.tanh(L[i] * 1.9 * f) * 30000), 44 + i * 4); buf.writeInt16LE(Math.round(Math.tanh(R[i] * 1.9 * f) * 30000), 46 + i * 4);
}
fs.writeFileSync(new URL('./out/audio.wav', import.meta.url), buf);
console.log('wrote out/audio.wav');
