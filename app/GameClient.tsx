'use client';
// Client boundary for the game: everything that touches the canvas, IndexedDB, audio or `window`
// loads here, with SSR disabled, so the server render is only the static boot screen.
import dynamic from 'next/dynamic';
import { BootScreen } from '../src/ui/BootScreen';

const GameApp = dynamic(() => import('../src/ui/GameRoot').then((m) => m.GameRoot), {
  ssr: false,
  loading: () => <BootScreen />,
});

export default function GameClient() {
  return <GameApp />;
}
