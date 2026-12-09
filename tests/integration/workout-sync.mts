// Run with npx tsx tests/integration/workout-sync.mts [path to T95's write.ts].
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createDb, newUser } from '../unit/helpers/pg';
import { validateWorkout } from '../../src/core/workouts/validate';
import { createMemoryStorage } from '../../src/core/save/store';
import { defaultAppearance } from '../../src/core/save/schema';
import { SupabaseSocialBackend, type SbClient } from '../../src/net/supabaseBackend';
import { markLinked, startSyncLoop } from '../../src/net/sync';
import { Outbox } from '../../src/state/outbox';
import { GameStore } from '../../src/state/store';
import type { Workout } from '../../src/core/types';

const handler = process.argv[2] ? pathToFileURL(resolve(process.argv[2])) : new URL('../../supabase/functions/submit-workouts/write.ts', import.meta.url);
const { writeWorkoutRequest } = await import(handler.href);
const db = await createDb();
let stop = () => {};

try {
  // When testing two independent feature branches, load the handler's receipt migration if it is not in this checkout.
  const relation = await db.query<{ name: string | null }>("select to_regclass('public.workout_mutation_receipts') as name");
  if (!relation.rows[0]!.name) await db.exec(await readFile(new URL('../../migrations/0004_workout_mutation_receipts.sql', handler), 'utf8'));
  const uid = await newUser(db, 'Sync fixture');
  const stamp = new Date().toISOString();
  const storage = createMemoryStorage();
  const outbox = new Outbox(storage);
  const store = new GameStore(storage, () => stamp);
  store.createHero({ name: 'Fixture', appearance: defaultAppearance() });
  markLinked(storage, uid);

  async function rpc(name: string, args: Record<string, unknown>) {
    assert.ok(['submit_workout_rows', 'apply_workout_change'].includes(name));
    const named = Object.keys(args).map((key, index) => key + ' => $' + (index + 1)).join(', ');
    const values = Object.values(args).map(v => typeof v === 'object' ? JSON.stringify(v) : v);
    const r = await db.query<{ result: unknown }>(`select public.${name}(${named}) as result`, values);
    return { data: r.rows[0]!.result, error: null };
  }

  async function read(id: string) {
    const result = await db.query<{ data: Workout; version: number; last_op_id: string }>(
      'select data, version, last_op_id from public.workouts where owner_id = $1 and id = $2', [uid, id]);
    return result.rows[0] ?? null;
  }

  let loseEditResponse = true;
  // Stand in for HTTP/auth only. Both sides of the write contract, local queue, and Postgres functions are real.
  const client = {
    from(table: string) {
      assert.equal(table, 'workouts');
      const filters: Record<string, string> = {};
      const query = {
        select() { return query; },
        eq(key: string, value: string) { filters[key] = value; return query; },
        async maybeSingle() { assert.equal(filters.owner_id, uid); return { data: await read(filters.id!), error: null }; },
      };
      return query;
    },
    auth: { async getUser() { return { data: { user: { id: uid } }, error: null }; } },
    functions: {
      async invoke(name: string, request: { body: { mutation?: { kind: string } } }) {
        assert.equal(name, 'submit-workouts');
        const result = await writeWorkoutRequest(uid, request.body, rpc, validateWorkout);
        if (request.body.mutation?.kind === 'edit' && loseEditResponse) {
          loseEditResponse = false;
          throw new TypeError('Fixture lost response after commit');
        }
        return result.status === 200 ? { data: result.body, error: null } : { data: null, error: { status: result.status } };
      },
    },
  } as unknown as SbClient;

  const backend = new SupabaseSocialBackend({ client, storage, outbox, now: () => stamp });
  stop = startSyncLoop({
    outbox, storage, current: () => { const s = store.getState(); return { slot: s.slot, workouts: s.save!.workouts }; },
    subscribe: store.subscribe, onWorkoutChange: fn => store.onWorkoutChange(fn), userId: async () => uid,
    onAuthChange: () => () => {}, enqueue: (w, slot, owner) => backend.enqueueWorkout(w, slot, owner),
    send: backend.send, online: () => false, now: () => Date.parse(stamp),
  });
  await new Promise(resolve => setTimeout(resolve, 0));

  const log = (id: string) => store.logWorkout({ id, category: 'strength', durationMin: 10, performedAt: stamp });
  log('training');
  store.editWorkout('training', { durationMin: 30 });
  store.deleteWorkout('training');
  assert.deepEqual(outbox.list().map(op => op.kind), ['submit-workouts', 'edit-workout', 'delete-workout']);
  const first = await outbox.drain(backend.send, 0, stamp);
  assert.equal(first.sent, 1);
  assert.equal(first.retried, 1);
  assert.equal((await read('training'))!.version, 2);
  assert.equal((await read('training'))!.data.durationMin, 30);
  assert.equal((await outbox.drain(backend.send, 5000, stamp)).sent, 2);
  assert.equal(outbox.size, 0);
  assert.equal(await read('training'), null);

  log('diverged');
  await outbox.drain(backend.send, 6000, stamp);
  const existing = (await read('diverged'))!.data;
  const remote = await writeWorkoutRequest(uid, { mutation: {
    id: existing.id, kind: 'edit', opId: 'other-device', baseVersion: 1, workout: { ...existing, durationMin: 45 },
  } }, rpc, validateWorkout);
  assert.equal(remote.status, 200);
  store.deleteWorkout('diverged');
  assert.equal((await outbox.drain(backend.send, 7000, stamp)).conflicts, 1);
  assert.equal((await read('diverged'))!.data.durationMin, 45);
  assert.equal(store.getState().save!.workouts.length, 0);
  console.log('PASS linked workout create, offline edit/delete, lost response replay and divergent account conflict.');
} finally {
  stop();
  await db.close();
}
