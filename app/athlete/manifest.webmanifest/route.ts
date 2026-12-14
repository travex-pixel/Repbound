import manifest from '../../manifest';
import type { MetadataRoute } from 'next';

function athleteManifest(): MetadataRoute.Manifest {
  return {
    ...manifest(),
    id: '/athlete',
    start_url: '/athlete',
    name: 'REPBOUND Athlete',
    theme_color: '#101928',
    background_color: '#101928',
    description: 'Grow through sweat. Your real workouts shape your athlete.',
  };
}

export const dynamic = 'force-static';

export function GET() {
  return Response.json(athleteManifest(), { headers: { 'Content-Type': 'application/manifest+json' } });
}
