import type { Hero, Keepsake } from '../types';

// Short codes are stable save IDs. Only event facts belong here. All metalwork
// and ribbon designs are unofficial Repbound illustrations.
export const events = [
  ['bondi26', 'City2Surf', '2026-08-09', 'Sydney · Bondi', '14 km', 'C2S'],
  ['sydney26', 'Sydney Marathon', '2026-08-30', 'Sydney', '42.2 km', 'SYD'],
  ['gold26', 'Gold Coast Marathon', '2026-07-05', 'Queensland', '42.2 km', 'GCM'],
  ['half26', 'Gold Coast Half Marathon', '2026-07-04', 'Queensland', '21.1 km', 'GC'],
  ['mel26', 'Melbourne Marathon', '2026-10-11', 'Melbourne', '42.2 km', 'MEL'],
  ['perth26', 'Perth Running Festival', '2026-10-11', 'Perth', 'Marathon', 'PER'],
  ['sun26', 'Sunshine Coast Marathon', '2026-08-02', 'Queensland', '42.2 km', 'SUN'],
  ['cairns26', 'IRONMAN Cairns', '2026-06-14', 'Queensland', 'Triathlon', 'CNS'],
  ['tas26', 'Launceston Half Marathon', '2026-05-31', 'Tasmania', '21.1 km', 'TAS'],
  ['akl26', 'Auckland Marathon', '2026-11-01', 'New Zealand', '42.2 km', 'AKL'],
  ['taupo26', 'IRONMAN New Zealand', '2026-03-07', 'Taupō', 'Triathlon', 'NZ'],
  ['tokyo26', 'Tokyo Marathon', '2026-03-01', 'Japan', '42.2 km', 'TYO'],
  ['boston26', 'Boston Marathon', '2026-04-20', 'USA', '42.2 km', 'BOS'],
  ['london26', 'London Marathon', '2026-04-26', 'UK', '42.2 km', 'LDN'],
  ['berlin26', 'Berlin Marathon', '2026-09-27', 'Germany', '42.2 km', 'BER'],
  ['chicago26', 'Chicago Marathon', '2026-10-11', 'USA', '42.2 km', 'CHI'],
  ['nyc26', 'New York City Marathon', '2026-11-01', 'USA', '42.2 km', 'NYC'],
  ['cape26', 'Cape Town Marathon', '2026-05-24', 'South Africa', '42.2 km', 'CPT'],
] as const;

export const eventById = (id: string) => events.find((e) => e[0] === id);

export type AwardAction =
  | { kind: 'add'; award: Keepsake }
  | { kind: 'pin' | 'remove'; id: string }
  | { kind: 'photo'; id: string; pixels?: string };

// A thumbnail is 64 × 64 RGB565 pixels. Never load backup data as a URL,
// original photo, HTML, or SVG.
const pixelsOK = (raw: unknown): raw is string =>
  typeof raw === 'string' && raw.length === 10924 && /^[A-Za-z0-9+/]{10923}=$/.test(raw);
export const shelfLimit = 64;
export function validDay(day: string) {
  if (day.startsWith('0000') || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const ms = Date.parse(day + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === day;
}
export function personalAward(name: string, date: string, kind: 'medal' | 'cup'): Keepsake {
  const title = name.trim().replace(/\s+/g, ' ');
  return {
    id: ['personal', kind, date, title.toLowerCase()].join('|'),
    personal: { name: title, date, kind },
  };
}
export function eventInfo(a: Keepsake) {
  const e = eventById(a.id);
  return e
    ? { name: e[1], date: e[2], location: e[3], distance: e[4], code: e[5] }
    : {
        name: a.personal!.name,
        date: a.personal!.date,
        location: 'Personal event',
        distance: a.personal!.kind === 'cup' ? 'Trophy' : 'Medal',
        code: 'RB',
      };
}
function parseAward(value: unknown, fix: (s: string) => void) {
  if (!value || typeof value !== 'object') return;
  const { id, pixels, personal: p } = value as Keepsake;
  let entry: Keepsake;
  if (eventById(id)) entry = { id };
  else if (
    p &&
    typeof p.name === 'string' &&
    p.name.trim() &&
    p.name.length <= 48 &&
    typeof p.date === 'string' &&
    validDay(p.date) &&
    (p.kind === 'medal' || p.kind === 'cup')
  ) {
    entry = personalAward(p.name, p.date, p.kind);
    if (entry.id !== id) return;
  } else return;
  if (pixelsOK(pixels)) entry.pixels = pixels;
  else if (pixels !== undefined) fix('Invalid event thumbnail removed');
  return entry;
}
export function restoreAwards(raw: unknown, hero: Hero, fix: (s: string) => void) {
  if (raw === undefined) return;
  if (!Array.isArray(raw)) {
    fix('Invalid medal shelf');
    return;
  }
  const list: Keepsake[] = [];
  for (const item of raw) {
    if (list.length === shelfLimit) {
      fix('Medal shelf limit reached');
      break;
    }
    const award = parseAward(item, fix);
    if (!award || list.some((x) => x.id === award.id)) {
      fix('Invalid or repeated award skipped');
      continue;
    }
    list.push(award);
  }
  if (list.length) hero.awards = list;
}

// The first item is the display piece. This is a personal collection,
// independent of the workout ledger, performance records and leaderboards.
export function collect(hero: Hero, action: AwardAction, now: string): Hero {
  const list = hero.awards ?? [];
  const reject = () => {
    throw new Error('Check your event or photo.');
  };
  if (action.kind === 'add') {
    const award = parseAward(action.award, reject);
    if (!award || list.some((x) => x.id === award.id)) return hero;
    if (list.length >= shelfLimit) throw new Error('Your shelf is full.');
    if (eventInfo(award).date > now.slice(0, 10)) throw new Error('Choose an event you have completed.');
    return { ...hero, awards: [award, ...list] };
  }
  const entry = list.find((a) => a.id === action.id);
  if (!entry) return hero;
  const rest = list.filter((a) => a !== entry);
  if (action.kind === 'pin') return list[0] === entry ? hero : { ...hero, awards: [entry, ...rest] };
  if (action.kind === 'remove') {
    const updated: Hero = { ...hero, awards: rest };
    if (!rest.length) delete updated.awards;
    return updated;
  }
  if (action.kind === 'photo' && entry.pixels !== action.pixels) {
    const next = { ...entry };
    if (action.pixels === undefined) delete next.pixels;
    else if (pixelsOK(action.pixels)) next.pixels = action.pixels;
    else reject();
    return { ...hero, awards: list.map((a) => (a === entry ? next : a)) };
  }
  return hero;
}
