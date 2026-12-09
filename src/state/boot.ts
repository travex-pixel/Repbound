// Browser runtime assembly: persistent storage (IndexedDB → localStorage → memory), the game store,
// the outbox and flush-on-hide. The UI shell calls bootRuntime() once inside its client boundary.
import { createClock, type Clock } from './clock';
import { Outbox } from './outbox';
import { openPersistentStorage, type PersistentStorage } from './persistentStorage';
import { GameStore } from './store';

export interface GameRuntime {
  store: GameStore;
  storage: PersistentStorage;
  outbox: Outbox;
  clock: Clock;
  /** Plain-words storage warnings for the UI (memory-only mode, quota, failed writes). */
  warnings(): string[];
  dispose(): void;
}

export async function bootRuntime(opts: { clock?: Clock; sessionOnly?: boolean; indexedDB?: IDBFactory | null } = {}): Promise<GameRuntime> {
  const warnings: string[] = [];
  const note = (m: string) => { if (!warnings.includes(m)) warnings.push(m); };
  let indexedDB = opts.indexedDB;
  if (indexedDB === undefined) {
    try { indexedDB = globalThis.indexedDB; } catch { indexedDB = null; }
  }
  const storage = await openPersistentStorage({ indexedDB, sessionOnly: opts.sessionOnly, onError: note });
  if (storage.backend === 'memory') note('This browser is not letting REPBOUND save (private mode or storage blocked). Progress lasts until the tab closes; use Export in Settings to keep it.');
  const clock = opts.clock ?? createClock();
  const store = new GameStore(storage, clock);
  const outbox = new Outbox(storage);

  // Commit pending writes whenever the page may be about to go away. pagehide covers iOS Safari,
  // where unload and beforeunload are unreliable.
  const flush = () => { void storage.flush(); };
  const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', onVis);

  return {
    store, storage, outbox, clock,
    warnings: () => [...warnings, ...(storage.lastError ? [storage.lastError] : [])],
    dispose() {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
      void storage.flush().finally(() => storage.close());
    },
  };
}

/**
 * Ask the browser to keep REPBOUND's storage when space runs low. Call after the player has made a
 * hero (an engaged moment): some browsers show a prompt, and some grant it silently. Best-effort.
 */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch { return false; }
}
