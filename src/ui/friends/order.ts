// Who is worth challenging: rivals nearest the hero's level come first, and a wide gap points at Balanced.
import type { RivalSummary } from './types';

/** From this many levels apart, a Friendly duel is a stomp one way or the other, so Balanced is suggested. */
export const BIG_GAP_LEVELS = 5;

export function levelGap(heroLevel: number, rivalLevel: number): number {
  return rivalLevel - heroLevel;
}

/** Closest level first; ties go to the stronger rival (a fairer stretch), then by name. */
export function orderByCloseness<T extends Pick<RivalSummary, 'level' | 'name'>>(rivals: readonly T[], heroLevel: number): T[] {
  return [...rivals].sort((a, b) => {
    const da = Math.abs(a.level - heroLevel);
    const db = Math.abs(b.level - heroLevel);
    return da - db || b.level - a.level || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  });
}

/** The rival list compares levels before the player picks a duel mode. */
export function gapWords(gap: number): string {
  const n = Math.abs(gap);
  if (n === 0) return 'Same level';
  return `${n} ${n === 1 ? 'level' : 'levels'} ${gap > 0 ? 'ahead' : 'behind'}`;
}

/** The advice for the compare sheet, or null when a Friendly duel is a fair fight. */
export function balancedAdvice(gap: number, rivalName: string): string | null {
  const n = Math.abs(gap);
  if (n < BIG_GAP_LEVELS) return null;
  return gap > 0
    ? `${rivalName} is ${n} levels ahead of you, so Friendly would be a mismatch. Balanced puts you both on equal footing, so skill decides.`
    : `${rivalName} is ${n} levels behind you, so Friendly would be a mismatch. Balanced puts you both on equal footing, so skill decides.`;
}
