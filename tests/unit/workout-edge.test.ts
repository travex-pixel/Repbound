import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, createDb, newUser } from './helpers/pg';
import { validateWorkout } from '../../src/core/workouts/validate';
import { writeWorkoutRequest } from '../../supabase/functions/submit-workouts/write';

let db: PGlite;
let owner: string;
let other: string;
beforeAll(async () => { db = await createDb(); owner = await newUser(db, 'One'); other = await newUser(db, 'Two'); }, 120_000);
afterAll(async () => { await db?.close(); });

const stamp = new Date().toISOString();
const workout = (id: string) => ({ id, performedAt: stamp, loggedAt: stamp, category: 'strength', durationMin: 20, source: { kind: 'manual' } });
const row = (id: string) => ({ opId: 'add-' + id, workout: workout(id) });

async function rpc(name: string, args: Record<string, unknown>) {
  const allowed = ['submit_workout_rows', 'apply_workout_change'];
  if (!allowed.includes(name)) throw new Error('Unexpected RPC');
  const keys = Object.keys(args);
  const named = keys.map((key, i) => `${key} => $${i+1}`).join(', ');
  const values = Object.values(args).map(v => typeof v === 'object' ? JSON.stringify(v) : v);
  const r = await db.query<{ result: unknown }>(`select public.${name}(${named}) as result`, values);
  return { data: r.rows[0]!.result, error: null };
}

it('creates, edits, retries, detects stale versions, isolates owners and deletes using real row functions', async () => {
  const w = workout('session');
  const batch = { workouts: [row(w.id)] };
  expect(await writeWorkoutRequest(owner, batch, rpc, validateWorkout)).toMatchObject({ status: 200, body: { accepted: ['add-session'], versions: { 'add-session': 1 } } });
  expect(await writeWorkoutRequest(owner, batch, rpc, validateWorkout)).toMatchObject({ body: { accepted: ['add-session'] } });
  const mutation = { kind: 'edit', id: w.id, opId: 'modify', baseVersion: 1, workout: { ...w, durationMin: 25 } };
  const edit = { account: owner, mutation };
  expect(await writeWorkoutRequest(other, edit, rpc, validateWorkout)).toMatchObject({ status: 401 });
  expect(await writeWorkoutRequest(owner, edit, rpc, validateWorkout)).toMatchObject({ body: { versions: { modify: 2 } } });
  expect(await writeWorkoutRequest(owner, edit, rpc, validateWorkout)).toMatchObject({ body: { versions: { modify: 2 } } });
  expect(await writeWorkoutRequest(owner, { mutation: { ...mutation, opId: 'stale' } }, rpc, validateWorkout)).toMatchObject({ status: 409 });
  const del = { mutation: { kind: 'delete', opId: 'remove', id: w.id, baseVersion: 1 } };
  expect(await writeWorkoutRequest(owner, del, rpc, validateWorkout)).toMatchObject({ status: 409 });
  del.mutation.baseVersion = 2;
  for (let i = 0; i < 2; i++) expect(await writeWorkoutRequest(owner, del, rpc, validateWorkout)).toMatchObject({ status: 200, body: { accepted: ['remove'] } });
  // The original delete response can arrive after another device recreated this id at version 1.
  const replacement = { ...w, durationMin: 55 };
  await writeWorkoutRequest(owner, { workouts: [{ opId: 'new-generation', workout: replacement }] }, rpc, validateWorkout);
  expect(await writeWorkoutRequest(owner, del, rpc, validateWorkout)).toMatchObject({ body: { accepted: ['remove'] } });
  const late = { mutation: { ...del.mutation, opId: 'late-first-attempt', baseVersion: 1, before: w } };
  expect(await writeWorkoutRequest(owner, late, rpc, validateWorkout)).toMatchObject({ status: 409 });
  expect((await db.query<{ data: typeof w }>('select data from public.workouts where owner_id=$1', [owner])).rows[0]?.data.durationMin).toBe(55);
  expect((await db.query('select id from public.workouts where owner_id = $1', [other])).rows).toHaveLength(0);
});

it('never writes demo or malformed mutations and distinguishes quota retries from permanent cap rejection', async () => {
  const invalid = vi.fn();
  const demo = { ...workout('demo'), source: { kind: 'demo' } };
  expect(await writeWorkoutRequest(owner, { workouts: [{ opId: 'bad', workout: demo }] }, invalid, validateWorkout)).toMatchObject({ body: { rejected: [{ opId: 'bad' }] } });
  expect(await writeWorkoutRequest(owner, { mutation: { kind: 'edit', id: demo.id, opId: 'e', baseVersion: 1, workout: demo } }, invalid, validateWorkout)).toMatchObject({ status: 400 });
  expect(await writeWorkoutRequest(owner, { mutation: { kind: 'delete', id: 'x', opId: 'd', baseVersion: null } }, invalid, validateWorkout)).toMatchObject({ status: 400 });
  expect(invalid).not.toHaveBeenCalled();
  const quota = vi.fn().mockResolvedValue({ data: { error: 'quota' } });
  const batch = { workouts: [row('x')] };
  expect(await writeWorkoutRequest(owner, batch, quota, validateWorkout)).toMatchObject({ status: 429 });
  quota.mockResolvedValueOnce({ data: { error: 'cap' } });
  expect(await writeWorkoutRequest(owner, batch, quota, validateWorkout)).toMatchObject({ status: 200, body: { rejected: [{ opId: 'add-x' }], retry: [] } });
  quota.mockResolvedValueOnce({ data: { error: 'quota' } }).mockResolvedValueOnce({ data: { results: [{ opId: 'add-x', status: 'duplicate', version: 1 }] } });
  expect(await writeWorkoutRequest(owner, { workouts: [row('x'), row('y')] }, quota, validateWorkout)).toMatchObject({ status: 200, body: { accepted: ['add-x'], retry: [{ opId: 'add-y' }] } });
});


it('keeps mutation receipts and their write function service-only', async () => {
  const denied = (statement: string) => as(db, { user: other }, () => db.query(statement));
  await expect(denied('select request_hash from public.workout_mutation_receipts')).rejects.toThrow(/permission denied/);
  await expect(denied("select public.apply_workout_change(null, 'x', 'delete', 'w', 1, null, null, 10)")).rejects.toThrow(/permission denied/);
});
