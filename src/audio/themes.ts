export const themes = ['Lakeside', 'Tomorrow', 'The Grind', 'Unleashed'] as const;
export type Theme = (typeof themes)[number];
export const sampleRate = 22050;

// Eight bars of original music. Render once on selection, folding the delay
// tails back to beat one so the loop doesn't chop off a note or a reflection.
export function score(theme: Exclude<Theme, 'Lakeside'>) {
  const soft = theme === 'Tomorrow',
    fast = theme === 'Unleashed';
  const step = Math.round((sampleRate * 30) / (soft ? 78 : fast ? 152 : 116));
  const data = new Float32Array(step * 64);
  function note(
    at: number,
    midi: number,
    length: number,
    amp: number,
    voice: 'keys' | 'bass' | 'hat' | 'kick' | 'pad' = 'keys'
  ) {
    const w = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / sampleRate;
    const pad = voice === 'pad',
      kick = voice === 'kick',
      hat = voice === 'hat',
      bass = voice === 'bass';
    const n = Math.floor(length * step);
    let noise = 1221;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        angle = w * i;
      const env =
        Math.min(1, i / (pad ? 3400 : hat ? 12 : 75), (1 - t) * 6) *
        Math.exp(-t * (pad ? 1.5 : bass ? 2 : 5));
      const wave = hat
        ? (noise = (noise * 16807) % 2147483647) / 1073741824 - 1
        : kick
          ? Math.sin(angle + 16 * (1 - Math.exp(-i / 300)))
          : bass
            ? Math.sin(angle) + 0.32 * Math.sin(angle * 2)
            : pad
              ? Math.sin(angle) + 0.45 * Math.sin(angle * 1.005)
              : Math.sin(angle) + 0.22 * Math.sin(angle * 2.003) + (soft ? 0.11 : 0.32) * Math.sin(angle * 3);
      const v = amp * env * wave;
      const pos = (Math.floor(at * step) + i) % data.length;
      data[pos] += v;
      if (voice === 'keys') data[(pos + step * 3) % data.length] += v * 0.21;
    }
  }
  const chords = [
    [50, 57, 61, 66],
    [47, 54, 57, 62],
    [43, 50, 57, 59],
    [45, 52, 59, 61],
    [47, 54, 57, 62],
    [42, 49, 57, 61],
    [43, 50, 54, 59],
    [45, 52, 55, 62],
  ];
  const hook = [74, 81, 78, 76, 73, 74, 71, 69, 67, 74, 78, 76, 73, 69, 71, 73];
  chords.forEach((chord, bar) => {
    const at = bar * 8;
    for (const n of chord) note(at, n, 11, 0.041, 'pad');
    if (soft) {
      note(at, chord[0] - 12, 9, 0.105, 'bass');
      for (const i of [0, 2, 3, 5, 7]) note(at + i, chord[[0, 2, 0, 1, 2, 3, 0, 2][i]], 6, 0.085);
      note(at + 1, hook[bar * 2], 7, 0.086);
      note(at + 5, hook[bar * 2 + 1], 6, 0.064);
    } else {
      for (const beat of [0, 2, 4, 6]) {
        if (!fast || beat !== 2) note(at + beat, 35, 1.2, 0.19, 'kick');
        note(at + beat + 1, 0, 0.33, 0.033, 'hat');
        if (beat % 4) note(at + beat, 0, 0.69, 0.065, 'hat');
        note(at + beat + 0.5, chord[0] - (beat === 6 ? 0 : 12), 1.65, 0.16, 'bass');
      }
      for (const i of [1, 3, 4, 7]) note(at + i, chord[(i + bar) % 4] + 12, 1.5, 0.076);
      note(at, hook[bar * 2], 3.8, 0.105);
      note(at + 3, hook[bar * 2 + 1], 3, 0.092);
      if (fast) note(at + 5.5, hook[bar * 2] - 12, 2, 0.12);
    }
  });
  return data;
}
