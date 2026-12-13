import { expect, it } from 'vitest';
import { checkBuildEnvironment } from '../../scripts/check-build-env';

it.each(['production', 'preview', 'staging'])('rejects test hooks in a %s deployment', VERCEL_ENV => {
  expect(() => checkBuildEnvironment({ VERCEL_ENV, NEXT_PUBLIC_TEST_HOOKS: '1' })).toThrow(/Unset NEXT_PUBLIC_TEST_HOOKS/);
  expect(() => checkBuildEnvironment({ VERCEL_ENV })).not.toThrow();
});

it('allows local test builds and rejects remote Supabase endpoints', () => {
  const env = { NEXT_PUBLIC_TEST_HOOKS: '1' };
  expect(() => checkBuildEnvironment(env)).not.toThrow();
  expect(() => checkBuildEnvironment({ ...env, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' })).not.toThrow();
  expect(() => checkBuildEnvironment({ ...env, NEXT_PUBLIC_SUPABASE_URL: 'https://example.com' })).toThrow(/loopback/);
});
