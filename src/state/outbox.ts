// Offline outbox (D14): operations for the server (workout submissions, challenge requests) are
// queued in the same persistent storage as the save, retried with exponential backoff, and kept
// until the server acknowledges them. Every op carries a client op id, the server's idempotency
// key, so a retry after a lost response cannot apply twice. A conflict is never resolved by
// overwriting: the op moves to `conflicts` for the player to decide.
import type { StorageLike } from '../core/save/store';

export type OutboxKind = 'submit-workouts' | 'edit-workout' | 'delete-workout' | 'challenge' | 'profile';

export interface OutboxOp {
  /** Client op id; also the server idempotency key. */
  id: string;
  kind: OutboxKind;
  payload: unknown;
  createdAt: string;
  attempts: number;
  /** Epoch ms before which the op is not retried. */
  notBefore: number;
  lastError?: string;
}

export interface OutboxConflict { op: OutboxOp; reason: string; at: string }

export type SendResult =
  | { status: 'ok' }
  | { status: 'retry'; error: string }
  | { status: 'conflict'; reason: string }
  | { status: 'rejected'; reason: string };

export interface DrainReport { sent: number; retried: number; conflicts: number; rejected: number; remaining: number }

export const OUTBOX_KEY = 'repbound:outbox';
// No attempt limit: a queued workout is the player's data and is never dropped by the client.
export const BACKOFF = { baseMs: 2_000, maxMs: 15 * 60_000 } as const;

function owner(op: OutboxOp): string | undefined { return (op.payload as { uid?: string } | null)?.uid; }
function sameOp(a: OutboxOp, b: OutboxOp): boolean {
  return a.id === b.id && owner(a) === owner(b);
}

interface Persisted { v: 1; ops: OutboxOp[]; conflicts: OutboxConflict[]; rejected: OutboxConflict[] }

export class Outbox {
  private draining = false;

  constructor(private readonly storage: StorageLike, private readonly key = OUTBOX_KEY) {}

  private read(): Persisted {
    try {
      const raw = this.storage.getItem(this.key);
      if (raw) {
        const p = JSON.parse(raw) as Partial<Persisted>;
        if (p && p.v === 1 && Array.isArray(p.ops)) return { v: 1, ops: p.ops, conflicts: p.conflicts ?? [], rejected: p.rejected ?? [] };
      }
    } catch { /* corrupt outbox: start empty, never throw at boot */ }
    return { v: 1, ops: [], conflicts: [], rejected: [] };
  }

  private write(p: Persisted): void { this.storage.setItem(this.key, JSON.stringify(p)); }

  list(): OutboxOp[] { return this.read().ops; }
  conflicts(): OutboxConflict[] { return this.read().conflicts; }
  rejected(): OutboxConflict[] { return this.read().rejected; }
  get size(): number { return this.read().ops.length; }

  /** Queue an op. Re-queuing an id that is already waiting replaces its payload (latest wins locally). */
  enqueue(id: string, kind: OutboxKind, payload: unknown, nowIso: string): OutboxOp {
    const p = this.read();
    const op: OutboxOp = { id, kind, payload, createdAt: nowIso, attempts: 0, notBefore: 0 };
    const i = p.ops.findIndex(o => sameOp(o, op));
    if (i >= 0) p.ops[i] = { ...op, createdAt: p.ops[i]!.createdAt };
    else p.ops.push(op);
    this.write(p);
    return op;
  }

  pinWorkoutVersion(op: OutboxOp, baseVersion: number): void {
    const p = this.read();
    const entry = p.ops.find(candidate => sameOp(candidate, op));
    if (!entry) return;
    entry.payload = { ...(entry.payload as object), baseVersion };
    this.write(p);
  }

  /** Player chose to drop a conflicted op (the server copy stands). */
  dismissConflict(id: string, uid?: string): void {
    const p = this.read();
    const matches = p.conflicts.filter(c => c.op.id === id && (!uid || owner(c.op) === uid));
    if (new Set(matches.map(c => owner(c.op))).size !== 1) return;
    p.conflicts = p.conflicts.filter(c => !matches.includes(c));
    this.write(p);
  }

  /** Player chose to send a conflicted op again (for example after reviewing it). */
  retryConflict(id: string, nowMs: number, uid?: string): void {
    const p = this.read();
    const matches = p.conflicts.filter(c => c.op.id === id && (!uid || owner(c.op) === uid));
    if (matches.length !== 1) return;
    const c = matches[0]!;
    p.conflicts = p.conflicts.filter(entry => entry !== c);
    p.ops.push({ ...c.op, attempts: 0, notBefore: nowMs });
    this.write(p);
  }

  /**
   * Send due ops in order, one at a time. Ops for the same kind keep their order: a failure stops
   * the drain so later ops never overtake an earlier one. Safe to call concurrently (no-op).
   */
  async drain(send: (op: OutboxOp) => Promise<SendResult>, nowMs: number, nowIso: string, accept?: (op: OutboxOp) => boolean): Promise<DrainReport> {
    const report: DrainReport = { sent: 0, retried: 0, conflicts: 0, rejected: 0, remaining: 0 };
    if (this.draining) { report.remaining = this.size; return report; }
    this.draining = true;
    try {
      for (;;) {
        const p = this.read();
        const op = accept ? p.ops.find(accept) : p.ops[0];
        if (!op || op.notBefore > nowMs) break;
        let res: SendResult;
        try { res = await send(op); } catch (e) { res = { status: 'retry', error: (e as Error)?.message ?? String(e) }; }
        const q = this.read();
        const idx = q.ops.findIndex(o => sameOp(o, op));
        if (idx < 0) continue; // removed meanwhile
        if (res.status === 'ok') { q.ops.splice(idx, 1); report.sent++; }
        else if (res.status === 'conflict') { q.ops.splice(idx, 1); q.conflicts.push({ op, reason: res.reason, at: nowIso }); report.conflicts++; }
        else if (res.status === 'rejected') { q.ops.splice(idx, 1); q.rejected.push({ op, reason: res.reason, at: nowIso }); report.rejected++; }
        else {
          const attempts = op.attempts + 1;
          const wait = Math.min(BACKOFF.maxMs, BACKOFF.baseMs * 2 ** Math.min(20, attempts - 1));
          q.ops[idx] = { ...q.ops[idx]!, attempts, notBefore: nowMs + wait, lastError: res.error };
          report.retried++;
          this.write(q);
          break;
        }
        this.write(q);
      }
    } finally {
      this.draining = false;
    }
    report.remaining = this.size;
    return report;
  }
}
