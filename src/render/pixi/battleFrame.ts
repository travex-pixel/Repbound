// Framing of a boss fight on a narrow screen. Pure (no Pixi, no DOM) so the numbers are unit-tested.
//
// The simulator fights on a line 155 units long, and the boss art is wider than that on a 360 px phone
// (internal 180 px): its drawn art reaches ~90 px ahead of its centre (fists mid-swing) and ~84 px behind it. So the screen does not
// show sim x 1:1. Instead the *pair* is framed: the hero and the boss body keep the distance that puts the
// hero at the boss's fist when the sim says "in melee range", extra sim distance is shown compressed, and
// the whole block is centred (clamped inside the screen).

/** Sim distance at which the boss's melee reaches (COMBAT_RULES.bossRange). */
export const CONTACT_GAP = 34;
/** Longest sim distance between two fighters (arena 20..175). */
export const MAX_GAP = 155;
/** Screen px from the hero's centre to the boss's centre when the sim gap equals CONTACT_GAP. */
export const CONTACT_D = 64;
/** Drawn extent left of the hero's centre (weapon, dodge) and behind the boss's centre (horn, back spikes). */
export const HERO_LEFT = 14;
export const BOSS_BACK = 84;
export const MARGIN = 4;
/** Furthest a boss strike (sweep, barrage) reaches ahead of its centre, fist included. */
export const FIST_REACH = 100;

/** How much of the sim distance beyond melee range is shown (1 on wide screens, less on a 360 phone). */
export function farScale(w: number): number {
  const slack = w - 2 * MARGIN - HERO_LEFT - CONTACT_D - BOSS_BACK;
  return Math.max(0.02, Math.min(1, slack / (MAX_GAP - CONTACT_GAP)));
}

/** Screen distance between hero centre and boss centre for a sim gap. */
export function screenGap(simGap: number, w: number): number {
  const g = Math.max(8, simGap);
  const d = g <= CONTACT_GAP ? g - CONTACT_GAP : (g - CONTACT_GAP) * farScale(w);
  // never closer than the torso edge plus the hero's half-width, whatever the sim says
  return Math.max(CONTACT_D - 8, CONTACT_D + d);
}

export interface PairLayout { hero: number; boss: number }

/** Screen x of the hero and the boss body for their sim positions (hero left of the boss). */
export function pairLayout(w: number, simHero: number, simBoss: number): PairLayout {
  const gap = screenGap(simBoss - simHero, w);
  // the block's left edge is the hero's weapon or the boss's outstretched fist, whichever is further left
  const reach = Math.min(FIST_REACH, w - 2 * MARGIN - BOSS_BACK);
  const leftExt = Math.max(HERO_LEFT, reach - gap);
  const block = leftExt + gap + BOSS_BACK;
  const mid = (simHero + simBoss) / 2;
  const want = w / 2 + (mid - 97.5) * 0.25 - block / 2;
  const left = Math.max(MARGIN, Math.min(w - MARGIN - block, want));
  const hero = Math.round(left + leftExt);
  return { hero, boss: hero + Math.round(gap) };
}

/**
 * The Friends line-up: up to six heroes left to right in index order, stepping back one of three depth rows
 * (0, 22 and 44 px behind the front line) so neighbours never stand side by side: a hero is ~37 px wide with
 * its cape and weapon, and the slots are only ~30 px apart on a 360 phone.
 */
export function rivalSlots(n: number, w: number, floorY: number): { x: number; y: number }[] {
  const m = 20, sp = n > 1 ? (w - 2 * m) / (n - 1) : 0;
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) out.push({ x: Math.round(n > 1 ? m + sp * i : w / 2), y: floorY - (i % 3) * 22 });
  return out;
}
