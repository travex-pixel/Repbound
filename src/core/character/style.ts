import { layout, type Retreat } from './retreat';
import type { Hero, KitId, StyleLocker, TrainingWear } from '../types';
import { defaultWear, sanitizeAppearance } from './appearance';

// Permanent collection IDs. Piece identity is the pair (collection, slot).
export const catalogue = {
  lagoon: { name: 'Lagoon', trim: '#83fff2', top: 'Wave crop', accessory: 'Visor', play: false },
  solstice: { name: 'Solstice', trim: '#ffcb73', top: 'Sun tank', accessory: 'Shades', play: false },
  noel: { name: 'Noël', trim: '#fff4cd', top: 'Alpine knit', accessory: 'Studs', play: false },
  sakura: { name: 'Sakura', trim: '#ffb1cb', top: 'Wrap top', accessory: 'Studs', play: false },
  varsity: { name: 'Varsity', trim: '#a2ebcd', top: 'Club polo', accessory: 'Cap', play: false },
  founders: {
    name: 'Founders',
    trim: '#ffcf65',
    top: 'Track jacket',
    accessory: 'Wrist wraps',
    play: false,
  },
  midnight: {
    name: 'Midnight',
    trim: '#ff9050',
    top: 'Tech tee',
    accessory: 'Headphones',
    play: false,
  },
  race: {
    name: 'Race Day',
    trim: '#7aead5',
    top: 'Bib singlet',
    accessory: 'Watch',
    play: false,
  },
  court: {
    name: 'Court Legends',
    trim: '#deaeff',
    top: 'Jersey',
    accessory: 'Headband',
    play: true,
  },
} as const satisfies Record<KitId, object>;
export const kitIds = Object.keys(catalogue) as KitId[];
export const slots = ['jersey', 'shorts', 'trainers', 'extra'] as const;
export type StyleSlot = (typeof slots)[number];
export type StyleAction =
  | { kind: 'decorate'; room: Retreat }
  | { kind: 'claim'; id: KitId }
  | { kind: 'round' }
  | { kind: 'relay' }
  | { kind: 'wear'; wear: TrainingWear }
  | { kind: 'pin'; index: number; wear: TrainingWear | null };
export function wearing(w: TrainingWear, id: KitId, slot: StyleSlot) {
  if (slot !== 'extra') return w[slot] === id;
  if (id === 'lagoon') return w.headwear === 'visor';
  if (id === 'solstice') return !!w.shades;
  if (id === 'sakura' || id === 'noel') return !!w.stud || w.band === 2;
  if (id === 'varsity') return w.headwear === 'cap';
  if (id === 'founders') return w.band === 1;
  if (id === 'court') return w.headwear === 'band' && !w.lakeBand;
  return !!(id === 'midnight' ? w.headset : w.watch);
}
export function stylePiece(base: TrainingWear, id: KitId, slot: StyleSlot, off = false): TrainingWear {
  const w = { ...base };
  if (slot !== 'extra') {
    if (!off && slot === 'trainers') delete w.shoeStyle;
    if (off) delete w[slot];
    else {
      w[slot] = id;
      if (slot === 'jersey') delete w.lakeKit;
    }
  } else if (id === 'solstice') w.shades = !off;
  else if (id === 'sakura' || id === 'noel') {
    w.stud = !off;
    if (off && w.band === 2) w.band = 0;
  } else if (id === 'varsity' || id === 'lagoon') {
    if (off) delete w.headwear;
    else {
      w.headwear = id === 'lagoon' ? 'visor' : 'cap';
      delete w.lakeBand;
    }
  } else if (id === 'midnight') w.headset = !off;
  else if (id === 'race') w.watch = !off;
  else if (id === 'court') {
    if (off) delete w.headwear;
    else {
      w.headwear = 'band';
      delete w.lakeBand;
    }
  } else {
    if (w.band === 2) w.stud = true;
    w.band = off ? 0 : 1;
  }
  return w;
}
export function fullKit(base: TrainingWear, id: KitId) {
  return slots.reduce((w, s) => stylePiece(w, id, s), base);
}
export function allowed(w: TrainingWear, locker?: StyleLocker) {
  return (
    (w.shoeStyle !== 5 || !!locker?.relay) &&
    (!w.jersey || locker?.owned.includes(w.jersey)) &&
    (!w.shorts || locker?.owned.includes(w.shorts)) &&
    (!w.trainers || locker?.owned.includes(w.trainers))
  );
}
export function restyle(hero: Hero, action: StyleAction): Hero {
  const locker = hero.locker ?? { owned: [] as KitId[] };
  if (action.kind === 'decorate') {
    const retreat = layout(action.room);
    return retreat ? { ...hero, locker: { ...locker, retreat } } : hero;
  }
  if (action.kind === 'relay') return locker.relay ? hero : { ...hero, locker: { ...locker, relay: true } };
  if (action.kind === 'claim' || action.kind === 'round') {
    const id = action.kind === 'round' ? 'court' : action.id;
    if (!kitIds.includes(id) || locker.owned.includes(id) || (catalogue[id].play && action.kind !== 'round'))
      return hero;
    return { ...hero, locker: { ...locker, owned: [...locker.owned, id] } };
  }
  if (action.wear && !allowed(action.wear, locker)) return hero;
  if (action.kind === 'wear')
    return { ...hero, appearance: { ...hero.appearance, wear: { ...action.wear } } };
  if (!Number.isInteger(action.index) || action.index < 0 || action.index > 2) return hero;
  const looks = Array.from({ length: 3 }, (_, i) => locker.looks?.[i] ?? null);
  looks[action.index] = action.wear ? { ...action.wear } : null;
  return { ...hero, locker: { ...locker, looks } };
}
export function readLocker(value: unknown, hero: Hero, fix: (msg: string) => void) {
  const raw = value as Partial<StyleLocker> | null;
  if (value !== undefined) {
    if (!Array.isArray(raw?.owned)) fix('Invalid outfit collection');
    else {
      const owned = [...new Set(raw.owned.filter((k) => kitIds.includes(k)))];
      if (owned.length !== raw.owned.length) fix('Unknown or repeated outfit');
      hero.locker = { owned };
      if (raw.retreat !== undefined) {
        const room = layout(raw.retreat);
        if (room) hero.locker.retreat = room;
        else fix('Unknown furniture layout. Default camp shown.');
      }
      if (raw.relay === true) hero.locker.relay = true;
    }
  }
  function check(w: TrainingWear) {
    if (w.shoeStyle === 5 && !hero.locker?.relay) {
      delete w.shoeStyle;
      fix('Unowned shoes unequipped');
    }
    for (const key of ['jersey', 'shorts', 'trainers'] as const)
      if (w[key] && !hero.locker?.owned.includes(w[key])) {
        delete w[key];
        fix('Unowned outfit removed');
      }
    for (const [key, need] of [
      ['lakeKit', 3],
      ['lakeBand', 2],
    ] as const)
      if (w[key] && !hero.lake?.book?.some((p) => p.month === w[key] && p.stamps >= need)) {
        delete w[key];
        fix('Unknown lake clothing unequipped');
      }
    return w;
  }
  if (hero.appearance.wear) check(hero.appearance.wear);
  if (hero.locker && raw?.looks !== undefined) {
    if (!Array.isArray(raw.looks) || raw.looks.length !== 3) fix('Invalid saved looks');
    else
      hero.locker.looks = raw.looks.map((w) =>
        w === null
          ? null
          : check(
              sanitizeAppearance({ ...hero.appearance, wear: w }, fix).wear ??
                defaultWear(hero.appearance.frame ?? 'male')
            )
      );
  }
}
