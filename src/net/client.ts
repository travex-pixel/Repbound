// Lazy browser client. Created only when configured; Local Demo Mode never imports a network client at runtime.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseConfig, type SupabaseConfig } from './config';
import type { SbClient } from './supabaseBackend';

let cached: { key: string; client: SupabaseClient } | null = null;

export function getSupabaseClient(cfg: SupabaseConfig | null = getSupabaseConfig()): SupabaseClient | null {
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.anonKey}`;
  if (cached?.key === key) return cached.client;
  const client = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  cached = { key, client };
  return client;
}

/** supabase-js satisfies the narrow SbClient port structurally; this is the one cast. */
export const asSbClient = (c: SupabaseClient): SbClient => c as unknown as SbClient;

/** Email magic link. No password is ever handled. Returns an error message or null. */
export async function signInWithEmail(client: SupabaseClient, email: string, redirectTo?: string): Promise<string | null> {
  const { error } = await client.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo } });
  return error ? error.message : null;
}
