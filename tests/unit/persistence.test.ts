import 'fake-indexeddb/auto'; // idb's wrap() checks instanceof against the global IDB classes
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { createMemoryStorage, SaveStore } from '../../src/core/save/store';
import { BACKOFF, Outbox, type SendResult } from '../../src/state/outbox';
import { openPersistentStorage } from '../../src/state/persistentStorage';

function fakeLocalStorage(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
}

describe('IndexedDB storage (D14)', () => {
  it('reads synchronously from the mirror and survives a reopen after flush', async () => {
    const idb = new IDBFactory();
    const a = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't1' });
    expect(a.backend).toBe('indexeddb');
    a.setItem('repbound:save:player', '{"x":1}');
    expect(a.getItem('repbound:save:player')).toBe('{"x":1}');
    expect(a.pending).toBe(1);
    await a.flush();
    expect(a.pending).toBe(0);
    a.close();
    const b = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't1' });
    expect(b.getItem('repbound:save:player')).toBe('{"x":1}');
    b.removeItem('repbound:save:player');
    await b.flush();
    b.close();
    const c = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't1' });
    expect(c.getItem('repbound:save:player')).toBeNull();
    c.close();
  });

  it('batches writes behind a timer and commits only the latest value', async () => {
    const idb = new IDBFactory();
    const a = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't2', flushDelayMs: 5 });
    for (let i = 0; i < 20; i++) a.setItem('k', String(i));
    expect(a.pending).toBe(1);
    await vi.waitFor(() => expect(a.pending).toBe(0), { timeout: 5000 });
    a.close();
    const b = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't2' });
    expect(b.getItem('k')).toBe('19');
    b.close();
  });

  it('submits the latest save synchronously on hide while another write is committing', async () => {
    const factory = new IDBFactory();
    const store = await openPersistentStorage({ indexedDB: factory, legacy: null });
    const transactions = vi.spyOn(IDBDatabase.prototype, 'transaction');
    try {
      store.setItem('player', 'before');
      const first = store.flush();
      store.setItem('player', 'after');
      store.setItem('backup', 'before');
      const hiding = store.flush();
      // An unloading page may never run a continuation of the first promise.
      expect(transactions.mock.calls.filter(([, mode]) => mode === 'readwrite')).toHaveLength(2);
      await Promise.all([first, hiding]);
    } finally {
      transactions.mockRestore();
      store.close();
    }
    const reopened = await openPersistentStorage({ indexedDB: factory, legacy: null });
    expect(reopened.getItem('player')).toBe('after');
    expect(reopened.getItem('backup')).toBe('before');
    reopened.close();
  });

  it('submits pending deletes and updates before closing the connection', async () => {
    const factory = new IDBFactory();
    const store = await openPersistentStorage({ indexedDB: factory, legacy: null });
    store.setItem('old', 'remove');
    store.setItem('player', 'before');
    const first = store.flush();
    store.removeItem('old');
    store.setItem('player', 'after');
    store.close();
    await first;
    const reopened = await openPersistentStorage({ indexedDB: factory, legacy: null });
    expect(reopened.getItem('old')).toBeNull();
    expect(reopened.getItem('player')).toBe('after');
    reopened.close();
  });

  it('keeps all affected keys when a newer overlapping flush fails', async () => {
    const factory = new IDBFactory();
    const store = await openPersistentStorage({ indexedDB: factory, legacy: null });
    store.setItem('player', 'older');
    store.setItem('backup', 'keep');
    const older = store.flush();
    const transactions = vi.spyOn(IDBDatabase.prototype, 'transaction');
    transactions.mockImplementationOnce(() => { throw new DOMException('full', 'QuotaExceededError'); });
    try {
      store.removeItem('player');
      await store.flush();
      await older;
      expect(store.lastError).toContain('out of storage');
      expect(store.pending).toBe(2);
      await store.flush();
      expect(store.lastError).toBeNull();
    } finally {
      transactions.mockRestore();
      store.close();
    }
    const reopened = await openPersistentStorage({ indexedDB: factory, legacy: null });
    expect(reopened.getItem('player')).toBeNull();
    expect(reopened.getItem('backup')).toBe('keep');
    reopened.close();
  });

  it('retains failed writes and retries with the newest mirror contents', async () => {
    const factory = new IDBFactory();
    const store = await openPersistentStorage({ indexedDB: factory, legacy: null });
    const transactions = vi.spyOn(IDBDatabase.prototype, 'transaction');
    transactions.mockImplementationOnce(() => { throw new DOMException('full', 'QuotaExceededError'); });
    try {
      store.setItem('player', 'first');
      store.setItem('other', 'retain');
      await store.flush();
      expect(store.lastError).toContain('out of storage');
      expect(store.pending).toBe(2);
      store.setItem('player', 'latest');
      await store.flush();
      expect(store.lastError).toBeNull();
      expect(store.pending).toBe(0);
    } finally {
      transactions.mockRestore();
      store.close();
    }
    const reopened = await openPersistentStorage({ indexedDB: factory, legacy: null });
    expect(reopened.getItem('player')).toBe('latest');
    expect(reopened.getItem('other')).toBe('retain');
    reopened.close();
  });

  it('migrates legacy localStorage saves once and never deletes the legacy copy', async () => {
    const idb = new IDBFactory();
    const legacy = fakeLocalStorage({ 'repbound:save:player': 'SAVE', 'other-app': 'x' });
    const a = await openPersistentStorage({ indexedDB: idb, legacy, dbName: 't3' });
    expect(a.getItem('repbound:save:player')).toBe('SAVE');
    expect(a.getItem('other-app')).toBeNull();
    expect(legacy.getItem('repbound:save:player')).toBe('SAVE');
    a.setItem('repbound:save:player', 'NEWER');
    await a.flush();
    a.close();
    // A second boot must not re-import the stale legacy copy over newer IndexedDB data.
    const b = await openPersistentStorage({ indexedDB: idb, legacy, dbName: 't3' });
    expect(b.getItem('repbound:save:player')).toBe('NEWER');
    b.close();
  });

  it('a temporary session can read existing device data without changing it or migrating legacy data', async () => {
    const indexedDB = new IDBFactory();
    const legacy = fakeLocalStorage({ 'repbound:last-slot': 'legacy' });
    const session = await openPersistentStorage({ indexedDB, legacy, sessionOnly: true });
    expect(session.backend).toBe('memory');
    expect(session.getItem('repbound:last-slot')).toBe('legacy');
    session.setItem('repbound:last-slot', 'temporary');
    await session.flush();
    session.close();
    expect(legacy.getItem('repbound:last-slot')).toBe('legacy');

    // A legacy update made after the temporary session opened remains eligible for normal migration.
    legacy.setItem('repbound:last-slot', 'current');
    const owner = await openPersistentStorage({ indexedDB, legacy });
    expect(owner.getItem('repbound:last-slot')).toBe('current');
    owner.setItem('repbound:last-slot', 'indexeddb');
    await owner.flush();
    owner.close();
    const copy = await openPersistentStorage({ indexedDB, legacy, sessionOnly: true });
    expect(copy.getItem('repbound:last-slot')).toBe('indexeddb');
    copy.removeItem('repbound:last-slot');
    await copy.flush();
    copy.close();
    const resumed = await openPersistentStorage({ indexedDB, legacy });
    expect(resumed.getItem('repbound:last-slot')).toBe('indexeddb');
    resumed.close();
    const legacyCopy = await openPersistentStorage({ indexedDB: null, legacy, sessionOnly: true });
    legacyCopy.removeItem('repbound:last-slot');
    await legacyCopy.flush();
    expect(legacy.getItem('repbound:last-slot')).toBe('current');
    legacyCopy.close();
  });

  it('falls back to localStorage, then memory, when IndexedDB is unavailable', async () => {
    const ls = fakeLocalStorage({ 'repbound:last-slot': 'player' });
    const a = await openPersistentStorage({ indexedDB: null, legacy: ls });
    expect(a.backend).toBe('localStorage');
    expect(a.getItem('repbound:last-slot')).toBe('player');
    a.setItem('repbound:x', '1');
    await a.flush();
    expect(ls.getItem('repbound:x')).toBe('1');
    const m = await openPersistentStorage({ indexedDB: null, legacy: null });
    expect(m.backend).toBe('memory');
  });

  it('works under SaveStore end to end (save, reopen, load)', async () => {
    const idb = new IDBFactory();
    const s1 = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't5' });
    const mem = createMemoryStorage();
    // Build a valid save through the real SaveStore on memory, then copy its keys across.
    const { newSave } = await import('../../src/core/save');
    const { generateDemoProfile } = await import('../../src/core/demo/profiles');
    const now = '2026-12-09T07:00:00+10:00';
    const demo = generateDemoProfile('day1', now);
    const save = newSave('player', demo.hero, now);
    expect(new SaveStore(mem).save(save, now).ok).toBe(true);
    const store1 = new SaveStore(s1);
    expect(store1.save(save, now).ok).toBe(true);
    await s1.flush();
    s1.close();
    const s2 = await openPersistentStorage({ indexedDB: idb, legacy: null, dbName: 't5' });
    const loaded = new SaveStore(s2).load('player', now);
    expect(loaded?.save.hero.name).toBe(demo.hero.name);
    s2.close();
  });
});

describe('outbox', () => {
  const T0 = 1_000_000;
  it('sends in order, keeps failures with exponential backoff, and does not let later ops overtake', async () => {
    const box = new Outbox(createMemoryStorage());
    box.enqueue('op1', 'submit-workouts', { n: 1 }, 'now');
    box.enqueue('op2', 'submit-workouts', { n: 2 }, 'now');
    const seen: string[] = [];
    let fail = true;
    const send = async (op: { id: string }): Promise<SendResult> => {
      seen.push(op.id);
      return fail ? { status: 'retry', error: 'offline' } : { status: 'ok' };
    };
    let r = await box.drain(send, T0, 'now');
    expect(r).toMatchObject({ sent: 0, retried: 1, remaining: 2 });
    expect(seen).toEqual(['op1']);
    expect(box.list()[0]!.notBefore).toBe(T0 + BACKOFF.baseMs);
    r = await box.drain(send, T0 + 1, 'now');
    expect(r.retried).toBe(0); // not due yet
    r = await box.drain(send, T0 + BACKOFF.baseMs, 'now');
    expect(box.list()[0]!.notBefore).toBe(T0 + BACKOFF.baseMs + 2 * BACKOFF.baseMs);
    fail = false;
    r = await box.drain(send, T0 + 10 * BACKOFF.baseMs, 'now');
    expect(r).toMatchObject({ sent: 2, remaining: 0 });
    expect(seen.slice(-2)).toEqual(['op1', 'op2']);
  });

  it('moves conflicts aside instead of overwriting, and the player decides', async () => {
    const box = new Outbox(createMemoryStorage());
    box.enqueue('a', 'profile', {}, 'now');
    const r = await box.drain(async () => ({ status: 'conflict', reason: 'server has newer data' }), T0, 'now');
    expect(r.conflicts).toBe(1);
    expect(box.size).toBe(0);
    expect(box.conflicts()[0]!.reason).toMatch(/newer/);
    box.retryConflict('a', T0);
    expect(box.size).toBe(1);
    expect(box.conflicts()).toEqual([]);
  });

  it('re-queuing the same client op id replaces it (idempotency key stays the same)', () => {
    const box = new Outbox(createMemoryStorage());
    box.enqueue('w1', 'submit-workouts', { v: 1 }, 't1');
    box.enqueue('w1', 'submit-workouts', { v: 2 }, 't2');
    expect(box.list()).toHaveLength(1);
    expect(box.list()[0]).toMatchObject({ id: 'w1', payload: { v: 2 }, createdAt: 't1' });
  });

  it('a corrupt outbox never breaks boot', () => {
    const st = createMemoryStorage();
    st.setItem('repbound:outbox', '{not json');
    expect(new Outbox(st).list()).toEqual([]);
  });
});
