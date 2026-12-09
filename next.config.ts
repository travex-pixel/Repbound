import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Do not write AGENTS.md into the repository on `next dev`.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The game is client-rendered inside small client boundaries; pages stay server components.
  images: { unoptimized: true },
  headers: async () => [
    {
      source: '/assets/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }],
    },
  ],
};

export default nextConfig;
