import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import LabClient from './LabClient';
import { LAB_IDS } from './labs';

export const metadata: Metadata = { title: 'REPBOUND — lab', robots: { index: false } };

export function generateStaticParams() {
  return LAB_IDS.map((lab) => ({ lab }));
}
export const dynamicParams = false;

export default async function LabPage({ params }: { params: Promise<{ lab: string }> }) {
  const { lab } = await params;
  if (!(LAB_IDS as readonly string[]).includes(lab)) notFound();
  return <LabClient lab={lab} />;
}
