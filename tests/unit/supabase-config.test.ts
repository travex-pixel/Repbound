import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { getSupabaseConfig, netMode, LOCAL_MODE_NOTE } from '../../src/net/config';

describe('getSupabaseConfig', () => {
  it('is null (Local Demo Mode) when either variable is absent or blank', () => {
    expect(getSupabaseConfig({})).toBeNull();
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull();
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).toBeNull();
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: '  ', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).toBeNull();
    expect(netMode({})).toBe('local-demo');
  });
  it('reads process.env by default (absent in the test environment -> local demo)', () => {
    const saved = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY];
    delete process.env.NEXT_PUBLIC_SUPABASE_URL; delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    try {
      expect(getSupabaseConfig()).toBeNull();
      process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.invalid'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-key';
      expect(getSupabaseConfig()).toEqual({ url: 'https://example.invalid', anonKey: 'test-key' });
    } finally {
      if (saved[0] === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = saved[0];
      if (saved[1] === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = saved[1];
    }
  });
  it('accepts https, and http only for localhost; trims a trailing slash; rejects junk', () => {
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: 'https://a.supabase.co/', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })?.url).toBe('https://a.supabase.co');
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).not.toBeNull();
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: 'http://evil.example', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).toBeNull();
    expect(getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: 'not a url', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).toBeNull();
    expect(netMode({ NEXT_PUBLIC_SUPABASE_URL: 'https://a.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' })).toBe('configured');
  });
  it('the local-mode label is the agreed wording', () => { expect(LOCAL_MODE_NOTE).toBe('Local mode — multiplayer is off'); });
});

describe('service role key', () => {
  const root = new URL('../../', import.meta.url).pathname;
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|jsx?|mjs|cjs|json|css|html)$/.test(n) ? [p] : [];
  });
  it('SUPABASE_SERVICE_ROLE_KEY is never referenced from src/ or app/ (only supabase/ and docs)', () => {
    const offenders = ['src', 'app'].flatMap((d) => { try { return walk(join(root, d)); } catch { return []; } })
      .filter((f) => readFileSync(f, 'utf8').includes('SUPABASE_SERVICE_ROLE_KEY'));
    expect(offenders).toEqual([]);
  });
  it('the scan works: the edge function does reference it', () => {
    expect(readFileSync(join(root, 'supabase/functions/submit-workouts/index.ts'), 'utf8')).toContain('SUPABASE_SERVICE_ROLE_KEY');
  });
  it('no NEXT_PUBLIC_ variable carries the service role key', () => {
    const files = ['src', 'app'].flatMap((d) => { try { return walk(join(root, d)); } catch { return []; } });
    expect(files.filter((f) => /NEXT_PUBLIC_\w*SERVICE/i.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
