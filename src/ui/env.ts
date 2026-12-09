declare const process: { env: { NODE_ENV?: string } };

/** Debug mode: non-production builds or ?debug=1. No bundler-specific APIs (works under Vite and Next). */
export function isDebug(): boolean {
  let dev = false;
  try { dev = process.env.NODE_ENV !== 'production'; } catch { /* no process global */ }
  const q = typeof location !== 'undefined' && /[?&]debug=1\b/.test(location.search);
  return dev || q;
}
