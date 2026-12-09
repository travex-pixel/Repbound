// Environment and mode. Only the two public NEXT_PUBLIC_ names are ever read here. The service role key is a
// server-only secret that lives in supabase/ (edge functions); tests/unit/supabase-config.test.ts fails if src/ or app/ mention it.
// The accesses below are literal `process.env.NEXT_PUBLIC_*` so Next.js can inline them into the client bundle.

export interface SupabaseConfig { url: string; anonKey: string }

export type NetMode = 'local-demo' | 'configured';

export const LOCAL_MODE_NOTE = 'Local mode — multiplayer is off';

export interface SupabaseEnv { NEXT_PUBLIC_SUPABASE_URL?: string; NEXT_PUBLIC_SUPABASE_ANON_KEY?: string }

function fromProcess(): SupabaseEnv {
  if (typeof process === 'undefined') return {};
  return { NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY };
}

/** The config, or null (Local Demo Mode) when either value is missing or not a usable URL. */
export function getSupabaseConfig(env: SupabaseEnv = fromProcess()): SupabaseConfig | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    const u = new URL(url);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return null;
  } catch { return null; }
  return { url: url.replace(/\/+$/, ''), anonKey };
}

export function netMode(env?: SupabaseEnv): NetMode {
  return getSupabaseConfig(env) ? 'configured' : 'local-demo';
}
