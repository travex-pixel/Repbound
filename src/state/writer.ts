// Live documents keep the lock even while hidden. The browser releases it when the document ends.
// A successor must read IndexedDB after acquiring it, never reuse a mirror opened while waiting.
export type WriterAccess = 'owner' | 'waiting' | 'unavailable';

export function requestDeviceWriter(wait: boolean): Promise<WriterAccess> {
  return new Promise(resolve => {
    try {
      const locks = navigator.locks;
      if (!locks) { resolve('unavailable'); return; }
      void locks.request('repbound:device-writer', { ifAvailable: !wait }, lock => {
        if (!lock) { resolve('waiting'); return; }
        resolve('owner');
        return new Promise<void>(() => { /* The document owns the save through its final pagehide flush. */ });
      }).catch(() => resolve('unavailable'));
    } catch { resolve('unavailable'); }
  });
}
