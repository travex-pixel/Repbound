-- Return one scalar value so PostgREST's row limit cannot truncate a player's history.
-- NULL signals that the ledger exceeds the supported size. An empty ledger returns [].
create or replace function public.read_workout_ledger(p_owner uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when count(*) > 5000 then null
              else coalesce(jsonb_agg(r.data order by r.performed_at, r.id), '[]'::jsonb)
         end
  from (
    select w.id, w.performed_at, w.data
    from public.workouts w
    where w.owner_id = p_owner
    limit 5001
  ) r;
$$;

revoke execute on function public.read_workout_ledger(uuid) from public, anon, authenticated;
grant execute on function public.read_workout_ledger(uuid) to service_role;
