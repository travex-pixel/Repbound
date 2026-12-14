'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { requestDeviceWriter, type WriterAccess } from '../src/state/writer';
import { BootScreen } from '../src/ui/BootScreen';

const GameApp = dynamic(() => import('../src/ui/GameRoot').then((m) => m.GameRoot), {
  ssr: false,
  loading: () => <BootScreen />,
});

const Athlete = dynamic(() => import('../src/ui/athlete/Pilot').then(m => m.Pilot), {
  ssr: false, loading: () => <BootScreen message="Getting your athlete ready…" />,
});

// Share both requests across React Strict Mode remounts. A waiting tab never opens a storage mirror.
let initialAccess: Promise<WriterAccess> | null = null;
let queuedAccess: Promise<WriterAccess> | null = null;

export default function GameClient({ athlete = false }: { athlete?: boolean }) {
  const [access, setAccess] = useState<WriterAccess | null>(null);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    let active = true;
    async function acquire() {
      const initial = await (initialAccess ??= requestDeviceWriter(false));
      if (!active) return;
      setAccess(initial);
      if (initial === 'waiting') {
        const granted = await (queuedAccess ??= requestDeviceWriter(true));
        if (active) setAccess(granted);
      }
    }
    void acquire();
    return () => { active = false; };
  }, []);
  if (athlete && access === 'owner') return <Athlete />;
  if (athlete && access === 'unavailable') return <BootScreen message="Open this link in Safari or Chrome to protect your training history. No save was opened." />;
  if (access === 'owner' || temporary) return <GameApp temporary={temporary} />;
  if (athlete && access === 'waiting') return <BootScreen message="Your athlete is open in another tab. Close that tab to continue here. Your latest save will load automatically." />;
  if (access === 'waiting') return <BootScreen message="Your hero is open in another tab. Close that tab to continue here. Your latest save will load automatically." />;
  if (access === 'unavailable') return (
    <BootScreen message="This browser cannot protect shared saves. You can play a temporary copy and export it from Settings before closing.">
      <button className="min-h-tap rounded-lg bg-ember px-5 font-bold text-ink" onClick={() => setTemporary(true)}>Play a temporary copy</button>
    </BootScreen>
  );
  return athlete ? <BootScreen message="Getting your athlete ready…" /> : <BootScreen />;
}
