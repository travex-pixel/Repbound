import { NetworkOnly, StaleWhileRevalidate } from 'serwist';
import type { RuntimeCaching } from 'serwist';

/** Prefix of every cache this app owns. The activate step deletes only stale caches carrying it. */
export const CACHE_PREFIX = 'repbound';
export const PRECACHE_CACHE = `${CACHE_PREFIX}-precache`;
export const STATIC_CACHE = `${CACHE_PREFIX}-static-v1`;
/** Routes precached as the navigable shell (HTML). */
export const SHELL_URLS = ['/', '/athlete', '/athlete/manifest.webmanifest', '/artist-preview', '/~offline'] as const;
export const OFFLINE_URL = '/~offline';

interface Match {
  request: Pick<Request, 'method' | 'destination' | 'mode'> & { headers: Pick<Headers, 'has'> };
  url: URL;
  sameOrigin: boolean;
}

/** Supabase project hosts (any *.supabase.co / *.supabase.in) and the configured origin. */
export function isSupabaseUrl(url: URL, configuredOrigin?: string): boolean {
  const h = url.hostname.toLowerCase();
  if (h === 'supabase.co' || h.endsWith('.supabase.co') || h === 'supabase.in' || h.endsWith('.supabase.in')) return true;
  if (configuredOrigin) {
    try {
      if (new URL(configuredOrigin).origin === url.origin) return true;
    } catch {
      /* an invalid configured URL cannot match */
    }
  }
  return false;
}

/** Same-origin API routes: never cached. */
export const isApiUrl = (url: URL) => url.pathname === '/api' || url.pathname.startsWith('/api/');

/** True for anything that must always go to the network and never be stored. */
export function mustNotCache({ request, url }: Match, supabaseOrigin?: string): boolean {
  return request.headers.has('Authorization') || isApiUrl(url) || isSupabaseUrl(url, supabaseOrigin);
}

/** Cacheable at runtime: same-origin GET static files only (everything else is network only). */
export function isCacheableStatic(m: Match, supabaseOrigin?: string): boolean {
  if (mustNotCache(m, supabaseOrigin)) return false;
  if (!m.sameOrigin || m.request.method !== 'GET') return false;
  const p = m.url.pathname;
  return (
    p.startsWith('/assets/') ||
    p.startsWith('/_next/static/') ||
    p.startsWith('/icons/') ||
    ['style', 'script', 'font', 'image'].includes(m.request.destination)
  );
}

/**
 * Ordered runtime rules. First match wins, so the never-cache rule is first.
 * Precached URLs are served by the precache route before these run.
 */
export function buildRuntimeCaching(supabaseOrigin?: string): RuntimeCaching[] {
  return [
    { matcher: (m) => mustNotCache(m as Match, supabaseOrigin), handler: new NetworkOnly() },
    {
      matcher: (m) => isCacheableStatic(m as Match, supabaseOrigin),
      handler: new StaleWhileRevalidate({ cacheName: STATIC_CACHE }),
    },
    // Documents not in the precache: network only; the offline fallback applies if that fails.
    { matcher: ({ request }) => request.mode === 'navigate', handler: new NetworkOnly() },
    // Everything else (cross-origin, non-static): network only, never stored.
    { matcher: () => true, handler: new NetworkOnly() },
  ];
}
