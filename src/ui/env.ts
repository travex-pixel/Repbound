declare const process: { env: { NODE_ENV?: string; NEXT_PUBLIC_TEST_HOOKS?: string } };

/**
 * Test hooks (window.__REPBOUND_TEST__): development builds, or a build made with
 * NEXT_PUBLIC_TEST_HOOKS=1 for end-to-end runs. Never switchable from a URL in production. The hook
 * only drives this device's local game (fixtures, clock, canvas freeze/step); it cannot reach any
 * server rule, because outcomes that matter to other players are computed server-side.
 */
export function isDebug(): boolean {
  try {
    return process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_TEST_HOOKS === '1';
  } catch {
    return false;
  }
}
