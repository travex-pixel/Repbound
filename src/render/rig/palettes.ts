import type { FamilyId, HeroAppearance } from '../../core/types';
import { mix } from '../engine/math';

export const INK = '#16110e';
export const INK_RGB: readonly [number, number, number] = [0x16, 0x11, 0x0e];
export const SCARF = '#c0392b';
export const SCARF_SHADE = '#8a2330';
export const BAND = '#f1e8d2';
export const BAND_SHADE = '#c9bf9f';
const SHADOW_TINT = '#2a1030';

/**
 * Eight skin tones. Indices 0-5 are the original six (light to deep); 6 is a very fair tone and 7 the deepest, appended
 * so saved heroes keep their look.
 */
export const SKIN_TONES = ['#f3cfb0', '#e6b68a', '#d39a63', '#b07444', '#8a5530', '#5e3a22', '#fae2d2', '#3c2418'] as const;
/** Eight hair colours: the original dark family (0-5), then blond (6) and a fantasy silver-white (7). Index 0 is the canonical brown. */
export const HAIR_COLORS = ['#4b2a18', '#2a1a14', '#6b3a1e', '#7a2f1c', '#5a524a', '#1d2236', '#d1a74c', '#d6dbe8'] as const;
export const EYE_COLORS = ['#c26a22', '#6b3f22', '#3c8a5a', '#3f6fc0', '#7a8590', '#7a4fb0'] as const;

export interface Skin { base: string; shade: string; blush: string; /** rim / highlight tone */ light: string; /** 0 (deepest) .. 1 (lightest) */ lum: number }
export interface Hair { base: string; shade: string; light: string }

const pick = <T,>(arr: readonly T[], i: number): T => arr[((Math.round(i) % arr.length) + arr.length) % arr.length];

/** Perceived lightness 0..1 of a #rrggbb colour. */
export function lumOf(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

export function skinFor(a: HeroAppearance): Skin {
  const base = pick(SKIN_TONES, a.skinTone);
  const lum = lumOf(base);
  // Deep tones shade towards a warm dark (not the violet that muddies into the ink) and need a stronger rim to hold their form.
  const shade = lum < 0.3 ? mix(base, '#1c0c10', 0.3) : mix(base, SHADOW_TINT, 0.3);
  return {
    base, shade, lum,
    blush: lum < 0.3 ? mix(base, '#c4503c', 0.3) : mix(base, '#ff5a5a', 0.38),
    light: mix(base, '#fff0d8', 0.2 + (1 - lum) * 0.25),
  };
}
export function hairFor(a: HeroAppearance): Hair {
  const base = pick(HAIR_COLORS, a.hairColor);
  return { base, shade: mix(base, '#0c0604', 0.45), light: mix(base, '#c8905a', 0.28) };
}
export function eyeFor(a: HeroAppearance): string {
  return pick(EYE_COLORS, a.eyeColor);
}

/** Resolved outfit colours: primary cloth + shade, secondary metal/trim + shade, accent, glow. */
export interface Pal {
  family: FamilyId | 'balanced';
  secondaryFamily: FamilyId | null;
  /** primary cloth */ p: string; ps: string;
  /** secondary: metal / trim */ s: string; ss: string;
  /** bright accent */ a: string;
  /** aura glow */ glow: string;
  /** under-garment (undershirt, trousers) */ cloth: string; clothShade: string;
  leather: string; leatherShade: string;
  /** accent colour taken from the secondary family (hybrids), else equals `a` */ a2: string;
  /** aura colours: primary then secondary */
  aura: [string, string];
}

type Fam = { p: string; ps: string; s: string; ss: string; a: string; glow: string };
const FAM: Record<FamilyId, Fam> = {
  iron: { p: '#b8743a', ps: '#8a4f24', s: '#59616f', ss: '#3a404c', a: '#e8b75a', glow: '#ff9a4a' },
  gale: { p: '#3fb8b0', ps: '#2a8480', s: '#c9d3d8', ss: '#8e9ea8', a: '#eaf3fa', glow: '#9af4ff' },
  flow: { p: '#efe6cf', ps: '#c9bd9c', s: '#d9a945', ss: '#a77f2c', a: '#8e6fc4', glow: '#c9a8ff' },
};
const BAL: Fam = { p: '#b9a88a', ps: '#8f8068', s: '#6c7a8a', ss: '#4d5a68', a: '#e8b75a', glow: '#ffe9b0' };

const isFam = (k: string): k is FamilyId => k === 'iron' || k === 'gale' || k === 'flow';

/** palette key: 'iron' | 'gale' | 'flow' | 'balanced' | 'gale+iron' ... ; primary is the look's primary family. */
export function resolvePalette(key: string, primary: FamilyId): Pal {
  const parts = key.split('+').filter(isFam);
  let family: FamilyId | 'balanced';
  let secondary: FamilyId | null = null;
  if (key === 'balanced' || parts.length === 0) family = 'balanced';
  else if (parts.length === 1) family = parts[0];
  else {
    family = parts.includes(primary) ? primary : parts[0];
    secondary = parts.find((f) => f !== family) ?? null;
  }
  const f = family === 'balanced' ? BAL : FAM[family];
  const sec = secondary ? FAM[secondary] : null;
  return {
    family, secondaryFamily: secondary,
    p: f.p, ps: f.ps, s: f.s, ss: f.ss, a: f.a, glow: f.glow,
    cloth: '#e9dfc4', clothShade: '#bfae8a',
    leather: '#7a5638', leatherShade: '#563a24',
    a2: sec ? sec.p : f.a,
    aura: [f.glow, sec ? sec.glow : f.a],
  };
}
