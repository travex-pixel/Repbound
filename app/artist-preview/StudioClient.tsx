'use client';
import dynamic from 'next/dynamic';
import { BootScreen } from '../../src/ui/BootScreen';

const ArtistStudio = dynamic(() => import('../../src/studio/ArtistStudio').then((m) => m.ArtistStudio), {
  ssr: false,
  loading: () => <BootScreen message="Opening the Artist Studio…" />,
});

export default function StudioClient() {
  return <ArtistStudio />;
}
