import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from '../../src/core/save/store';
import { Outbox } from '../../src/state/outbox';
import { mapErrorToSendResult } from '../../src/net/errors';
import { PendingFriendError, SERVER_CARD_KEY, SupabaseSocialBackend, submitOpId, type SbClient } from '../../src/net/supabaseBackend';
import { simulatedRivals } from '../../src/core/social';
import type { Workout } from '../../src/core/types';

const ME = '11111111-1111-4111-8111-111111111111';
const FRIEND = '22222222-2222-4222-8222-222222222222';
const card = simulatedRivals('2026-12-09T07:30:00+10:00')[0]!.card;
const serverCard = { ...card, playerId: ME, simulated: false, level: 7 };
const wk = (id: string) => ({ id, performedAt: '2026-12-08T07:30:00+10:00' }) as unknown as Workout;
const NOW = '2026-12-09T00:00:00Z';

type Call = { table?: string; op: string; args: unknown[] };
/** Chainable fake: every builder call is recorded; awaiting resolves to results[table][terminalOp] or a default. */
function fake(opts: {
  tables?: Record<string, unknown>; rpc?: { data?: unknown; error?: unknown }; invoke?: (name: string, body: unknown) => { data?: unknown; error?: unknown } | Promise<never>;
} = {}) {
  const calls: Call[] = [];
  const builder = (table: string) => {
    const b: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'limit', 'update', 'single', 'maybeSingle']) {
      b[m] = (...args: unknown[]) => { calls.push({ table, op: m, args }); return b; };
    }
    b.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve({ data: opts.tables?.[table] ?? null, error: null }).then(ok, bad);
    return b;
  };
  const client = {
    from: builder,
    rpc: (fn: string, args: unknown) => { calls.push({ op: `rpc:${fn}`, args: [args] }); return Promise.resolve({ data: opts.rpc?.data ?? null, error: opts.rpc?.error ?? null }); },
    functions: { invoke: async (name: string, o: { body: unknown }) => { calls.push({ op: `invoke:${name}`, args: [o.body] }); const r = await opts.invoke?.(name, o.body); return { data: r?.data ?? null, error: r?.error ?? null }; } },
    auth: { getUser: async () => ({ data: { user: { id: ME } }, error: null }) },
  } as unknown as SbClient;
  return { client, calls };
}
function make(f: ReturnType<typeof fake>) {
  const storage = createMemoryStorage(); const outbox = new Outbox(storage);
  return { b: new SupabaseSocialBackend({ client: f.client, storage, outbox, now: () => NOW }), storage, outbox };
}
const httpErr = (status: number) => ({ name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status } });

describe('mapErrorToSendResult', () => {
  it('network failure -> retry', () => {
    expect(mapErrorToSendResult({ name: 'FunctionsFetchError', message: 'Failed to send a request' }).status).toBe('retry');
    expect(mapErrorToSendResult(new TypeError('fetch failed')).status).toBe('retry');
  });
  it('409 -> conflict; 4xx validation -> rejected; 401, 429 and 5xx -> retry', () => {
    expect(mapErrorToSendResult(httpErr(409)).status).toBe('conflict');
    expect(mapErrorToSendResult(httpErr(400)).status).toBe('rejected');
    expect(mapErrorToSendResult(httpErr(422)).status).toBe('rejected');
    expect(mapErrorToSendResult(httpErr(401)).status).toBe('retry');
    expect(mapErrorToSendResult(httpErr(429)).status).toBe('retry');
    expect(mapErrorToSendResult(httpErr(503)).status).toBe('retry');
  });
});

describe('workout submission through the outbox', () => {
  it('sends the op id as the idempotency key with the workout only, stores the server card, leaves the local ledger alone', async () => {
    const f = fake({ invoke: (_n, body) => { const op = (body as { workouts: { opId: string }[] }).workouts[0]!.opId; return { data: { accepted: [op], rejected: [], snapshot: serverCard } }; } });
    const { b, storage, outbox } = make(f);
    b.enqueueWorkout(wk('w1'), 'player');
    expect(outbox.list()[0]!.id).toBe(submitOpId('w1'));
    const rep = await outbox.drain(b.send, 0, NOW);
    expect(rep).toMatchObject({ sent: 1, remaining: 0 });
    const call = f.calls.find((c) => c.op === 'invoke:submit-workouts')!;
    expect(call.args[0]).toEqual({ workouts: [{ opId: 'submit:w1', workout: wk('w1') }] });
    expect(JSON.parse(storage.getItem(SERVER_CARD_KEY + ME)!).level).toBe(7);
    expect((await b.getServerCard())?.simulated).toBe(false);
    expect(storage.getItem('repbound:save:player')).toBeNull(); // no local save was touched
  });
  it('re-queueing the same workout reuses the op id (one op, one idempotency key)', () => {
    const { b, outbox } = make(fake());
    b.enqueueWorkout(wk('w1'), 'player'); b.enqueueWorkout(wk('w1'), 'player');
    expect(outbox.size).toBe(1);
  });
  it('a network failure keeps the op queued with backoff; a later success clears it', async () => {
    let fail = true;
    const f = fake({ invoke: (_n, body) => fail ? { error: { name: 'FunctionsFetchError', message: 'offline' } } : { data: { accepted: [(body as { workouts: { opId: string }[] }).workouts[0]!.opId] } } });
    const { b, outbox } = make(f);
    b.enqueueWorkout(wk('w1'), 'player');
    expect((await outbox.drain(b.send, 0, NOW)).retried).toBe(1);
    expect(outbox.size).toBe(1);
    fail = false;
    expect((await outbox.drain(b.send, 10 * 60_000, NOW)).sent).toBe(1);
    expect(outbox.size).toBe(0);
  });
  it('409 moves the op to conflicts; a 400 or a per-item rejection moves it to rejected; none are dropped', async () => {
    for (const [resp, bucket] of [
      [{ error: httpErr(409) }, 'conflicts'], [{ error: httpErr(400) }, 'rejected'],
      [{ data: { accepted: [], rejected: [{ opId: 'submit:w1', errors: ['durationMin out of range'] }] } }, 'rejected'],
    ] as const) {
      const { b, outbox } = make(fake({ invoke: () => resp }));
      b.enqueueWorkout(wk('w1'), 'player');
      await outbox.drain(b.send, 0, NOW);
      expect(outbox.size).toBe(0);
      expect(outbox[bucket]()).toHaveLength(1);
    }
  });
  it('an unacknowledged 200 is a retry, not a silent success', async () => {
    const { b, outbox } = make(fake({ invoke: () => ({ data: { accepted: [] } }) }));
    b.enqueueWorkout(wk('w1'), 'player');
    expect((await outbox.drain(b.send, 0, NOW)).retried).toBe(1);
  });
  it('publishSnapshot ignores the client card entirely', async () => {
    const f = fake({ invoke: () => ({ data: { accepted: [], snapshot: serverCard } }) });
    const { b } = make(f);
    await b.publishSnapshot({ ...card, level: 999 });
    expect(f.calls.find((c) => c.op === 'invoke:submit-workouts')!.args[0]).toEqual({ workouts: [] });
  });
});

describe('friends and challenges', () => {
  it('getMe reads the profile (friend code is server-issued)', async () => {
    const { b } = make(fake({ tables: { profiles: { display_name: 'Alice', friend_code: 'ABC234' } } }));
    expect(await b.getMe()).toEqual({ playerId: ME, name: 'Alice', friendCode: 'ABC234' });
  });
  it('add by code normalises the code, calls the rpc, and a pending request surfaces as PendingFriendError', async () => {
    const f = fake({ rpc: { data: 'fid-1' }, tables: { friendships: { requester_id: ME, addressee_id: FRIEND, status: 'pending' } } });
    const { b } = make(f);
    await expect(b.addFriendByCode('abc-234')).rejects.toBeInstanceOf(PendingFriendError);
    expect(f.calls.find((c) => c.op === 'rpc:add_friend_by_code')!.args[0]).toEqual({ code: 'ABC234' });
  });
  it('add by code surfaces the server message for an unknown code', async () => {
    const { b } = make(fake({ rpc: { error: { message: 'No friend found with that code.' } } }));
    await expect(b.requestFriendByCode('ZZZZZZ')).rejects.toThrow('No friend found');
  });
  it('listFriends joins accepted friendships to their server cards and marks them not simulated', async () => {
    const { b } = make(fake({ tables: {
      friendships: [{ requester_id: ME, addressee_id: FRIEND, created_at: '2026-12-01T00:00:00Z' }],
      hero_snapshots: [{ owner_id: FRIEND, card: { ...card, playerId: FRIEND } }],
    } }));
    const fr = await b.listFriends();
    expect(fr).toHaveLength(1);
    expect(fr[0]).toMatchObject({ since: '2026-12-01T00:00:00Z', card: { playerId: FRIEND, simulated: false } });
  });
  it('createChallenge sends only opponent and mode', async () => {
    const f = fake({ invoke: () => ({ data: { challengeId: 'c1', battleId: 'b1', summary: { winner: 'a' } } }) });
    const { b } = make(f);
    const c = await b.createChallenge({ opponentId: FRIEND, mode: 'balanced' });
    expect(f.calls.find((x) => x.op === 'invoke:resolve-challenge')!.args[0]).toEqual({ opponentId: FRIEND, mode: 'balanced' });
    expect(c).toMatchObject({ id: 'c1', battleId: 'b1', winner: 'a', simulated: false, status: 'resolved' });
  });
  it('listChallenges maps rows; failed becomes declined', async () => {
    const { b } = make(fake({ tables: { challenges: [
      { id: 'c1', challenger_id: ME, opponent_id: FRIEND, mode: 'friendly', status: 'resolved', seed: 5, created_at: 't', resolved_at: 't2', result: { winner: 'b' } },
      { id: 'c2', challenger_id: ME, opponent_id: FRIEND, mode: 'friendly', status: 'failed', seed: 6, created_at: 't', resolved_at: null, result: null },
    ] } }));
    const cs = await b.listChallenges();
    expect(cs.map((c) => [c.status, c.winner, c.simulated])).toEqual([['resolved', 'b', false], ['declined', undefined, false]]);
  });
  it('getBattle replays the stored setup deterministically', async () => {
    const { buildChallengeSetup } = await import('../../src/core/social');
    const { runBattle } = await import('../../src/core/combat/sim');
    const setup = buildChallengeSetup('balanced', card.combat, card.attributes, card.level, card, 42);
    const record = { id: 'b1', at: NOW, setup, winner: runBattle(setup).winner, ticks: 0, opponentName: 'x', opponentSimulated: false };
    const { b } = make(fake({ tables: { battles: { id: 'b1', challenge_id: 'c1', record } } }));
    const battle = await b.getBattle('b1');
    expect(battle?.result.winner).toBe(record.winner);
    expect(battle?.simulated).toBe(false);
  });
});

describe('versioned workout changes', () => {
  const before: Workout = { id: 'real-w', category: 'strength', loggedAt: NOW, performedAt: NOW, durationMin: 10, source: { kind: 'manual' } };
  const after = { ...before, durationMin: 20 };
  const payload = { uid: ME, before, after };

  it('compares legacy row content, pins the base through lost responses and retries without selecting a newer base', async () => {
    let tries = 0;
    const f = fake({ tables: { workouts: { data: before, version: 4 } }, invoke: () => ++tries === 1
      ? { error: new TypeError('lost response') } : { data: { accepted: ['edit-one'] } } });
    const { b, outbox } = make(f);
    outbox.enqueue('edit-one', 'edit-workout', payload, NOW);
    expect((await outbox.drain(b.send, 0, NOW)).retried).toBe(1);
    expect(outbox.list()[0]!.payload).toMatchObject({ baseVersion: 4 });
    expect((await outbox.drain(b.send, 3_000, NOW)).sent).toBe(1);
    expect(f.calls.filter(c => c.op === 'select' && c.table === 'workouts')).toHaveLength(1);
    const sends = f.calls.filter(c => c.op === 'invoke:submit-workouts');
    expect(sends[0]!.args).toEqual(sends[1]!.args);
    expect(sends[0]!.args[0]).toMatchObject({ account: ME, mutation: { kind: 'edit', opId: 'edit-one', id: before.id, baseVersion: 4, workout: after } });
  });

  it('recovers the original base if a reload lost the pin after the edit committed', async () => {
    const f = fake({ tables: { workouts: { data: after, version: 5, last_op_id: 'edit-one' } }, invoke: () => ({ data: { accepted: ['edit-one'] } }) });
    const { b, outbox } = make(f);
    outbox.enqueue('edit-one', 'edit-workout', payload, NOW);
    expect((await outbox.drain(b.send, 0, NOW)).sent).toBe(1);
    expect(f.calls.find(c => c.op === 'invoke:submit-workouts')?.args[0]).toMatchObject({ mutation: { baseVersion: 4 } });
  });

  it('keeps divergent local and remote copies and refuses to delete an unknown or different account workout', async () => {
    const f = fake({ tables: { workouts: { data: after, version: 2 } } });
    const { b, outbox } = make(f);
    outbox.enqueue('del', 'delete-workout', { ...payload, after: null }, NOW);
    expect((await outbox.drain(b.send, 0, NOW)).conflicts).toBe(1);
    expect(outbox.conflicts()[0]!.op.payload).toMatchObject({ before, after: null });
    outbox.enqueue('wrong-user', 'delete-workout', { uid: FRIEND, before, after: null }, NOW);
    expect((await outbox.drain(b.send, 0, NOW)).retried).toBe(1);
    expect(f.calls.filter(c => c.op.startsWith('invoke:'))).toHaveLength(0);
  });

  it('sends a versioned delete, isolates identical creation ids per account, and requires the exact op acknowledgement', async () => {
    const f = fake({ tables: { workouts: { data: before, version: 1 } }, invoke: () => ({ data: { accepted: ['other-op'] } }) });
    const { b, outbox } = make(f);
    b.enqueueWorkout(before, 'player', ME); b.enqueueWorkout(before, 'player', FRIEND);
    expect(outbox.size).toBe(2);
    outbox.enqueue('del', 'delete-workout', { ...payload, after: null }, NOW);
    expect((await outbox.drain(b.send, 0, NOW, op => op.id === 'del')).retried).toBe(1);
    expect(f.calls.find(c => c.op.startsWith('invoke:'))?.args[0]).toEqual({ account: ME, mutation: { kind: 'delete', id: before.id, opId: 'del', baseVersion: 1, before } });
  });
});
