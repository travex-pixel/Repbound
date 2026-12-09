// Tolerance bookkeeping and Markdown helpers for the balance lab.
export interface Tolerance {
  group: string;
  id: string;
  label: string;
  value: number;
  lo: number;
  hi: number;
  unit?: string;
}
export const passes = (t: Tolerance) => t.value >= t.lo - 1e-9 && t.value <= t.hi + 1e-9;

export class Tolerances {
  readonly list: Tolerance[] = [];
  check(group: string, id: string, label: string, value: number, lo: number, hi: number, unit = ''): void {
    this.list.push({ group, id, label, value, lo, hi, unit });
  }
  get failed(): Tolerance[] { return this.list.filter((t) => !passes(t)); }
}

const fmt = (x: number, unit: string) => (unit === '%' ? `${(x * 100).toFixed(1)}%` : `${Math.round(x * 100) / 100}${unit}`);

export function tolerancesTable(ts: Tolerance[]): string {
  const rows = ts.map((t) => `| ${t.group} | ${t.label} | ${fmt(t.lo, t.unit ?? '')} to ${fmt(t.hi, t.unit ?? '')} | ${fmt(t.value, t.unit ?? '')} | ${passes(t) ? 'PASS' : 'FAIL'} |`);
  return ['| Area | Check | Target | Measured | Result |', '|---|---|---|---|---|', ...rows].join('\n');
}

export function mdTable(head: string[], rows: (string | number)[][]): string {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}
