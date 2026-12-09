'use client';
import { useEffect } from 'react';
import type { LabId } from './labs';

const LOADERS: Record<LabId, () => Promise<() => void>> = {
  riglab: () => import('../../../src/render/dev/riglab').then((m) => m.startRiglab),
  // envlab starts itself on import (it renders into #root).
  envlab: () => import('../../../src/render/dev/envlab').then(() => () => {}),
};

// Labs are imperative pages that own #host; start each once even under Strict Mode's double effects.
const started = new Set<string>();

export default function LabClient({ lab }: { lab: string }) {
  useEffect(() => {
    if (started.has(lab)) return;
    started.add(lab);
    void LOADERS[lab as LabId]?.().then((start) => start());
  }, [lab]);
  return (
    <div style={{ minHeight: '100svh', background: '#10142a', overflowX: 'hidden' }}>
      <div id="host" style={{ width: '100vw' }} />
      <div id="root" style={{ width: '100vw', height: '100svh' }} />
    </div>
  );
}
