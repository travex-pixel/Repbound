// IndexedDB-backed StorageLike (D14). SaveStore stays synchronous: reads come from an in-memory
// mirror loaded once at boot, writes land in the mirror at once and are flushed to IndexedDB in
// one batched transaction shortly after (and immediately when the page is hidden or closed).
// Saves are never erased by this layer: legacy localStorage data is copied in, never deleted, and
// a failed flush keeps the dirty keys for the next attempt.
import { wrap, type IDBPDatabase } from 'idb';
import type { StorageLike } from '../core/save/store';

export type StorageBackend = 'indexeddb' | 'localStorage' | 'memory';

export interface PersistentStorage extends StorageLike {
  readonly backend: StorageBackend;
  /** Keys written in memory but not yet committed to the backend. */
  readonly pending: number;
  /** Last flush error in plain words, or null. */
  readonly lastError: string | null;
  /** Commit pending writes now. Resolves when the transaction completes (or fails: see lastError). */
  flush(): Promise<void>;
  close(): void;
}

export interface OpenOptions {
  dbName?: string;
  /** Use a private in-memory copy when exclusive access to shared saves is unavailable. */
  sessionOnly?: boolean;
  /** Injected for tests (fake-indexeddb). Defaults to globalThis.indexedDB. */
  indexedDB?: IDBFactory | null;
  /** Legacy store to migrate from (and fall back to). Defaults to globalThis.localStorage. */
  legacy?: Storage | null;
  /** Only keys with this prefix are migrated from the legacy store. */
  prefix?: string;
  /** Batch window for write-behind, ms. */
  flushDelayMs?: number;
  onError?: (message: string) => void;
}

const STORE = 'kv';
const DB_VERSION = 1;

class MirrorStorage implements PersistentStorage {
  private readonly map: Map<string, string>;
  private readonly dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private queued = false;
  private inflight: Promise<void> | null = null;
  private submitted = new Set<string>();
  private error: string | null = null;
  private closed = false;

  constructor(
    readonly backend: StorageBackend,
    initial: Map<string, string>,
    private readonly commit: ((puts: [string, string][], dels: string[]) => Promise<void>) | null,
    private readonly delay: number,
    private readonly onError?: (m: string) => void,
  ) {
    this.map = initial;
  }

  get length(): number { return this.map.size; }
  get pending(): number { return new Set([...this.submitted, ...this.dirty]).size; }
  get lastError(): string | null { return this.error; }

  getItem(key: string): string | null { return this.map.has(key) ? this.map.get(key)! : null; }
  key(index: number): string | null { return [...this.map.keys()][index] ?? null; }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
    this.markDirty(key);
  }

  removeItem(key: string): void {
    if (!this.map.delete(key)) return;
    this.markDirty(key);
  }

  flush(): Promise<void> {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.commit || this.closed || this.dirty.size === 0) return this.inflight ?? Promise.resolve();
    // Start this transaction before returning to pagehide. IndexedDB orders overlapping writes
    // by transaction creation. Include unacknowledged keys so a failed older batch cannot leave
    // a missing backup or resurrect a deleted slot.
    const keys = new Set([...this.submitted, ...this.dirty]);
    this.submitted = keys;
    this.dirty.clear();
    const puts: [string, string][] = [];
    const dels: string[] = [];
    for (const k of keys) {
      const v = this.map.get(k);
      if (v === undefined) dels.push(k);
      else puts.push([k, v]);
    }
    this.inflight = this.commit(puts, dels)
      .then(() => { if (this.submitted === keys) this.error = null; })
      .catch((e: unknown) => {
        if (this.submitted !== keys) return; // A newer batch owns these keys.
        // Retain the keys; retries read the newest values from the mirror.
        for (const k of keys) this.dirty.add(k);
        this.error = describe(e);
        this.onError?.(this.error);
        if (!this.closed) this.schedule(Math.max(1000, this.delay * 10));
      })
      .finally(() => {
        if (this.submitted === keys) {
          this.submitted = new Set();
          this.inflight = null;
        }
      });
    return this.inflight;
  }

  close(): void {
    void this.flush();
    this.closed = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private markDirty(key: string): void {
    if (!this.commit) return;
    this.dirty.add(key);
    this.schedule(this.delay);
  }

  private schedule(ms: number): void {
    if (this.timer || this.queued || this.closed) return;
    if (ms === 0) {
      // All changes from the current action land together before the browser can navigate.
      this.queued = true;
      queueMicrotask(() => { this.queued = false; void this.flush(); });
      return;
    }
    this.timer = setTimeout(() => { this.timer = null; void this.flush(); }, ms);
  }
}

function describe(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === 'QuotaExceededError') return 'The device is out of storage space for REPBOUND saves. Free some space; your progress is kept in memory until then.';
  return `Saving to this device failed (${name ?? 'error'}: ${(e as Error)?.message ?? String(e)}). Progress is kept in memory and will be retried.`;
}

function legacyEntries(legacy: Storage | null | undefined, prefix: string): Map<string, string> {
  const out = new Map<string, string>();
  if (!legacy) return out;
  try {
    for (let i = 0; i < legacy.length; i++) {
      const k = legacy.key(i);
      if (k && k.startsWith(prefix)) { const v = legacy.getItem(k); if (v !== null) out.set(k, v); }
    }
  } catch { /* blocked storage */ }
  return out;
}

function safeLocalStorage(): Storage | null {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    const probe = '__repbound_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch { return null; }
}

/** Open (and create on first run) the database through an injectable factory. */
async function openWith(factory: IDBFactory, name: string): Promise<IDBPDatabase> {
  const req = factory.open(name, DB_VERSION);
  req.onupgradeneeded = () => {
    const d = req.result;
    if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
  };
  const db = await wrap(req);
  if (!db) throw new Error('IndexedDB open returned no database');
  // Another tab upgrading the schema: close so it can proceed; this tab keeps its in-memory mirror.
  db.addEventListener('versionchange', () => db.close());
  return db;
}

/** localStorage-backed storage behind the same interface (writes are synchronous there). */
function fromLocalStorage(ls: Storage, prefix: string): PersistentStorage {
  const initial = legacyEntries(ls, prefix);
  return new MirrorStorage('localStorage', initial, async (puts, dels) => {
    for (const [k, v] of puts) ls.setItem(k, v);
    for (const k of dels) ls.removeItem(k);
  }, 0);
}

/**
 * Open the best available storage: IndexedDB, else localStorage, else memory (progress then lasts
 * only for the session, and `backend` says so, so the UI can warn).
 */
export async function openPersistentStorage(opts: OpenOptions = {}): Promise<PersistentStorage> {
  const prefix = opts.prefix ?? 'repbound:';
  // Batch synchronous writes from one action; submit them at the end of that task.
  const delay = opts.flushDelayMs ?? 0;
  const factory = opts.indexedDB === undefined ? globalThis.indexedDB : opts.indexedDB;
  const legacy = opts.legacy === undefined ? safeLocalStorage() : opts.legacy;

  if (factory) {
    try {
      const db = await openWith(factory, opts.dbName ?? 'repbound');
      const initial = new Map<string, string>();
      let cursor = await db.transaction(STORE).store.openCursor();
      while (cursor) {
        if (typeof cursor.value === 'string') initial.set(String(cursor.key), cursor.value);
        cursor = await cursor.continue();
      }
      if (opts.sessionOnly) {
        db.close();
        return new MirrorStorage('memory', initial.size ? initial : legacyEntries(legacy, prefix), null, 0);
      }
      // First run on IndexedDB: copy legacy localStorage data in. The legacy copy is left untouched.
      if (initial.size === 0) {
        const old = legacyEntries(legacy, prefix);
        if (old.size) {
          const tx = db.transaction(STORE, 'readwrite');
          for (const [k, v] of old) { void tx.store.put(v, k); initial.set(k, v); }
          await tx.done;
        }
      }
      const commit = async (puts: [string, string][], dels: string[]) => {
        const tx = db.transaction(STORE, 'readwrite');
        const requests = [
          ...puts.map(([k, v]) => tx.store.put(v, k)),
          ...dels.map(k => tx.store.delete(k)),
        ];
        tx.commit?.(); // All requests are queued; begin committing even during page teardown.
        await Promise.all([tx.done, ...requests]);
      };
      const s = new MirrorStorage('indexeddb', initial, commit, delay, opts.onError);
      const close = s.close.bind(s);
      s.close = () => { close(); db.close(); };
      return s;
    } catch (e) {
      opts.onError?.(`IndexedDB is unavailable (${(e as Error)?.message ?? String(e)}); using ${legacy ? 'localStorage' : 'memory only'}.`);
    }
  }
  if (opts.sessionOnly) return new MirrorStorage('memory', legacyEntries(legacy, prefix), null, 0);
  if (legacy) return fromLocalStorage(legacy, prefix);
  return new MirrorStorage('memory', new Map(), null, 0);
}
