import type { Metadata } from 'next';
import StudioClient from './StudioClient';

export const metadata: Metadata = { title: 'REPBOUND — Artist Studio', robots: { index: false } };

export default function ArtistPreviewPage() {
  return <StudioClient />;
}
