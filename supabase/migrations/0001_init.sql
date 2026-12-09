-- REPBOUND private alpha: schema, constraints, indexes and row-level security.
-- CONTRACT ONLY: written to docs/MULTIPLAYER.md; not run against a database in the environment that authored it.
--
-- Trust model
--   * workouts are private to their owner, written only by the edge function `submit-workouts`, and
--     self-reported unless the service role marks them otherwise.
--   * hero_snapshots, challenges and battles are written ONLY by the service role (edge function
--     `resolve-challenge` / `publish-snapshot`), which recomputes everything from the workout ledger.
--   * friends see a public hero card and shared challenge results. Never raw workouts.
-- Every table has RLS enabled and at least one policy. Policies use (select auth.uid()) so Postgres
-- evaluates it once per statement.

create extension if not exists pgcrypto;

-- ───────────────────────── helpers ─────────────────────────

-- 6 characters from an alphabet without 0/O/1/I/L (matches FRIEND_CODE_ALPHABET in src/core/social/backend.ts).
create or replace function public.gen_friend_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
  i int;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles p where p.friend_code = code);
  end loop;
  return code;
end $$;

-- ───────────────────────── profiles ─────────────────────────

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Wanderer' check (char_length(display_name) between 1 and 24),
  friend_code  text not null unique default public.gen_friend_code() check (friend_code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  -- Cosmetic and preference only: { appearance, loadout }. The edge function clamps the loadout to what the
  -- ledger has unlocked and ignores any claimed stats or items.
  hero_config  jsonb not null default '{}'::jsonb check (pg_column_size(hero_config) < 2048),
  created_at   timestamptz not null default now()
);

-- Create the profile when a user signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(left(new.raw_user_meta_data ->> 'display_name', 24), ''), 'Wanderer'));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── friendships ─────────────────────────

create table public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at   timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
-- One friendship per unordered pair.
create unique index friendships_pair_idx on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee_idx on public.friendships (addressee_id, status);
create index friendships_requester_idx on public.friendships (requester_id, status);

-- True when a and b are accepted friends. SECURITY DEFINER so policies on other tables can call it without
-- opening friendships to arbitrary reads.
create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b) or (f.requester_id = b and f.addressee_id = a))
  );
$$;

-- Add a friend by their code. The caller never learns anything about a code's owner beyond success.
create or replace function public.add_friend_by_code(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  target uuid;
  fid uuid;
begin
  if me is null then raise exception 'not authenticated'; end if;
  select p.id into target from public.profiles p where p.friend_code = upper(regexp_replace(code, '[\s-]', '', 'g'));
  if target is null or target = me then raise exception 'No friend found with that code.'; end if;
  insert into public.friendships (requester_id, addressee_id) values (me, target)
    on conflict (least(requester_id, addressee_id), greatest(requester_id, addressee_id)) do nothing
    returning id into fid;
  if fid is null then
    select f.id into fid from public.friendships f
      where least(f.requester_id, f.addressee_id) = least(me, target) and greatest(f.requester_id, f.addressee_id) = greatest(me, target);
  end if;
  return fid;
end $$;

-- ───────────────────────── workouts (owner only) ─────────────────────────

create table public.workouts (
  owner_id      uuid not null references public.profiles (id) on delete cascade,
  id            text not null check (char_length(id) between 1 and 64),
  -- Idempotency key: the client's operation id from its offline outbox. A retried submission with the same
  -- (owner_id, client_op_id) or (owner_id, id) is a no-op, so replays never double-credit.
  client_op_id  text not null check (char_length(client_op_id) between 1 and 64),
  performed_at  timestamptz not null,
  data          jsonb not null check (pg_column_size(data) < 8192),  -- the full Workout from src/core/types.ts
  -- Manual entries are self-reported. Only the service role (a verified import) may store false.
  self_reported boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (owner_id, id),
  unique (owner_id, client_op_id)
);
create index workouts_owner_time_idx on public.workouts (owner_id, performed_at desc);

-- ───────────────────────── hero_snapshots (server-written) ─────────────────────────

create table public.hero_snapshots (
  owner_id      uuid primary key references public.profiles (id) on delete cascade,
  card          jsonb not null check (pg_column_size(card) < 65536),  -- PublicHeroCard: never workouts
  rules_version int not null,
  sim_version   int not null,
  snapshot_at   timestamptz not null default now()
);

-- ───────────────────────── challenges (server-written) ─────────────────────────

create table public.challenges (
  id            uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.profiles (id) on delete cascade,
  opponent_id   uuid not null references public.profiles (id) on delete cascade,
  mode          text not null check (mode in ('friendly', 'balanced')),
  status        text not null default 'pending' check (status in ('pending', 'resolved', 'failed')),
  seed          bigint not null check (seed between 0 and 4294967295),  -- chosen by the server, never the client
  setup         jsonb,   -- BattleSetup as built by the server
  result        jsonb,   -- summary: winner, ticks, BattleResult.summary (events are replayed from setup)
  rules_version int,
  sim_version   int,
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz,
  check (challenger_id <> opponent_id),
  check ((status = 'resolved') = (resolved_at is not null))
);
create index challenges_challenger_idx on public.challenges (challenger_id, created_at desc);
create index challenges_opponent_idx on public.challenges (opponent_id, created_at desc);

-- ───────────────────────── battles (server-written) ─────────────────────────

create table public.battles (
  id            uuid primary key default gen_random_uuid(),
  challenge_id  uuid not null unique references public.challenges (id) on delete cascade,
  challenger_id uuid not null references public.profiles (id) on delete cascade,
  opponent_id   uuid not null references public.profiles (id) on delete cascade,
  winner        text not null check (winner in ('a', 'b', 'draw')),  -- a = challenger
  record        jsonb not null check (pg_column_size(record) < 65536),  -- BattleRecord without the event log
  created_at    timestamptz not null default now()
);
create index battles_challenger_idx on public.battles (challenger_id, created_at desc);
create index battles_opponent_idx on public.battles (opponent_id, created_at desc);

-- ───────────────────────── privileges ─────────────────────────
-- Start from nothing for the browser roles, then grant exactly what the policies below use.

revoke all on public.profiles, public.friendships, public.workouts, public.hero_snapshots, public.challenges, public.battles from anon;
revoke all on public.profiles, public.friendships, public.workouts, public.hero_snapshots, public.challenges, public.battles from authenticated;

grant select on public.profiles, public.friendships, public.hero_snapshots, public.challenges, public.battles to authenticated;
grant update (display_name, hero_config) on public.profiles to authenticated;
grant update (status) on public.friendships to authenticated;
grant delete on public.friendships to authenticated;
grant select on public.workouts to authenticated;

-- Server-authoritative tables: no client writes of any kind. Explicit, so a later broad GRANT cannot reopen them.
revoke insert, update, delete on public.workouts from authenticated;
revoke insert, update, delete on public.hero_snapshots from authenticated;
revoke insert, update, delete on public.challenges from authenticated;
revoke insert, update, delete on public.battles from authenticated;

revoke execute on function public.add_friend_by_code(text) from public, anon;
grant execute on function public.add_friend_by_code(text) to authenticated;
revoke execute on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- ───────────────────────── row-level security ─────────────────────────

alter table public.profiles       enable row level security;
alter table public.friendships    enable row level security;
alter table public.workouts       enable row level security;
alter table public.hero_snapshots enable row level security;
alter table public.challenges     enable row level security;
alter table public.battles        enable row level security;

-- profiles: you and your accepted friends can read; you can rename yourself. Rows are created by the signup trigger.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.are_friends(id, (select auth.uid())));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- friendships: parties read; the addressee may accept (status only, via column grant); either party may remove.
-- Rows are created only by add_friend_by_code.
create policy friendships_select on public.friendships for select to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));
create policy friendships_accept on public.friendships for update to authenticated
  using (addressee_id = (select auth.uid()) and status = 'pending')
  with check (addressee_id = (select auth.uid()) and status in ('accepted', 'blocked'));
create policy friendships_delete on public.friendships for delete to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

-- workouts: strictly owner-only reads; friends have NO policy, so they can never read a row. Writes go only
-- through the `submit-workouts` edge function (service role), which validates, forces self_reported = true for
-- manual entries, and dedupes on the idempotency keys. A client therefore cannot claim a workout is verified.
create policy workouts_select_own on public.workouts for select to authenticated
  using (owner_id = (select auth.uid()));

-- hero_snapshots: read-only for the owner and friends. No insert/update policy exists; the service role bypasses RLS.
create policy hero_snapshots_select on public.hero_snapshots for select to authenticated
  using (owner_id = (select auth.uid()) or public.are_friends(owner_id, (select auth.uid())));

-- challenges and battles: read-only for the two participants. Written only by the edge function.
create policy challenges_select on public.challenges for select to authenticated
  using (challenger_id = (select auth.uid()) or opponent_id = (select auth.uid()));
create policy battles_select on public.battles for select to authenticated
  using (challenger_id = (select auth.uid()) or opponent_id = (select auth.uid()));
