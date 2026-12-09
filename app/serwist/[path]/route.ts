import { randomUUID } from 'node:crypto';
import { createSerwistRoute } from '@serwist/turbopack';
import { SHELL_URLS } from '../../pwa/rules';

// One revision per build: a new deploy changes every shell entry, so the old precache is replaced.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: 'app/sw.ts',
  useNativeEsbuild: true,
  // Defaults already cover .next/static/** and public/** (icons, assets/**, assets/index.json); add fonts.
  globPatterns: ['.next/static/**/*.{js,css,html,ico,png,svg,webp,json,webmanifest,woff,woff2}', 'public/**/*'],
  globIgnores: ['**/*.map', 'public/sw*.js', 'public/swe-worker-*.js', '**/_buildManifest.js', '**/_ssgManifest.js'],
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  additionalPrecacheEntries: SHELL_URLS.map((url) => ({ url, revision })),
  esbuildOptions: {
    define: { 'process.env.NEXT_PUBLIC_SUPABASE_URL': JSON.stringify(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '') },
  },
});
