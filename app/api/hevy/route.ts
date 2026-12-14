import { publicPage } from '../../../src/core/workouts/hevy-share';
export async function POST(request: Request) {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  const len = Number(request.headers.get('content-length'));
  if (
    !len ||
    len > 64 ||
    request.headers.get('x-repbound') !== 'public-workout' ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return new Response(null, { status: 400, headers });
  try {
    const id = await request.text();
    if (!/^[A-Za-z0-9_-]{5,64}$/.test(id)) return new Response(null, { status: 400, headers });
    return Response.json({ csv: await publicPage(id) }, { headers });
  } catch {
    return new Response(null, { status: 422, headers });
  }
}
