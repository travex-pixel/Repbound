// In-process Postgres (PGlite) with the minimum Supabase stubs the migrations need. No credentials, no network.
// Stubs: schema auth, auth.users, auth.uid() reading the `request.jwt.claim.sub` setting, and the roles
// anon / authenticated / service_role (service_role has BYPASSRLS, as on Supabase).
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readdirSync, readFileSync } from 'node:fs';

const migrationsDir = new URL('../../../supabase/migrations/', import.meta.url);

export const STUB_SQL = `
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  raw_user_meta_data jsonb
);
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
do $$ begin
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
exception when duplicate_object then null; end $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
-- Supabase grants new public objects to these roles by default; the migration then revokes what it must.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

export function migrationFiles(): string[] {
  return readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
}

export async function createDb(): Promise<PGlite> {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(STUB_SQL);
  for (const f of migrationFiles()) await db.exec(readFileSync(new URL(f, migrationsDir), 'utf8'));
  return db;
}

export type Actor = 'anon' | 'service_role' | { user: string };

/** Run `fn` as an actor: SET ROLE + claim setting, always reset afterwards. */
export async function as<T>(db: PGlite, actor: Actor, fn: () => Promise<T>): Promise<T> {
  const role = actor === 'anon' ? 'anon' : actor === 'service_role' ? 'service_role' : 'authenticated';
  const sub = typeof actor === 'object' ? actor.user : '';
  await db.exec(`select set_config('request.jwt.claim.sub', '${sub}', false); set role ${role};`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
}

export async function newUser(db: PGlite, name: string): Promise<string> {
  const r = await db.query<{ id: string }>(`insert into auth.users (raw_user_meta_data) values ($1::jsonb) returning id`, [JSON.stringify({ display_name: name })]);
  return r.rows[0]!.id;
}
