// The only place the game reads the wall clock. Core logic receives ISO strings from here.

/** Local time as ISO-8601 with the device's UTC offset, e.g. 2026-12-09T07:30:00+10:00. */
export function isoWithOffset(d: Date): string {
  const pad = (n: number, w = 2) => String(Math.abs(Math.trunc(n))).padStart(w, '0');
  const offMin = -d.getTimezoneOffset();
  const sign = offMin >= 0 ? '+' : '-';
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(offMin / 60)}:${pad(offMin % 60)}`
  );
}

export type Clock = () => string;

/** A clock that can be frozen or advanced by tests (window.__REPBOUND__.clock in debug builds). */
export function createClock(): Clock & { set(iso: string | null): void; advanceDays(n: number): void } {
  let fixed: string | null = null;
  let offsetMs = 0;
  const clock = (() => (fixed ?? isoWithOffset(new Date(Date.now() + offsetMs)))) as Clock & {
    set(iso: string | null): void;
    advanceDays(n: number): void;
  };
  clock.set = (iso) => { fixed = iso; };
  clock.advanceDays = (n) => {
    if (fixed) fixed = isoWithOffset(new Date(Date.parse(fixed) + n * 86_400_000));
    else offsetMs += n * 86_400_000;
  };
  return clock;
}

let counter = 0;
/** Unique, sortable ids for new ledger entries. Not used by game rules (rules use ids only for identity). */
export function newId(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  const rand = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}${rand}`;
}
