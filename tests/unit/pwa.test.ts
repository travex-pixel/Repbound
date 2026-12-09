import { describe, expect, it } from 'vitest';
import { NetworkOnly, StaleWhileRevalidate } from 'serwist';
import { buildRuntimeCaching, isApiUrl, isSupabaseUrl, STATIC_CACHE } from '../../app/pwa/rules';

const SUPA = 'https://proj.supabase.co';
const rules = buildRuntimeCaching(SUPA);

function handlerFor(url: string, init: { method?: string; headers?: Record<string, string>; destination?: string; mode?: string } = {}) {
  const u = new URL(url, 'https://app.test');
  const request = {
    method: init.method ?? 'GET',
    destination: init.destination ?? '',
    mode: init.mode ?? 'cors',
    headers: new Headers(init.headers),
  };
  const m = { request, url: u, sameOrigin: u.origin === 'https://app.test', event: undefined };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return rules.find((r) => (r.matcher as any)(m))!.handler;
}

describe('PWA runtime caching never stores private or API traffic', () => {
  it('/api/** is NetworkOnly', () => {
    for (const p of ['/api/anything', '/api', '/api/dev/x?y=1']) expect(handlerFor(p)).toBeInstanceOf(NetworkOnly);
    expect(isApiUrl(new URL('https://app.test/apiary'))).toBe(false);
  });
  it('Supabase hosts and the configured origin are NetworkOnly', () => {
    expect(handlerFor('https://abcd.supabase.co/rest/v1/profiles', { destination: 'image' })).toBeInstanceOf(NetworkOnly);
    expect(handlerFor(`${SUPA}/storage/v1/object/x.png`, { destination: 'image' })).toBeInstanceOf(NetworkOnly);
    expect(isSupabaseUrl(new URL('https://self-hosted.example/rest/v1/x'), 'https://self-hosted.example')).toBe(true);
    expect(handlerFor('https://self-hosted.example/x.png')).toBeInstanceOf(NetworkOnly);
  });
  it('requests with an Authorization header are NetworkOnly, even for static paths', () => {
    expect(handlerFor('/assets/index.json', { headers: { Authorization: 'Bearer x' } })).toBeInstanceOf(NetworkOnly);
    expect(handlerFor('/_next/static/a.js', { headers: { authorization: 'Bearer x' }, destination: 'script' })).toBeInstanceOf(NetworkOnly);
  });
  it('non-GET and cross-origin requests are never cached', () => {
    expect(handlerFor('/assets/x.png', { method: 'POST' })).toBeInstanceOf(NetworkOnly);
    expect(handlerFor('https://cdn.example/x.png', { destination: 'image' })).toBeInstanceOf(NetworkOnly);
  });
  it('same-origin static files use a prefixed runtime cache', () => {
    const h = handlerFor('/assets/heroes/a.png', { destination: 'image' });
    expect(h).toBeInstanceOf(StaleWhileRevalidate);
    expect(STATIC_CACHE.startsWith('repbound-')).toBe(true);
  });
});
