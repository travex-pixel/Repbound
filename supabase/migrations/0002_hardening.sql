-- REPBOUND hardening (docs/DEFECTS.md D-016 to D-019). Applies on top of 0001_init.sql.
-- CONTRACT ONLY, like 0001: proven with PGlite (tests/unit/hardening-sql.test.ts), not run on a Supabase project.
--
--   1. rate_limits + rate_take(): an atomic fixed-window counter (one upsert statement, so concurrent callers
--      serialise on the row lock instead of counting then inserting).
--   2. submit_workout_rows / edit_workout_row / delete_workout_row: the only way workouts change. Service role
--      only. They enforce the daily quota, the total cap, the backdating window and optimistic versions.
--   3. Friends: only the addressee may delete a blocked row; add_friend_by_code is rate limited; requesters are
--      named to the addressee through incoming_friend_requests(); policies use are_friends_with_me(), and the
--      two-argument are_friends(a, b) is no longer callable by signed-in users.
--   4. hero_config is shape-checked on write (hero_config_valid).

-- ───────────────────────── rate limits ─────────────────────────

create table public.rate_limits (
  owner_id     uuid not null references public.profiles (id) on delete cascade,
  bucket       text not null check (char_length(bucket) between 1 and 40),
  window_start timestamptz not null default now(),
  used         int not null check (used >= 0),
  primary key (owner_id, bucket)
);
alter table public.rate_limits enable row level security;
-- Nobody signed in reads or writes counters: only the security definer functions below (and the service role).
create policy rate_limits_none on public.rate_limits for select to authenticated using (false);
revoke all on public.rate_limits from anon, authenticated;

-- Take `p_cost` units from a fixed window. True when granted, false when the window is full.
-- A single INSERT ... ON CONFLICT DO UPDATE ... WHERE: the row lock taken by the conflict makes the check and the
-- increment one atomic step, so parallel callers cannot all pass a count and then all insert.
create or replace function public.rate_take(p_owner uuid, p_bucket text, p_limit int, p_window_secs int, p_cost int default 1)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare v_used int;
begin
  if p_limit < 1 or p_window_secs < 1 or p_cost < 0 then raise exception 'bad rate arguments'; end if;
  if p_cost > p_limit then return false; end if;
  insert into public.rate_limits as r (owner_id, bucket, window_start, used)
  values (p_owner, p_bucket, now(), p_cost)
  on conflict (owner_id, bucket) do update
    set window_start = case when r.window_start <= now() - make_interval(secs => p_window_secs) then now() else r.window_start end,
        used         = case when r.window_start <= now() - make_interval(secs => p_window_secs) then p_cost else r.used + p_cost end
    where r.window_start <= now() - make_interval(secs => p_window_secs) or r.used + p_cost <= p_limit
  returning used into v_used;
  return v_used is not null;
end $$;

revoke execute on function public.rate_take(uuid, text, int, int, int) from public, anon, authenticated;
grant execute on function public.rate_take(uuid, text, int, int, int) to service_role;

-- ───────────────────────── workouts: versions and the write functions ─────────────────────────

alter table public.workouts
  add column version int not null default 1,
  add column last_op_id text;  -- the op that last changed the row, so a replayed edit is recognised

-- Add workouts. p_rows: [{ opId, id, performedAt, data }]. Returns { error } for a refused batch, else
-- { results: [{ opId, status, version? }] } with status stored | duplicate | conflict | out_of_window | invalid.
--   duplicate: the id is already stored with identical content (a replay: nothing changes).
--   conflict : the id (or op id) is known with different content.
-- The per-owner advisory lock serialises submissions for one account, so the total-cap and quota checks and the
-- inserts cannot interleave with another request from the same account.
create or replace function public.submit_workout_rows(
  p_owner uuid, p_rows jsonb, p_daily_quota int, p_total_cap int, p_backdate_days int, p_future_skew_secs int default 86400
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  r jsonb; ex record; at_ timestamptz; st text; n_new int := 0; total int; seen text[] := '{}';
  plan jsonb := '[]'::jsonb; results jsonb := '[]'::jsonb; ver int;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'rows must be an array'; end if;
  perform pg_advisory_xact_lock(hashtextextended('submit:' || p_owner::text, 0));

  for r in select * from jsonb_array_elements(p_rows) loop
    st := null; ver := null;
    if jsonb_typeof(r) <> 'object' or jsonb_typeof(r -> 'opId') <> 'string' or jsonb_typeof(r -> 'id') <> 'string'
       or jsonb_typeof(r -> 'data') <> 'object' or jsonb_typeof(r -> 'performedAt') <> 'string'
       or char_length(r ->> 'opId') not between 1 and 64 or char_length(r ->> 'id') not between 1 and 64
       or pg_column_size(r -> 'data') >= 8192 then
      st := 'invalid';
    else
      begin at_ := (r ->> 'performedAt')::timestamptz; exception when others then at_ := null; end;
      if at_ is null then st := 'invalid';
      elsif (r ->> 'id') = any (seen) then st := 'duplicate';  -- repeated inside one batch: the first one decides
      else
        select w.version, w.data, w.id, w.client_op_id into ex from public.workouts w
          where w.owner_id = p_owner and (w.id = r ->> 'id' or w.client_op_id = r ->> 'opId') limit 1;
        if found then
          if ex.id = r ->> 'id' and ex.data = r -> 'data' then st := 'duplicate'; ver := ex.version;
          else st := 'conflict'; ver := ex.version; end if;
        elsif at_ < now() - make_interval(days => p_backdate_days) or at_ > now() + make_interval(secs => p_future_skew_secs) then
          st := 'out_of_window';
        else st := 'stored'; n_new := n_new + 1; end if;
        seen := seen || (r ->> 'id');
      end if;
    end if;
    plan := plan || jsonb_build_array(jsonb_build_object('row', r, 'status', st, 'version', ver, 'at', at_));
  end loop;

  if n_new > 0 then
    select count(*) into total from public.workouts where owner_id = p_owner;
    if total + n_new > p_total_cap then return jsonb_build_object('error', 'cap'); end if;
    if not public.rate_take(p_owner, 'workout-rows', p_daily_quota, 86400, n_new) then return jsonb_build_object('error', 'quota'); end if;
  end if;

  for r in select * from jsonb_array_elements(plan) loop
    ver := (r ->> 'version')::int;
    if r ->> 'status' = 'stored' then
      insert into public.workouts (owner_id, id, client_op_id, performed_at, data, self_reported, last_op_id)
      values (p_owner, r -> 'row' ->> 'id', r -> 'row' ->> 'opId', (r ->> 'at')::timestamptz, r -> 'row' -> 'data', true, r -> 'row' ->> 'opId');
      ver := 1;
    end if;
    results := results || jsonb_build_array(jsonb_build_object('opId', r -> 'row' ->> 'opId', 'status', r ->> 'status', 'version', ver));
  end loop;
  return jsonb_build_object('results', results);
end $$;

-- Edit one workout. Applies only when the stored version equals p_base_version (else status 'conflict' and the
-- current version). Replaying the same op id after a lost response is recognised and changes nothing.
-- The performed_at window is checked only when the date actually moves, so an honest edit of an old workout works.
create or replace function public.edit_workout_row(
  p_owner uuid, p_op_id text, p_id text, p_base_version int, p_performed_at timestamptz, p_data jsonb,
  p_backdate_days int, p_future_skew_secs int default 86400
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare cur record;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' or p_data ->> 'id' is distinct from p_id or pg_column_size(p_data) >= 8192
     or p_performed_at is null or p_op_id is null or char_length(p_op_id) not between 1 and 64 then
    return jsonb_build_object('status', 'invalid');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('submit:' || p_owner::text, 0));
  select * into cur from public.workouts where owner_id = p_owner and id = p_id for update;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if cur.last_op_id = p_op_id then return jsonb_build_object('status', 'ok', 'version', cur.version, 'replayed', true); end if;
  if cur.version <> p_base_version then return jsonb_build_object('status', 'conflict', 'version', cur.version); end if;
  if p_performed_at <> cur.performed_at
     and (p_performed_at < now() - make_interval(days => p_backdate_days) or p_performed_at > now() + make_interval(secs => p_future_skew_secs)) then
    return jsonb_build_object('status', 'out_of_window');
  end if;
  update public.workouts set data = p_data, performed_at = p_performed_at, version = version + 1, last_op_id = p_op_id, updated_at = now()
    where owner_id = p_owner and id = p_id returning version into cur.version;
  return jsonb_build_object('status', 'ok', 'version', cur.version);
end $$;

-- Delete one workout, with the same version rule. A workout that is already gone is success (a replay).
create or replace function public.delete_workout_row(p_owner uuid, p_id text, p_base_version int)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare cur record;
begin
  perform pg_advisory_xact_lock(hashtextextended('submit:' || p_owner::text, 0));
  select * into cur from public.workouts where owner_id = p_owner and id = p_id for update;
  if not found then return jsonb_build_object('status', 'ok', 'gone', true); end if;
  if cur.version <> p_base_version then return jsonb_build_object('status', 'conflict', 'version', cur.version); end if;
  delete from public.workouts where owner_id = p_owner and id = p_id;
  return jsonb_build_object('status', 'ok');
end $$;

revoke execute on function public.submit_workout_rows(uuid, jsonb, int, int, int, int) from public, anon, authenticated;
revoke execute on function public.edit_workout_row(uuid, text, text, int, timestamptz, jsonb, int, int) from public, anon, authenticated;
revoke execute on function public.delete_workout_row(uuid, text, int) from public, anon, authenticated;
grant execute on function public.submit_workout_rows(uuid, jsonb, int, int, int, int) to service_role;
grant execute on function public.edit_workout_row(uuid, text, text, int, timestamptz, jsonb, int, int) to service_role;
grant execute on function public.delete_workout_row(uuid, text, int) to service_role;

-- ───────────────────────── hero_config shape ─────────────────────────
-- Mirrors sanitizeAppearance and sanitizeLoadout (src/core): the database rejects what the edge functions would
-- have to repair. Unknown keys are rejected, indices are whole numbers below 1e6, build and height are 0..1.

create or replace function public._hero_num(v jsonb, lo numeric, hi numeric, whole boolean) returns boolean
language plpgsql immutable set search_path = '' as $$
declare n numeric;
begin
  if jsonb_typeof(v) <> 'number' then return false; end if;
  n := (v #>> '{}')::numeric;
  if n < lo or n > hi then return false; end if;
  if whole and n <> floor(n) then return false; end if;
  return true;
end $$;

create or replace function public.hero_config_valid(cfg jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; a jsonb; l jsonb; w jsonb; ab jsonb; e jsonb;
begin
  if cfg is null or jsonb_typeof(cfg) <> 'object' then return false; end if;
  for k in select jsonb_object_keys(cfg) loop
    if k not in ('appearance', 'loadout') then return false; end if;
  end loop;

  a := cfg -> 'appearance';
  if a is not null then
    if jsonb_typeof(a) <> 'object' then return false; end if;
    for k, v in select * from jsonb_each(a) loop
      if k in ('skinTone', 'hairColor', 'hairStyle', 'eyeColor', 'faceShape', 'eyeShape', 'browStyle', 'noseStyle', 'mouthStyle', 'facialHair', 'mark') then
        if not public._hero_num(v, 0, 999999, true) then return false; end if;
      elsif k in ('build', 'height') then
        if not public._hero_num(v, 0, 1, false) then return false; end if;
      elsif k = 'frame' then
        if v not in ('"male"'::jsonb, '"female"'::jsonb) then return false; end if;
      elsif k = 'wear' then
        if jsonb_typeof(v) <> 'object' then return false; end if;
        w := v;
        for k, v in select * from jsonb_each(w) loop
          if k = 'top' then
            if v not in ('"singlet"'::jsonb, '"tee"'::jsonb, '"sports-top"'::jsonb, '"none"'::jsonb) then return false; end if;
          elsif k = 'bottom' then
            if v not in ('"shorts"'::jsonb, '"leggings"'::jsonb, '"trousers"'::jsonb) then return false; end if;
          elsif k = 'color' then
            if not public._hero_num(v, 0, 999999, true) then return false; end if;
          else return false; end if;
        end loop;
      else return false; end if;
    end loop;
  end if;

  l := cfg -> 'loadout';
  if l is not null then
    if jsonb_typeof(l) <> 'object' then return false; end if;
    for k, v in select * from jsonb_each(l) loop
      if k = 'abilities' then
        if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) > 2 then return false; end if;
        for e in select * from jsonb_array_elements(v) loop
          if jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 64 then return false; end if;
        end loop;
      elsif k = 'signature' then
        if jsonb_typeof(v) <> 'string' or char_length(v #>> '{}') not between 1 and 64 then return false; end if;
      elsif k = 'tactic' then
        if v not in ('"aggressive"'::jsonb, '"measured"'::jsonb, '"defensive"'::jsonb) then return false; end if;
      else return false; end if;
    end loop;
  end if;
  return true;
end $$;

alter table public.profiles add constraint hero_config_shape check (public.hero_config_valid(hero_config));

-- ───────────────────────── friends ─────────────────────────

-- Helper for policies and clients: compares against the caller internally, so it cannot be used to probe whether
-- two OTHER accounts are friends.
create or replace function public.are_friends_with_me(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = (select auth.uid()) and f.addressee_id = other)
        or (f.requester_id = other and f.addressee_id = (select auth.uid())))
  );
$$;
revoke execute on function public.are_friends_with_me(uuid) from public, anon;
grant execute on function public.are_friends_with_me(uuid) to authenticated, service_role;

-- The two-argument form answers for any pair, so signed-in users lose it. The service role keeps it (the
-- resolve-challenge function checks the friendship of the verified caller and the opponent).
revoke execute on function public.are_friends(uuid, uuid) from public, anon, authenticated;
grant execute on function public.are_friends(uuid, uuid) to service_role;

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.are_friends_with_me(id));
drop policy hero_snapshots_select on public.hero_snapshots;
create policy hero_snapshots_select on public.hero_snapshots for select to authenticated
  using (owner_id = (select auth.uid()) or public.are_friends_with_me(owner_id));

-- Either party may remove a friendship, except a blocked row: only the addressee (who blocked) may delete it.
-- Otherwise a blocked requester could delete the block and ask again.
drop policy friendships_delete on public.friendships;
create policy friendships_delete on public.friendships for delete to authenticated
  using (addressee_id = (select auth.uid()) or (requester_id = (select auth.uid()) and status <> 'blocked'));

-- Who sent each pending request. Only the display name is revealed (not the friend code or hero_config), and
-- only to the addressee.
create or replace function public.incoming_friend_requests()
returns table (friendship_id uuid, requester_id uuid, display_name text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, f.requester_id, p.display_name, f.created_at
  from public.friendships f join public.profiles p on p.id = f.requester_id
  where f.addressee_id = (select auth.uid()) and f.status = 'pending'
  order by f.created_at desc limit 50;
$$;
revoke execute on function public.incoming_friend_requests() from public, anon;
grant execute on function public.incoming_friend_requests() to authenticated;

-- add_friend_by_code, rate limited (30 calls per hour per caller, every call counted, found or not, so codes
-- cannot be guessed quickly). An unknown code or your own code returns NULL rather than raising, so the counted
-- call is not rolled back with an exception. Only the over-limit case raises.
create or replace function public.add_friend_by_code(code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  target uuid;
  fid uuid;
begin
  if me is null then raise exception 'not authenticated'; end if;
  if not public.rate_take(me, 'friend-code', 30, 3600, 1) then
    raise exception 'Too many friend codes tried. Wait a while and try again.';
  end if;
  select p.id into target from public.profiles p where p.friend_code = upper(regexp_replace(code, '[\s-]', '', 'g'));
  if target is null or target = me then return null; end if;
  insert into public.friendships (requester_id, addressee_id) values (me, target)
    on conflict (least(requester_id, addressee_id), greatest(requester_id, addressee_id)) do nothing
    returning id into fid;
  if fid is null then
    select f.id into fid from public.friendships f
      where least(f.requester_id, f.addressee_id) = least(me, target) and greatest(f.requester_id, f.addressee_id) = greatest(me, target);
  end if;
  return fid;
end $$;
