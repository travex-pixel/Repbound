import GameClient from '../GameClient';
import type { Metadata } from 'next';
import { site } from '../social';

const title = 'REPBOUND — Grow through sweat';
const description = 'Train in real life. Grow your athlete. Make it yours.';

export const metadata: Metadata = {
  manifest: '/athlete/manifest.webmanifest',
  title,
  description,
  openGraph: { ...site.openGraph, title, description, url: '/athlete' },
  twitter: { ...site.twitter, title, description },
  robots: { index: false, follow: false },
};

export default function AthletePage() {
  return <GameClient athlete />;
}
