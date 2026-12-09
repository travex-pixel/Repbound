import { expect, it, vi } from 'vitest';
import { corsHeaders } from '@supabase/supabase-js/cors';
import { withGameCors } from '../../supabase/functions/_shared/cors';

const game = 'https://repbound.vercel.app';
const endpoint = 'https://example.invalid/functions/v1/submit-workouts';
const handler = () => new Response('unauthenticated', { status: 401 });

it('answers browser preflight before authentication and covers Supabase request headers', async () => {
  const handle = vi.fn(async () => handler());
  const res = await withGameCors(handle)(new Request(endpoint, { method: 'OPTIONS', headers: { Origin: game } }));
  expect(res.status).toBe(204);
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe(game);
  expect(res.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  expect(res.headers.get('Access-Control-Allow-Headers')?.split(', ')).toEqual(
    expect.arrayContaining(corsHeaders['Access-Control-Allow-Headers'].split(', ')),
  );
  expect(handle).not.toHaveBeenCalled();
});

it('preserves the failure response and exposes it only to an allowed browser origin', async () => {
  const handle = vi.fn(async () => handler());
  const local = 'http://localhost:3000';
  const serve = withGameCors(handle, local);
  for (const [origin, status] of [[game, 401], [local, 401], ['https://other.example', 403], ['', 401]] as const) {
    const res = await serve(new Request(endpoint, { method: 'POST', headers: origin ? { Origin: origin } : {} }));
    expect(res.status).toBe(status);
    expect(res.headers.get('Vary')).toContain('Origin');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(status === 401 && origin ? origin : null);
  }
  expect(handle).toHaveBeenCalledTimes(3);
});
