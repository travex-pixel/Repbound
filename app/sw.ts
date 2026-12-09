/// <reference lib="webworker" />
import { Serwist } from 'serwist';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';
import { CACHE_PREFIX, OFFLINE_URL, PRECACHE_CACHE, STATIC_CACHE, buildRuntimeCaching } from './pwa/rules';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

// Replaced at build time by app/serwist/[path]/route.ts (esbuild define); empty if unset.
const SUPABASE_ORIGIN = process.env.NEXT_PUBLIC_SUPABASE_URL;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // One stable, prefixed precache: a new deploy replaces entries by revision and drops the old ones.
  precacheOptions: { cacheName: PRECACHE_CACHE, cleanupOutdatedCaches: true },
  // Never skip waiting by ourselves: an update installs in the background and waits.
  // The page asks for it (SKIP_WAITING message) at a safe moment; see docs/DEPLOYMENT.md.
  skipWaiting: false,
  // Safe: only affects the first install (no previous worker) and an applied update.
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: buildRuntimeCaching(SUPABASE_ORIGIN),
  fallbacks: {
    entries: [{ url: OFFLINE_URL, matcher: ({ request }) => request.destination === 'document' }],
  },
});

// Remove only stale caches that carry this app's prefix. Never touches IndexedDB or localStorage.
self.addEventListener('activate', (event) => {
  const keep = new Set<string>([PRECACHE_CACHE, STATIC_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith(`${CACHE_PREFIX}-`) && !keep.has(k)).map((k) => caches.delete(k))),
    ),
  );
});

serwist.addEventListeners();
