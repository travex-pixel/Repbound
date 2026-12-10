'use client';

import { useEffect } from 'react';
import { SerwistProvider, useSerwist } from '@serwist/turbopack/react';

import { applyWorkerUpdate, SW_UPDATE_EVENT } from '../src/ui/useAppUpdate';

/** Window event fired when a new version has installed and is waiting. detail: { apply(): void }. */
export { SW_UPDATE_EVENT };

function UpdateSignal() {
  const { serwist } = useSerwist();
  useEffect(() => {
    if (!serwist) return;
    const onWaiting = ({ sw }: { sw?: ServiceWorker }) => {
      if (!sw) return;
      const apply = () => applyWorkerUpdate(sw);
      window.dispatchEvent(new CustomEvent(SW_UPDATE_EVENT, { detail: { apply } }));
    };
    serwist.addEventListener('waiting', onWaiting);
    return () => serwist.removeEventListener('waiting', onWaiting);
  }, [serwist]);
  return null;
}

/** Registers the service worker (production only) and signals updates; never reloads by itself. */
export default function SwRegister() {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      disable={process.env.NODE_ENV !== 'production'}
      reloadOnOnline={false}
      cacheOnNavigation={false}
    >
      <UpdateSignal />
    </SerwistProvider>
  );
}
