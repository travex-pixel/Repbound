/**
 * Ported from ASCEND src/game/audio/synth.ts (same owner).
 *
 * Tiny offline synthesiser. Every REPBOUND sound is generated here from oscillators, filtered noise
 * and envelopes, as Float32Array PCM at 22,050 Hz mono. No audio files and no licensed material.
 * The browser player (sfx.ts) turns these into Web Audio buffers; nothing here touches the DOM.
 *
 * Combat sounds are struck things, not alarms: a transient, a body and a quick exponential decay.
 * Anything that repeats often holds its pitch; tonal sounds share D natural minor so whatever rings
 * together agrees. Dropped from ASCEND: the WAV/base64 encoder, the square voice and the bulk recipes.
 */

export const SFX_SAMPLE_RATE = 22050;

export const SFX_NAMES = [
  "takeoff",
  "dink",
  "bounce",
  "rim",
  "net",
  "best",
  "ui_tap",
  "ui_confirm",
  "ui_back",
  "log_stamp",
  "forge_ember",
  "forge_gain",
  "level_up",
  "stage_evolve",
  "item_unlock",
  "equip",
  "swing_light",
  "swing_heavy",
  "hit_light",
  "hit_heavy",
  "crit",
  "block",
  "dodge",
  "counter",
  "stagger",
  "boss_roar",
  "boss_slam",
  "boss_quake",
  "boss_phase",
  "boss_death",
  "victory",
  "defeat",
  "rest",
  "hearth_loop",
] as const;

export type SfxName = (typeof SFX_NAMES)[number];

interface Voice {
  type: "sine" | "triangle" | "saw" | "noise";
  freqStart: number;
  freqEnd: number;
  duration: number;
  attack?: number;
  /** Linear tail: the share of the voice spent fading out (when `tau` is not set). */
  decay?: number;
  gain?: number;
  delay?: number;
  /** Low-pass smoothing factor for noise (0..1); `filter` replaces it. */
  lp?: number;
  /** Exponential decay after the attack with this time constant (seconds), instead of the linear tail. */
  tau?: number;
  /** Seconds the pitch takes to move from freqStart to freqEnd (exponentially, then it holds). */
  glide?: number;
  /** A resonant filter on the voice; its cutoff may move from `hz` to `hzEnd`. */
  filter?: { type: "lp" | "bp" | "hp"; hz: number; hzEnd?: number; q?: number };
}

/** A sound: its voices and the peak it is normalised to. */
interface Recipe {
  voices: Voice[];
  peak: number;
}

const SR = SFX_SAMPLE_RATE;

function renderVoices(voices: Voice[], peak: number): Float32Array {
  const total = Math.max(...voices.map((v) => (v.delay ?? 0) + v.duration));
  const n = Math.ceil(total * SR);
  const out = new Float32Array(n);
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };
  for (const v of voices) {
    const start = Math.floor((v.delay ?? 0) * SR);
    const len = Math.floor(v.duration * SR);
    const attack = Math.max(1, Math.floor((v.attack ?? 0.005) * SR));
    const decayStart = Math.floor((1 - (v.decay ?? 0.6)) * len);
    const fade = Math.min(len, Math.floor(0.004 * SR));
    let phase = 0;
    let lpState = 0;
    // State-variable filter (topology-preserving form: stable at any cutoff).
    let ic1 = 0;
    let ic2 = 0;
    const gain = v.gain ?? 0.5;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const sec = i / SR;
      const freq =
        v.glide !== undefined
          ? v.freqEnd + (v.freqStart - v.freqEnd) * Math.exp(-sec / Math.max(1e-4, v.glide / 4))
          : v.freqStart + (v.freqEnd - v.freqStart) * t;
      phase += (2 * Math.PI * freq) / SR;
      let s: number;
      switch (v.type) {
        case "sine":
          s = Math.sin(phase);
          break;
        case "saw":
          s = ((phase / Math.PI) % 2) - 1;
          break;
        case "triangle":
          s = (Math.asin(Math.sin(phase)) * 2) / Math.PI;
          break;
        default: {
          const w = rand() * 2;
          if (v.filter) s = w;
          else {
            lpState += (v.lp ?? 1) * (w - lpState);
            s = lpState;
          }
        }
      }
      if (v.filter) {
        const f = v.filter;
        const hz = f.hzEnd !== undefined ? f.hz * Math.pow(f.hzEnd / f.hz, t) : f.hz;
        const g = Math.tan((Math.PI * Math.min(hz, SR * 0.45)) / SR);
        const k = 1 / (f.q ?? 0.707);
        const a1 = 1 / (1 + g * (g + k));
        const a2 = g * a1;
        const a3 = g * a2;
        const v3 = s - ic2;
        const v1 = a1 * ic1 + a2 * v3;
        const v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;
        s = f.type === "lp" ? v2 : f.type === "bp" ? v1 * k : s - k * v1 - v2;
      }
      let env = 1;
      if (i < attack) env = i / attack;
      else if (v.tau !== undefined) env = Math.exp(-(i - attack) / (v.tau * SR));
      else if (i > decayStart) env = Math.max(0, 1 - (i - decayStart) / Math.max(1, len - decayStart));
      // Exponential voices end with a short fade, never a click.
      if (v.tau !== undefined && i > len - fade) env *= (len - i) / fade;
      const idx = start + i;
      if (idx < n) out[idx] = (out[idx] as number) + s * env * gain;
    }
  }
  let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(out[i] as number));
  const k = max > 0 ? peak / max : 1;
  for (let i = 0; i < n; i++) out[i] = (out[i] as number) * k;
  return out;
}

const N = (o: Partial<Voice> & { duration: number }): Voice => ({ type: "noise", freqStart: 0, freqEnd: 0, ...o });
const S = (hz: number, o: Partial<Voice> & { duration: number }): Voice => ({ type: "sine", freqStart: hz, freqEnd: hz, ...o });

/** A struck tone at a fixed pitch: partials [ratio of f0, gain, decay time constant]. */
function struck(f0: number, partials: [number, number, number][], o: { attack?: number; delay?: number } = {}): Voice[] {
  return partials.map(([r, g, tau]) => S(f0 * r, { duration: Math.min(3, tau * 6), attack: o.attack ?? 0.002, tau, gain: g, delay: o.delay }));
}

// Pitches: D natural minor.
const D2 = 73.42;
const A2 = 110;
const D3 = 146.83;
const A3 = 220;
const D4 = 293.66;
const A4 = 440;
const D5 = 587.33;
const F5 = 698.46;
const G5 = 783.99;
const A5 = 880;
const B5 = 987.77;
const D6 = 1174.66;
const A6 = 1760;

const RECIPES: Record<Exclude<SfxName, "hearth_loop">, Recipe> = {
  takeoff: {
    peak: 0.4,
    voices: [
      N({ duration: 0.21, attack: 0.025, tau: 0.055, gain: 0.52, filter: { type: "bp", hz: 800, hzEnd: 3800, q: 1 } }),
      S(196, { duration: 0.23, attack: 0.004, freqEnd: 588, glide: 0.105, tau: 0.063, gain: 0.36 }),
    ],
  },
  // The short hollow pop of a plastic ball striking a paddle.
  dink: {
    peak: 0.46,
    voices: [
      S(950, { duration: 0.085, attack: 0.001, freqEnd: 715, glide: 0.012, tau: 0.018, gain: 0.65 }),
      S(1570, { duration: 0.05, attack: 0.001, tau: 0.009, gain: 0.24 }),
      N({ duration: 0.04, attack: 0.001, tau: 0.006, gain: 0.45, filter: { type: "bp", hz: 3100, q: 1 } }),
    ],
  },
  // Air cavity resonance and a short, high rubber slap on the boards.
  bounce: {
    peak: 0.48,
    voices: [
      S(152, { duration: 0.17, attack: 0.002, freqEnd: 96, glide: 0.035, tau: 0.045, gain: 0.7 }),
      S(310, { duration: 0.09, attack: 0.001, tau: 0.022, gain: 0.18 }),
      N({ duration: 0.05, attack: 0.001, tau: 0.009, gain: 0.52, filter: { type: "bp", hz: 1700, q: 1.4 } }),
    ],
  },
  net: {
    peak: 0.42,
    voices: [
      N({ duration: 0.28, attack: 0.042, tau: 0.055, gain: 0.8, filter: { type: "bp", hz: 4200, hzEnd: 800, q: 1 } }),
      ...struck(D6, [[1, 0.12, 0.06]], { delay: 0.08 }),
    ],
  },
  rim: {
    peak: 0.45,
    voices: [
      ...struck(G5, [[1,0.16,0.08],[2.46,0.06,0.04]]),
      S(D5, {delay:0.12,duration:0.32,attack:0.01,freqEnd: A3,glide:0.18,tau:0.15,gain:0.21}),
    ],
  },
  best: {
    peak: 0.56,
    voices: [D5, A5, D6, A6].flatMap((freq, i) =>
      struck(freq, [[1, 0.26, 0.16], [2, 0.04, 0.1]], { delay: [0, 0.095, 0.16, 0.35][i] })
    ),
  },
  // Interface: a soft click and a note in the key. Tiny, so it can repeat at once.
  ui_tap: {
    peak: 0.5,
    voices: [
      N({ duration: 0.008, attack: 0.0005, tau: 0.003, gain: 0.5, filter: { type: "hp", hz: 2500 } }),
      S(A5, { duration: 0.08, attack: 0.001, tau: 0.02, gain: 0.35 }),
    ],
  },
  // Confirm: two struck notes rising a fourth (D5 then A5).
  ui_confirm: {
    peak: 0.55,
    voices: [...struck(D5, [[1, 0.3, 0.05]]), ...struck(A5, [[1, 0.3, 0.07]], { delay: 0.06 })],
  },
  // Back: the same pair falling, A4 to D4, so the two read as opposites.
  ui_back: {
    peak: 0.5,
    voices: [...struck(A4, [[1, 0.25, 0.05]]), ...struck(D4, [[1, 0.25, 0.06]], { delay: 0.06 })],
  },
  // A wax seal or a stamp in the log: a dry knock on wood, a short thud under it.
  log_stamp: {
    peak: 0.7,
    voices: [
      N({ duration: 0.03, attack: 0.0005, tau: 0.006, gain: 0.9, filter: { type: "hp", hz: 1500 } }),
      S(180, { duration: 0.12, attack: 0.001, tau: 0.03, gain: 0.8, freqEnd: 110, glide: 0.02 }),
      N({ duration: 0.08, attack: 0.001, tau: 0.02, gain: 0.35, filter: { type: "bp", hz: 900, q: 1 } }),
    ],
  },
  // The forge: a rising crackle and a whoosh of air drawn up through the coals.
  forge_ember: {
    peak: 0.7,
    voices: [
      N({ duration: 1.3, attack: 0.5, tau: 0.35, gain: 0.7, filter: { type: "bp", hz: 400, hzEnd: 2400, q: 1.2 } }),
      S(120, { duration: 1.2, attack: 0.3, freqEnd: 240, gain: 0.15, decay: 0.7 }),
      ...[0.1, 0.22, 0.31, 0.45, 0.52, 0.66, 0.78, 0.85, 0.95, 1.02, 1.1, 1.18].map((d, i) =>
        N({ duration: 0.015, attack: 0.0004, tau: 0.0035, gain: 0.55 - (i % 4) * 0.08, delay: d, filter: { type: "hp", hz: 3000 } }),
      ),
    ],
  },
  // A forge gain: a short bright chime, a bell's upper partial and a fourth above it.
  forge_gain: {
    peak: 0.6,
    voices: [
      ...struck(D6, [[1, 0.35, 0.07], [2, 0.1, 0.05], [2.76, 0.06, 0.03]]),
      ...struck(A6, [[1, 0.2, 0.06]], { delay: 0.05 }),
    ],
  },
  // Level up: a rising arpeggio of struck D minor notes, then a held D6.
  level_up: {
    peak: 0.7,
    voices: [
      ...struck(D4, [[1, 0.25, 0.1]]),
      ...struck(A4, [[1, 0.25, 0.1]], { delay: 0.1 }),
      ...struck(D5, [[1, 0.25, 0.12], [2, 0.06, 0.06]], { delay: 0.2 }),
      ...struck(F5, [[1, 0.22, 0.12]], { delay: 0.3 }),
      ...struck(D6, [[1, 0.2, 0.45], [2.76, 0.05, 0.2]], { delay: 0.42 }),
    ],
  },
  // Stage evolution: about two seconds. A breath of noise opening, a swelling D chord under it,
  // and a struck bell landing on top.
  stage_evolve: {
    peak: 0.85,
    voices: [
      N({ duration: 1.9, attack: 1.0, tau: 0.4, gain: 0.6, filter: { type: "bp", hz: 300, hzEnd: 2000, q: 0.8 } }),
      S(D2, { duration: 2.0, attack: 0.6, tau: 0.6, gain: 0.5 }),
      S(A3, { duration: 2.0, attack: 0.8, tau: 0.6, gain: 0.25 }),
      S(D3, { duration: 2.0, attack: 0.9, tau: 0.6, gain: 0.2 }),
      ...struck(D5, [[1, 0.2, 0.2], [2.76, 0.06, 0.1], [2, 0.08, 0.14]], { delay: 0.9 }),
      ...struck(A5, [[1, 0.14, 0.18]], { delay: 1.1 }),
    ],
  },
  // An item unlocked: a bright struck bell, its fifth a beat later, a glint on top.
  item_unlock: {
    peak: 0.6,
    voices: [
      ...struck(A5, [[1, 0.25, 0.15], [2.76, 0.06, 0.08]]),
      ...struck(D6, [[1, 0.22, 0.14]], { delay: 0.09 }),
      ...struck(A6, [[1, 0.08, 0.1]], { delay: 0.16 }),
    ],
  },
  // Equip: a metal clink, two inharmonic partials struck as the piece settles.
  equip: {
    peak: 0.45,
    voices: [
      N({ duration: 0.03, attack: 0.0005, tau: 0.008, gain: 0.5, filter: { type: "bp", hz: 3000, q: 1 } }),
      ...struck(1100, [[1, 0.25, 0.07], [2.4, 0.08, 0.04]]),
      ...struck(1650, [[1, 0.15, 0.06]], { delay: 0.05 }),
    ],
  },
  // A light swing: a filtered-noise whoosh that falls.
  swing_light: {
    peak: 0.6,
    voices: [
      N({ duration: 0.15, attack: 0.04, tau: 0.035, gain: 1, filter: { type: "bp", hz: 2400, hzEnd: 1300, q: 0.9 } }),
      N({ duration: 0.12, attack: 0.03, tau: 0.03, gain: 0.3, filter: { type: "hp", hz: 4000 } }),
    ],
  },
  // A heavy swing: longer, lower, pushes air.
  swing_heavy: {
    peak: 0.7,
    voices: [
      N({ duration: 0.24, attack: 0.06, tau: 0.055, gain: 1, filter: { type: "bp", hz: 1200, hzEnd: 550, q: 0.8 } }),
      N({ duration: 0.22, attack: 0.06, tau: 0.06, gain: 0.8, filter: { type: "lp", hz: 350 } }),
      N({ duration: 0.15, attack: 0.04, tau: 0.03, gain: 0.2, filter: { type: "hp", hz: 4000 } }),
    ],
  },
  // A landed light hit: a crack, a body and a short falling chirp.
  hit_light: {
    peak: 0.75,
    voices: [
      N({ duration: 0.014, attack: 0.0005, tau: 0.003, gain: 0.6, filter: { type: "hp", hz: 2500 } }),
      N({ duration: 0.09, attack: 0.001, tau: 0.02, gain: 1, filter: { type: "lp", hz: 1400, q: 0.8 } }),
      { type: "sine", freqStart: 210, freqEnd: 150, glide: 0.012, duration: 0.1, attack: 0.001, tau: 0.028, gain: 0.7 },
    ],
  },
  // A landed heavy hit: a big thump with a drop under it.
  hit_heavy: {
    peak: 0.9,
    voices: [
      N({ duration: 0.016, attack: 0.0005, tau: 0.004, gain: 0.6, filter: { type: "hp", hz: 1800 } }),
      N({ duration: 0.18, attack: 0.001, tau: 0.045, gain: 1, filter: { type: "lp", hz: 800, q: 0.9 } }),
      { type: "sine", freqStart: 130, freqEnd: 80, glide: 0.02, duration: 0.24, attack: 0.001, tau: 0.065, gain: 1 },
    ],
  },
  // A critical: a hit with a short bright ring on top (B5 and its partials), gone in a tenth of a second.
  crit: {
    peak: 0.95,
    voices: [
      N({ duration: 0.016, attack: 0.0005, tau: 0.004, gain: 0.7, filter: { type: "hp", hz: 2200 } }),
      N({ duration: 0.14, attack: 0.001, tau: 0.035, gain: 0.9, filter: { type: "lp", hz: 1000 } }),
      { type: "sine", freqStart: 150, freqEnd: 95, glide: 0.015, duration: 0.18, attack: 0.001, tau: 0.05, gain: 0.8 },
      ...struck(B5, [[1, 0.3, 0.09], [1.5, 0.15, 0.07], [2, 0.08, 0.05], [3.1, 0.04, 0.025]], { delay: 0.004 }),
      N({ duration: 0.09, attack: 0.001, tau: 0.025, gain: 0.25, filter: { type: "bp", hz: 5200, q: 1.2 } }),
    ],
  },
  // A blow turned by a guard: a short clank of inharmonic metal.
  block: {
    peak: 0.6,
    voices: [
      N({ duration: 0.012, attack: 0.0005, tau: 0.003, gain: 0.5, filter: { type: "hp", hz: 3000 } }),
      ...struck(1250, [[1, 0.3, 0.05], [1.51, 0.2, 0.04], [2.17, 0.12, 0.03]]),
      N({ duration: 0.05, attack: 0.001, tau: 0.012, gain: 0.3, filter: { type: "bp", hz: 2500, q: 1 } }),
    ],
  },
  // A dodge: a breath of air across the ear.
  dodge: {
    peak: 0.55,
    voices: [N({ duration: 0.2, attack: 0.04, tau: 0.05, gain: 1, filter: { type: "bp", hz: 1300, hzEnd: 2100, q: 0.8 } })],
  },
  // A counter: a sharp snap, a ring of A5 that cuts off quickly.
  counter: {
    peak: 0.7,
    voices: [
      N({ duration: 0.01, attack: 0.0004, tau: 0.005, gain: 0.9, filter: { type: "hp", hz: 2500 } }),
      N({ duration: 0.1, attack: 0.001, tau: 0.03, gain: 0.6, filter: { type: "bp", hz: 2200, hzEnd: 1200, q: 1 } }),
      ...struck(A5, [[1, 0.2, 0.06], [2.76, 0.06, 0.03]], { delay: 0.02 }),
    ],
  },
  // Stagger: the open call, two struck chords a beat apart (D5 with A5, then G5 with D6), after a jolt.
  stagger: {
    peak: 0.8,
    voices: [
      N({ duration: 0.02, attack: 0.0005, tau: 0.005, gain: 0.6, filter: { type: "hp", hz: 2000 } }),
      ...struck(D5, [[1, 0.2, 0.2], [2, 0.05, 0.1]]),
      ...struck(A5, [[1, 0.16, 0.2]]),
      ...struck(G5, [[1, 0.2, 0.22], [2, 0.05, 0.12]], { delay: 0.16 }),
      ...struck(D6, [[1, 0.18, 0.22]], { delay: 0.16 }),
    ],
  },
  // A boss roar: a growl of two detuned saws beating, a throat of band-passed noise opening and closing.
  boss_roar: {
    peak: 0.85,
    voices: [
      { type: "saw", freqStart: 74, freqEnd: 62, duration: 1.3, attack: 0.12, decay: 0.55, gain: 0.32, filter: { type: "lp", hz: 900, hzEnd: 400, q: 2 } },
      { type: "saw", freqStart: 79, freqEnd: 66, duration: 1.3, attack: 0.14, decay: 0.55, gain: 0.3, filter: { type: "lp", hz: 900, hzEnd: 400, q: 2 } },
      N({ duration: 1.25, attack: 0.1, decay: 0.6, gain: 0.7, filter: { type: "bp", hz: 520, hzEnd: 300, q: 2.4 } }),
      N({ duration: 1.1, attack: 0.08, decay: 0.6, gain: 0.35, filter: { type: "bp", hz: 1200, hzEnd: 700, q: 3 } }),
      S(D2 / 2, { duration: 1.2, attack: 0.1, tau: 0.5, gain: 0.4 }),
    ],
  },
  // A boss slam: a crack, a sub drop and a boom that rolls out of it.
  boss_slam: {
    peak: 0.95,
    voices: [
      N({ duration: 0.02, attack: 0.0004, tau: 0.005, gain: 0.9, filter: { type: "hp", hz: 1800 } }),
      S(70, { duration: 1.0, attack: 0.002, freqEnd: 32, glide: 0.08, tau: 0.28, gain: 1 }),
      N({ duration: 0.6, attack: 0.004, tau: 0.14, gain: 0.8, filter: { type: "lp", hz: 260 } }),
      ...struck(D2, [[1, 0.2, 0.3]], { delay: 0.01 }),
    ],
  },
  // A boss quake: a low rumble that sinks, with three grumbles riding on it.
  boss_quake: {
    peak: 0.9,
    voices: [
      N({ duration: 2.2, attack: 0.3, tau: 0.6, gain: 1, filter: { type: "lp", hz: 180, hzEnd: 90, q: 0.8 } }),
      S(D2 / 2, { duration: 2.2, attack: 0.2, tau: 0.8, gain: 0.7 }),
      ...[0.4, 0.9, 1.4].map((d) => N({ duration: 0.3, attack: 0.02, tau: 0.1, gain: 0.6, delay: d, filter: { type: "lp", hz: 120, q: 0.9 } })),
    ],
  },
  // A boss phase change: a crack, then the roar rising through it.
  boss_phase: {
    peak: 0.95,
    voices: [
      N({ duration: 0.05, attack: 0.0004, tau: 0.01, gain: 1, filter: { type: "hp", hz: 1500 } }),
      { type: "saw", freqStart: 62, freqEnd: 55, duration: 1.2, attack: 0.05, decay: 0.6, gain: 0.3, delay: 0.08, filter: { type: "lp", hz: 700, hzEnd: 300, q: 2 } },
      N({ duration: 1.1, attack: 0.06, decay: 0.6, gain: 0.6, delay: 0.08, filter: { type: "bp", hz: 500, hzEnd: 300, q: 2.4 } }),
    ],
  },
  // A boss dying: a crumble with a thud, a falling sub and a struck D minor chord deep in it.
  boss_death: {
    peak: 0.95,
    voices: [
      N({ duration: 0.04, attack: 0.0005, tau: 0.01, gain: 0.8, filter: { type: "hp", hz: 1500 } }),
      { type: "sine", freqStart: 75, freqEnd: 40, glide: 0.06, duration: 1.2, attack: 0.002, tau: 0.3, gain: 1 },
      N({ duration: 1.2, attack: 0.005, tau: 0.35, gain: 1, filter: { type: "lp", hz: 300 } }),
      ...struck(D2, [[1, 0.3, 0.22], [2, 0.25, 0.16], [3, 0.12, 0.1]]),
      ...struck(A3, [[1, 0.15, 0.15]]),
      ...struck(D4, [[1, 0.12, 0.12], [2, 0.05, 0.08]], { delay: 0.05 }),
    ],
  },
  // Victory: a short fanfare, D4 A4 D5 and a high A5 struck in turn, then the ring.
  victory: {
    peak: 0.8,
    voices: [
      ...struck(D4, [[1, 0.2, 0.15]]),
      ...struck(A4, [[1, 0.2, 0.15]], { delay: 0.12 }),
      ...struck(D5, [[1, 0.25, 0.2], [2, 0.06, 0.12]], { delay: 0.24 }),
      ...struck(A5, [[1, 0.12, 0.2]], { delay: 0.24 }),
    ],
  },
  // Defeat: a soft low fall, a sine sliding down to A2 under a dark noise, no sting.
  defeat: {
    peak: 0.6,
    voices: [
      { type: "sine", freqStart: A3, freqEnd: A2, duration: 1.2, attack: 0.03, decay: 0.8, gain: 0.5 },
      S(D3, { duration: 1.1, attack: 0.05, tau: 0.4, gain: 0.2 }),
      N({ duration: 0.8, attack: 0.1, tau: 0.25, gain: 0.25, delay: 0.1, filter: { type: "lp", hz: 300 } }),
    ],
  },
  // Rest: a soft warm pad, a D chord (D3 with a detuned pair, A3, D4) that swells and sinks away.
  rest: {
    peak: 0.6,
    voices: [
      S(D3, { duration: 3.0, attack: 0.9, tau: 1.2, gain: 0.3 }),
      S(D3 + 0.7, { duration: 3.0, attack: 1.0, tau: 1.2, gain: 0.2 }),
      S(A3, { duration: 2.8, attack: 1.1, tau: 1.1, gain: 0.18 }),
      S(D4, { duration: 2.6, attack: 1.2, tau: 1.0, gain: 0.12 }),
      N({ duration: 3.0, attack: 1.0, tau: 1.0, gain: 0.05, filter: { type: "lp", hz: 500, q: 0.7 } }),
    ],
  },
};

/** Ten seconds of fire: a still D bed, seeded crackles and a crossfaded seam. */
const HEARTH_SECONDS = 10;
const HEARTH_XFADE = 0.8;

function renderHearth(): Float32Array {
  const n = HEARTH_SECONDS * SR;
  const xf = Math.round(HEARTH_XFADE * SR);
  const total = n + xf;
  const x = new Float32Array(total);
  let seed = 99;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };
  // Warm bed: whole cycles in the loop (73.5 Hz x 10 s, 110 Hz, 147 Hz), so nothing beats.
  const tones: [number, number][] = [
    [73.5, 0.07],
    [110, 0.03],
    [147, 0.025],
  ];
  // Fire's bed: a dark noise wash, low-passed twice.
  let lp1 = 0;
  let lp2 = 0;
  // Crackles: a differentiated noise burst that decays in a millisecond or two.
  const crackleLen = Math.round(0.012 * SR);
  for (let i = 0; i < total; i++) {
    const t = i / SR;
    let s = 0;
    for (const [hz, g] of tones) s += Math.sin(2 * Math.PI * hz * t) * g;
    const w = rand();
    lp1 += 0.03 * (w - lp1);
    lp2 += 0.03 * (lp1 - lp2);
    s += lp2 * 5;
    x[i] = s;
  }
  // Roughly 14 crackles a second, each a few samples of hissy click.
  const perSample = 14 / SR;
  for (let i = 0; i < total; i++) {
    if (rand() + 0.5 >= perSample) continue;
    const amp = 0.08 + (rand() + 0.5) * 0.25;
    const tau = (0.0008 + (rand() + 0.5) * 0.0025) * SR;
    let prev = 0;
    for (let j = 0; j < crackleLen && i + j < total; j++) {
      const w = rand() * 2;
      const d = w - prev; // differentiated: a high-passed burst
      prev = w;
      x[i + j] = (x[i + j] as number) + d * amp * Math.exp(-j / tau);
    }
  }
  // Seam: the tail (past the loop end) crossfades into the head with equal power, so the loop has
  // no level dip and no step where it wraps.
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = x[i] as number;
    if (i < xf) {
      const k = (i / xf) * (Math.PI / 2);
      v = (x[i] as number) * Math.sin(k) + (x[n + i] as number) * Math.cos(k);
    }
    out[i] = Math.tanh(v * 0.9);
  }
  return out;
}

/** The raw samples of a sound (22,050 Hz mono), peak-normalised, deterministic for a given name. */
export function renderSfx(name: SfxName): Float32Array {
  if (name === "hearth_loop") return renderHearth();
  const r = RECIPES[name];
  return renderVoices(r.voices, r.peak);
}
