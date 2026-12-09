'use client';
// "New version ready": app/SwRegister.tsx fires SW_UPDATE_EVENT once a new service worker is waiting. A UI that mounts
// later checks registration.waiting itself. Nothing reloads until the player taps Update (never mid-battle or mid-forge).
import { useEffect, useState } from 'react';

export const SW_UPDATE_EVENT = 'repbound:sw-update';

function applyWaiting(reg: ServiceWorkerRegistration): void {
  const sw = navigator.serviceWorker;
  sw.addEventListener('controllerchange', () => window.location.reload(), { once: true });
  reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
}

/** Returns an apply() for a waiting update, or null when there is none. */
export function useAppUpdate(): (() => void) | null {
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => {
    const onEvent = (e: Event) => {
      const fn = (e as CustomEvent<{ apply?: () => void }>).detail?.apply;
      if (typeof fn === 'function') setApply(() => fn);
    };
    window.addEventListener(SW_UPDATE_EVENT, onEvent);
    let live = true;
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistration().then((reg) => {
        if (live && reg?.waiting && navigator.serviceWorker.controller) setApply(() => () => applyWaiting(reg));
      }).catch(() => { /* no SW: nothing to update */ });
    }
    return () => { live = false; window.removeEventListener(SW_UPDATE_EVENT, onEvent); };
  }, []);
  return apply;
}
