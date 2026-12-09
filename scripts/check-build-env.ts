interface BuildEnvironment {
  NEXT_PUBLIC_TEST_HOOKS?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  VERCEL_ENV?: string;
}

/** Test builds may use local fixtures; deployed clients must never expose the test API. */
export function checkBuildEnvironment(env: BuildEnvironment) {
  if (env.NEXT_PUBLIC_TEST_HOOKS !== '1') return;
  if (env.VERCEL_ENV && env.VERCEL_ENV !== 'development') {
    throw new Error('Unset NEXT_PUBLIC_TEST_HOOKS before building a Vercel deployment.');
  }

  const endpoint = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!endpoint) return;
  if (!URL.canParse(endpoint)) throw new Error('Invalid Supabase URL in test-hook build.');
  const host = new URL(endpoint).hostname;
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) {
    throw new Error('A test-hook build requires Local Demo Mode or a loopback Supabase URL.');
  }
}
