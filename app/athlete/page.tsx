import GameClient from '../GameClient';
import type { Metadata } from 'next';
import { site } from '../social';

export const metadata: Metadata = {
  manifest: '/athlete/manifest.webmanifest',
  title: 'REPBOUND · Your athlete',
  openGraph: { ...site.openGraph, url: '/athlete' },
  robots: { index: false, follow: false },
};

export default function AthletePage() {
  return <GameClient athlete />;
}
