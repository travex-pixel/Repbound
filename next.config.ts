import type { NextConfig } from 'next';
import { checkBuildEnvironment } from './scripts/check-build-env';
import { withSerwist } from '@serwist/turbopack';

if (process.env.NODE_ENV === 'production') {
  checkBuildEnvironment({
    NEXT_PUBLIC_TEST_HOOKS: process.env.NEXT_PUBLIC_TEST_HOOKS,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    VERCEL_ENV: process.env.VERCEL_ENV,
  });
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Do not write AGENTS.md into the repository on `next dev`.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The game is client-rendered inside small client boundaries; pages stay server components.
  images: { unoptimized: true },
  headers: async () => [
    { source: '/serwist/:path*', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
    {
      source: '/assets/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }],
    },
  ],
};

export default withSerwist(nextConfig);
