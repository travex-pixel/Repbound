-- Publish one server-derived fight and both public cards in a single transaction.
create function public.store_resolved_challenge(
  p_challenge uuid, p_challenger uuid, p_opponent uuid, p_mode text,
  p_seed bigint, p_result jsonb
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  replay jsonb := p_result->'record';
  summary jsonb := p_result->'summary';
  rules int := (p_result->>'rulesVersion')::int;
  sim int := (p_result->>'simVersion')::int;
  resolved timestamptz := (replay->>'at')::timestamptz;
begin
  insert into public.challenges
    (id, challenger_id, opponent_id, mode, status, seed, setup, result, rules_version, sim_version, resolved_at)
  values
    (p_challenge, p_challenger, p_opponent, p_mode, 'resolved', p_seed, replay->'setup', summary, rules, sim, resolved);

  insert into public.battles (id, challenge_id, challenger_id, opponent_id, winner, record)
  values ((replay->>'id')::uuid, p_challenge, p_challenger, p_opponent, summary->>'winner', replay);

  insert into public.hero_snapshots (owner_id, card, rules_version, sim_version, snapshot_at)
  select owner, card, rules, sim, resolved
  from (values (p_challenger, p_result->'challengerCard'), (p_opponent, p_result->'opponentCard')) as cards(owner, card)
  order by owner
  on conflict (owner_id) do update set card = excluded.card, rules_version = excluded.rules_version,
    sim_version = excluded.sim_version, snapshot_at = excluded.snapshot_at;
end;
$$;

revoke all on function public.store_resolved_challenge(uuid, uuid, uuid, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.store_resolved_challenge(uuid, uuid, uuid, text, bigint, jsonb) to service_role;
