// Development only: the asset index rebuilt from disk on every request, so artists see a new
// item folder after a page refresh (D15). In production this route does not exist (404).
import { join } from 'node:path';
import { buildAssetIndex } from '../../../../src/assets/indexer';

export const dynamic = 'force-dynamic';

export function GET(): Response {
  if (process.env.NODE_ENV !== 'development') return new Response('Not found', { status: 404 });
  const index = buildAssetIndex(join(process.cwd(), 'public', 'assets'));
  return Response.json(index, { headers: { 'Cache-Control': 'no-store' } });
}
