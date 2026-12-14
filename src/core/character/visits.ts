import { localDayKey, parseIso } from '../time';
import type { LakeVisits, PetLook } from '../types';

// Stable collection order. One new companion per local calendar day. Missed days
// never reduce the collection. Only the latest visit date is retained.
export const companions = ['Ember', 'Pip', 'Mochi', 'Skye', 'Bamboo', 'Luna', 'Sol'] as const;
export const giftReady = (log: LakeVisits | undefined, day: string) =>
  !log || (log.count < companions.length && day > log.lastDay);

export function visitLake(log: LakeVisits | undefined, now: string, action: 'invite' | number | null) {
  if (action === 'invite') {
    const lastDay = localDayKey(now);
    if (!giftReady(log, lastDay)) return log;
    const active = log?.count ?? 0;
    return { ...log, count: active + 1, active, lastDay };
  }
  if (!log || action === log.active || !owns(action, log.count)) return log;
  return { ...log, active: action };
}
function owns(index: unknown, count: number) {
  return (
    index === null || (typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < count)
  );
}

export const petPieces = {
  head: { bow: 'Berry bow', sun: 'Sun hat', santa: 'Santa hat' },
  neck: { lei: 'Flower lei', tie: 'Bow tie', scarf: 'Cosy scarf' },
} as const satisfies { [K in keyof Required<PetLook>]: Record<NonNullable<PetLook[K]>, string> };
export function validLook(value: unknown): value is PetLook {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([slot, v]) =>
      (slot === 'head' || slot === 'neck') && typeof v === 'string' && Object.hasOwn(petPieces[slot], v)
  );
}

export function readVisits(raw: unknown, fix: (reason: string) => void): LakeVisits | undefined {
  if (raw === undefined) return;
  const { count, lastDay, active, book, lights, coat, styles } = (raw ?? {}) as Partial<LakeVisits>;
  if (
    typeof count !== 'number' ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > companions.length ||
    typeof lastDay !== 'string' ||
    lastDay.length !== 10 ||
    !parseIso(lastDay + 'T12:00:00Z')
  ) {
    fix('Invalid lake collection');
    return;
  }
  const log: LakeVisits = { count, lastDay, active: owns(active, count) ? active! : null };
  if (active !== log.active) fix('Unknown companion unequipped');
  if (styles !== undefined) {
    if (styles && typeof styles === 'object' && !Array.isArray(styles)) {
      for (const [index, look] of Object.entries(styles)) {
        const id = Number(index);
        if (String(id) !== index || !owns(id, count) || !validLook(look)) fix('Unknown lake friend outfit');
        else (log.styles ??= {})[id] = { ...look };
      }
    } else fix('Invalid lake friend outfits');
  }
  if (Array.isArray(book)) {
    const pages = new Map<number, number>();
    for (const page of book) {
      if (
        page &&
        Number.isInteger(page.month) &&
        page.month >= 1 &&
        page.month <= 12 &&
        Number.isInteger(page.stamps) &&
        page.stamps >= 1 &&
        page.stamps <= 4
      ) {
        if (pages.has(page.month)) fix('Merged repeated collection page');
        pages.set(page.month, Math.max(page.stamps, pages.get(page.month) ?? 0));
      } else fix('Invalid collection page');
    }
    if (pages.size) log.book = Array.from(pages, ([month, stamps]) => ({ month, stamps }));
    if (lights !== undefined && pages.has(lights)) log.lights = lights;
    if (coat !== undefined && pages.get(coat) === 4) log.coat = coat;
  } else if (book !== undefined) fix('Invalid collection book');
  if (log.lights !== lights || log.coat !== coat) fix('Unknown lake item unequipped');
  return log;
}
