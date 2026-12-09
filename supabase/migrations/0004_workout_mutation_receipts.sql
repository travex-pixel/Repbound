-- Once a versioned change commits, late retries must never edit or delete a replacement workout.
create table public.workout_mutation_receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  op_id text not null,
  request_hash bytea not null,
  result jsonb not null,
  primary key (owner_id, op_id)
);
alter table public.workout_mutation_receipts enable row level security;
create policy workout_receipts_none on public.workout_mutation_receipts for select to authenticated using (false);
revoke all on public.workout_mutation_receipts from public, anon, authenticated;

create function public.apply_workout_change(
  p_owner uuid, p_op_id text, p_kind text, p_id text, p_base_version int,
  p_before jsonb, p_after jsonb, p_backdate_days int
) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  fingerprint bytea;
  receipt public.workout_mutation_receipts%rowtype;
  current_data jsonb;
  result jsonb;
begin
  if p_op_id is null or char_length(p_op_id) not between 1 and 64 or
     p_id is null or char_length(p_id) not between 1 and 64 or
     p_base_version is null or p_base_version < 1 or p_kind is null or p_kind not in ('edit', 'delete') then
    return jsonb_build_object('status', 'invalid');
  end if;
  p_before := nullif(p_before, 'null'::jsonb);
  p_after := nullif(p_after, 'null'::jsonb);
  fingerprint := sha256(convert_to(jsonb_build_array(p_kind, p_id, p_base_version, p_before, p_after)::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('submit:' || p_owner::text, 0));
  select * into receipt from public.workout_mutation_receipts where owner_id = p_owner and op_id = p_op_id;
  if found then
    if receipt.request_hash <> fingerprint then return jsonb_build_object('status', 'conflict'); end if;
    return receipt.result || jsonb_build_object('replayed', true);
  end if;
  select data into current_data from public.workouts where owner_id = p_owner and id = p_id;
  if found and p_before is not null and current_data <> p_before then return jsonb_build_object('status', 'conflict'); end if;

  if p_kind = 'edit' then
    result := public.edit_workout_row(p_owner, p_op_id, p_id, p_base_version, (p_after->>'performedAt')::timestamptz, p_after, p_backdate_days);
  else
    result := public.delete_workout_row(p_owner, p_id, p_base_version);
  end if;
  if result->>'status' = 'ok' then
    insert into public.workout_mutation_receipts(owner_id, op_id, request_hash, result)
      values (p_owner, p_op_id, fingerprint, result);
  end if;
  return result;
end $$;
revoke execute on function public.apply_workout_change(uuid, text, text, text, int, jsonb, jsonb, int) from public, anon, authenticated;
grant execute on function public.apply_workout_change(uuid, text, text, text, int, jsonb, jsonb, int) to service_role;
