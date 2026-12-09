// Pure time helpers working from ISO strings with offsets. No Date.now(), no host time zone.
// "Local" always means the offset written in the timestamp itself (what the player saw on their clock).

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/;
const DAY_MS = 86_400_000;

export interface ParsedIso {
  /** Absolute instant in epoch milliseconds. */
  ms: number;
  /** Offset written in the string, minutes east of UTC (0 when absent or Z). */
  offsetMin: number;
  /** Local calendar date, 'YYYY-MM-DD'. */
  dayKey: string;
  /** Local calendar date as days since 1970-01-01 (for day arithmetic). */
  dayNumber: number;
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Parse an ISO date-time. Returns null when malformed or not a real calendar date/time. */
export function parseIso(iso: string): ParsedIso | null {
  if (typeof iso !== 'string') return null;
  const m = ISO_RE.exec(iso);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5], s = m[6] ? +m[6] : 0;
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo) || h > 23 || mi > 59 || s > 59) return null;
  let offsetMin = 0;
  const tz = m[8];
  if (tz && tz !== 'Z') {
    const sign = tz[0] === '-' ? -1 : 1;
    const digits = tz.slice(1).replace(':', '');
    const oh = +digits.slice(0, 2), om = +digits.slice(2, 4);
    if (oh > 23 || om > 59) return null;
    offsetMin = sign * (oh * 60 + om);
  }
  const frac = m[7] ? Math.floor(+('0.' + m[7]) * 1000) : 0;
  const dayNumber = Date.UTC(y, mo - 1, d) / DAY_MS;
  const localMs = Date.UTC(y, mo - 1, d, h, mi, s, frac);
  return { ms: localMs - offsetMin * 60_000, offsetMin, dayKey: iso.slice(0, 10), dayNumber };
}

export function isValidIso(iso: unknown): iso is string {
  return typeof iso === 'string' && parseIso(iso) !== null;
}

function must(iso: string): ParsedIso {
  const p = parseIso(iso);
  if (!p) throw new RangeError(`Not a valid ISO date-time: ${String(iso)}`);
  return p;
}

/** Epoch milliseconds of the instant. */
export function epochMs(iso: string): number {
  return must(iso).ms;
}

/** 'YYYY-MM-DD' in the timestamp's own offset. */
export function localDayKey(iso: string): string {
  return must(iso).dayKey;
}

/** ISO 8601 week of the local date, e.g. '2026-W50'. */
export function isoWeekKey(iso: string): string {
  return weekKeyOfDayNumber(must(iso).dayNumber);
}

export function weekKeyOfDayNumber(dayNumber: number): string {
  const weekdayMon0 = (((dayNumber + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday
  const thursday = dayNumber - weekdayMon0 + 3;
  const year = new Date(thursday * DAY_MS).getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1) / DAY_MS;
  const week = Math.floor((thursday - jan1) / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** Whole local calendar days from A to B (negative when B is earlier). Same day → 0. */
export function daysBetween(isoA: string, isoB: string): number {
  return must(isoB).dayNumber - must(isoA).dayNumber;
}
