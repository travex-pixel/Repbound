import type { Hero, LakeVisits, PetLook } from '../types';
import { defaultWear } from './appearance';
import { localDayKey } from '../time';
import { companions, visitLake, validLook } from './visits';

export const pieces = ['lights', 'lakeBand', 'lakeKit', 'coat'] as const;
export type Piece = (typeof pieces)[number];
export type LakeAction =
  | number
  | null
  | 'collect'
  | { dress: number; look: PetLook; claim?: never }
  | { piece: Piece; month: number; claim?: boolean };

export function stamps(log: LakeVisits | undefined, month: number) {
  return log?.book?.find((page) => page.month === month)?.stamps ?? 0;
}
export function collected(log: LakeVisits | undefined, month: number, piece: Piece) {
  const index = pieces.indexOf(piece);
  return index >= 0 && stamps(log, month) > index;
}

// Each month has a recurring edition. A partially filled page has priority
// over a new edition so even starting on the last day of a month is safe.
export function offerFor(log: LakeVisits | undefined, day: string) {
  // Keep today's prize on the first page even when a carried edition just finished.
  const page = day === log?.lastDay ? log.book?.at(-1) : log?.book?.find((p) => p.stamps < pieces.length);
  const month = page?.month ?? Number(day.slice(5, 7));
  const next: Piece | undefined = pieces[stamps(log, month)];
  const ready = !log || day > log.lastDay;
  const invite = (log?.count ?? 0) < companions.length;
  return { month, next, invite, ready: ready && (invite || !!next) };
}

export function updateLake(hero: Hero, now: string, action: LakeAction): Hero {
  const log = hero.lake;
  if (action && typeof action === 'object' && 'dress' in action) {
    const { dress, look } = action;
    if (!log || !Number.isInteger(dress) || dress < 0 || dress >= log.count || !validLook(look)) return hero;
    const prev = log.styles?.[dress];
    if (prev?.head === look.head && prev?.neck === look.neck) return hero;
    const styles = { ...log.styles };
    if (look.head || look.neck) styles[dress] = { ...look };
    else delete styles[dress];
    return { ...hero, lake: { ...log, styles } };
  }
  if (typeof action === 'object' && action?.claim) {
    const { ready, month, next } = offerFor(log, localDayKey(now));
    if (!ready || month !== action.month || next !== action.piece) return hero;
    const claimed = updateLake(hero, now, 'collect');
    if (next === 'lights' && claimed.lake?.lights === month) return claimed;
    return updateLake(claimed, now, { month, piece: next });
  }
  if (action === 'collect') {
    const day = localDayKey(now);
    const { ready, invite, month, next } = offerFor(log, day);
    if (!ready) return hero;
    const lake = invite ? visitLake(log, now, 'invite') : log;
    if (!lake) return hero;
    if (!next) return { ...hero, lake };
    const page = { month, stamps: stamps(log, month) + 1 };
    const book = [...(log?.book ?? []).filter((p) => p.month !== month), page];
    return { ...hero, lake: { ...lake, lastDay: day, book, ...(!log?.book ? { lights: month } : {}) } };
  }
  if (!log) return hero;
  if (action === null || typeof action === 'number') {
    const lake = visitLake(log, now, action);
    return lake === log ? hero : { ...hero, lake };
  }
  const { month, piece } = action;
  if (!collected(log, month, piece)) return hero;
  if (piece === 'lights' || piece === 'coat') {
    const lake = { ...log };
    if (lake[piece] === month) delete lake[piece];
    else lake[piece] = month;
    return { ...hero, lake };
  }
  const wear = { ...(hero.appearance.wear ?? defaultWear(hero.appearance.frame ?? 'male')) };
  if (wear[piece] === month) delete wear[piece];
  else {
    wear[piece] = month;
    if (piece === 'lakeKit') delete wear.jersey;
  }
  return { ...hero, appearance: { ...hero.appearance, wear } };
}
