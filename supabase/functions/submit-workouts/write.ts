interface RpcResult { status?: string; version?: number; opId?: string }
interface Reply { results?: RpcResult[]; error?: string }
type RPC = (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
const MAX_BATCH = 50;
const DAILY_QUOTA = 50;
const LEDGER_CAP = 5000;
const BACKDATE_DAYS = 365 * 5;
const isId = (s: unknown): s is string => typeof s === 'string' && s.length >= 1 && s.length <= 64;
const obj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const failure = (error: string, status: number) => ({ status, body: { error } });

/** Authenticated subject is passed by the handler. No client-supplied owner is used in the RPCs. */
type Validate = (input: unknown) => { ok: true; workout: { id: string; performedAt: string; source: { kind: string } } } | { ok: false; errors: string[] };

export async function writeWorkoutRequest(uid: string, body: unknown, rpc: RPC, validateWorkout: Validate) {
  if (!obj(body)) return failure('bad body', 400);
  if (body.account !== undefined && body.account !== uid) return failure('account changed', 401);
  const accepted: string[] = [];
  const versions: Record<string, number> = Object.create(null);
  const rejected: { opId: string; errors: string[] }[] = [];
  const retry: { opId: string; errors: string[] }[] = [];
  const conflicts: { opId: string; errors: string[] }[] = [];

  function record(opId: string, row: RpcResult) {
    switch (row.status) {
      case 'ok': case 'stored': case 'duplicate':
        accepted.push(opId);
        if (Number.isInteger(row.version)) versions[opId] = row.version!;
        break;
      case 'conflict': case 'not_found':
        conflicts.push({ opId, errors: ['The account copy changed or was deleted.'] });
        break;
      case 'invalid': case 'out_of_window':
        rejected.push({ opId, errors: [row.status === 'invalid' ? 'Invalid workout.' : 'Workout date outside the upload window.'] });
        break;
      default: throw new Error('Unrecognised workout result');
    }
  }

  if ('mutation' in body) {
    const m = body.mutation;
    if ('workouts' in body || !obj(m) || !isId(m.opId) || !isId(m.id) || !Number.isSafeInteger(m.baseVersion) || Number(m.baseVersion) < 1)
      return failure('bad mutation', 400);
    if (m.kind !== 'edit' && m.kind !== 'delete') return failure('unknown mutation', 400);
    const after = m.kind === 'edit' ? validateWorkout(m.workout) : null;
    if (after && (!after.ok || after.workout.source.kind !== 'manual' || after.workout.id !== m.id))
      return failure('invalid edited workout', 400);
    const before = m.before === undefined ? null : validateWorkout(m.before);
    if (before && (!before.ok || before.workout.source.kind !== 'manual' || before.workout.id !== m.id))
      return failure('invalid original workout', 400);
    const result = await rpc('apply_workout_change', {
      p_owner: uid, p_op_id: m.opId, p_kind: m.kind, p_id: m.id, p_base_version: m.baseVersion,
      p_before: before?.ok ? before.workout : null, p_after: after?.ok ? after.workout : null, p_backdate_days: BACKDATE_DAYS,
    });
    if (result.error || !obj(result.data)) return failure('mutation failed', 500);
    record(m.opId, result.data);
  } else {
    if (!Array.isArray(body.workouts) || body.workouts.length > MAX_BATCH) return failure('bad batch', 400);
    const rows: { opId: string; id: string; performedAt: string; data: unknown }[] = [];
    const ids = new Set<string>(), ops = new Set<string>();
    for (const item of body.workouts) {
      if (!obj(item) || !isId(item.opId) || ops.has(item.opId)) return failure('bad or repeated opId', 400);
      const opId = item.opId;
      ops.add(opId);
      const v = validateWorkout(item.workout);
      if (!v.ok) { rejected.push({ opId, errors: v.errors }); continue; }
      const w = v.workout;
      if (w.source.kind !== 'manual') { rejected.push({ opId, errors: ['source not accepted'] }); continue; }
      if (ids.has(w.id)) return failure('repeated workout id in batch', 400);
      ids.add(w.id);
      rows.push({ opId, id: w.id, performedAt: w.performedAt, data: w });
    }
    if (rows.length) {
      const submit = async (batch: typeof rows) => {
        const r = await rpc('submit_workout_rows', { p_owner: uid, p_rows: batch, p_daily_quota: DAILY_QUOTA, p_total_cap: LEDGER_CAP, p_backdate_days: BACKDATE_DAYS });
        if (r.error || !obj(r.data)) throw new Error('store failed');
        return r.data as Reply;
      };
      const apply = (batch: typeof rows, result: Reply) => {
        if (result.error === 'quota' || result.error === 'cap') {
          for (const { opId } of batch) {
            if (result.error === 'quota') retry.push({ opId, errors: ['Daily upload quota reached. Try again tomorrow.'] });
            else rejected.push({ opId, errors: ['Account workout limit reached.'] });
          }
          return;
        }
        if (!Array.isArray(result.results) || result.results.length !== batch.length) throw new Error('missing workout result');
        for (const [index, row] of result.results.entries()) {
          if (row.opId !== batch[index]!.opId) throw new Error('wrong workout result');
          record(row.opId, row);
        }
      };
      const result = await submit(rows);
      if (rows.length > 1 && (result.error === 'quota' || result.error === 'cap')) {
        // The refused batch wrote nothing. Recover per-op outcomes so stored retries are still acknowledged.
        for (const row of rows) apply([row], await submit([row]));
      } else apply(rows, result);
    }
  }
  if (retry.length && !accepted.length && !rejected.length && !conflicts.length)
    return { status: 429, body: { accepted, versions, conflicts, rejected, retry } };
  const status = conflicts.length && !accepted.length && !rejected.length && !retry.length ? 409 : 200;
  return { status, body: { accepted, versions, conflicts, rejected, retry } };
}
