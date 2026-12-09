import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, createDb, newUser } from './helpers/pg';
import { defaultAppearance, defaultLoadout } from '../../src/core/save/schema';
import { sanitizeHeroConfig } from '../../src/core/social/heroConfig';

let db: PGlite;
let alice: string, bob: string, carol: string;
const row = (id: string, at = new Date().toISOString()) => ({ opId: `op-${id}`, id, performedAt: at, data: { id, n: 1 } });
const submit = async (owner: string, rows: unknown[], quota = 400, cap = 2000, days = 400) =>
  (await db.query<{ r: { error?: string; results?: { status: string; version?: number }[] } }>(
    `select public.submit_workout_rows($1, $2::jsonb, $3, $4, $5) as r`, [owner, JSON.stringify(rows), quota, cap, days])).rows[0]!.r;

beforeAll(async () => {
  db = await createDb();
  [alice, bob, carol] = [await newUser(db, 'Alice'), await newUser(db, 'Bob'), await newUser(db, 'Carol')];
}, 120_000);
afterAll(async () => { await db?.close(); });

describe('rate_take', () => {
  it('grants up to the limit, then refuses, then resets after the window', async () => {
    const take = async () => (await db.query<{ t: boolean }>(`select public.rate_take($1, 'x', 3, 60) as t`, [alice])).rows[0]!.t;
    expect([await take(), await take(), await take(), await take()]).toEqual([true, true, true, false]);
    await db.query(`update public.rate_limits set window_start = now() - interval '2 minutes' where bucket = 'x'`);
    expect(await take()).toBe(true);
  });
  it('is not callable by signed-in users', async () => {
    await expect(as(db, { user: alice }, () => db.query(`select public.rate_take($1, 'y', 1, 1)`, [alice]))).rejects.toThrow(/permission denied/);
  });
});

describe('submit_workout_rows', () => {
  it('stores, replays idempotently and flags a known id with different content', async () => {
    expect((await submit(alice, [row('a1')])).results![0]).toMatchObject({ status: 'stored', version: 1 });
    expect((await submit(alice, [row('a1')])).results![0]!.status).toBe('duplicate');
    const changed = { ...row('a1'), data: { id: 'a1', n: 2 } };
    expect((await submit(alice, [changed])).results![0]!.status).toBe('conflict');
  });
  it('enforces the backdating window and the future skew', async () => {
    const old = new Date(Date.now() - 500 * 86_400_000).toISOString();
    const future = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const r = await submit(alice, [row('old', old), row('fut', future)]);
    expect(r.results!.map((x) => x.status)).toEqual(['out_of_window', 'out_of_window']);
  });
  it('enforces the daily quota and the total cap', async () => {
    expect((await submit(bob, [row('b1'), row('b2')], 3, 100)).results).toHaveLength(2);
    expect((await submit(bob, [row('b3'), row('b4')], 3, 100)).error).toBe('quota');
    expect((await submit(carol, [row('c1'), row('c2')], 100, 1)).error).toBe('cap');
  });
  it('parallel calls cannot exceed the daily quota', async () => {
    const u = await newUser(db, 'Par');
    const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => submit(u, [row(`p${i}`)], 4, 100)));
    expect(rs.filter((r) => r.results).length).toBe(4);
    expect(rs.filter((r) => r.error === 'quota').length).toBe(6);
  });
  it('is service role only', async () => {
    await expect(as(db, { user: alice }, () => submit(alice, [row('z')]))).rejects.toThrow(/permission denied/);
  });
});

describe('edit and delete with versions', () => {
  const edit = async (op: string, base: number, n: number) => (await db.query<{ r: { status: string; version?: number } }>(
    `select public.edit_workout_row($1, $2, 'a1', $3, now(), $4::jsonb, 400) as r`, [alice, op, base, JSON.stringify({ id: 'a1', n })])).rows[0]!.r;
  it('applies on a matching base version, replays an op, and returns conflict on a stale base', async () => {
    expect(await edit('e1', 1, 5)).toMatchObject({ status: 'ok', version: 2 });
    expect(await edit('e1', 1, 5)).toMatchObject({ status: 'ok', version: 2 });
    expect(await edit('e2', 1, 6)).toMatchObject({ status: 'conflict', version: 2 });
  });
  it('delete needs the current version; a missing row is success', async () => {
    const del = async (base: number) => (await db.query<{ r: { status: string } }>(`select public.delete_workout_row($1, 'a1', $2) as r`, [alice, base])).rows[0]!.r.status;
    expect(await del(1)).toBe('conflict');
    expect(await del(2)).toBe('ok');
    expect(await del(2)).toBe('ok');
  });
});

describe('friends', () => {
  it('only the addressee may delete a blocked row', async () => {
    const code = (await db.query<{ friend_code: string }>(`select friend_code from public.profiles where id = $1`, [bob])).rows[0]!.friend_code;
    await as(db, { user: carol }, () => db.query(`select public.add_friend_by_code($1)`, [code]));
    await as(db, { user: bob }, () => db.query(`update public.friendships set status = 'blocked'`));
    const byReq = await as(db, { user: carol }, () => db.query(`delete from public.friendships`));
    expect(byReq.affectedRows).toBe(0);
    const byAddr = await as(db, { user: bob }, () => db.query(`delete from public.friendships`));
    expect(byAddr.affectedRows).toBe(1);
  });
  it('names the requester to the addressee only', async () => {
    const code = (await db.query<{ friend_code: string }>(`select friend_code from public.profiles where id = $1`, [bob])).rows[0]!.friend_code;
    await as(db, { user: carol }, () => db.query(`select public.add_friend_by_code($1)`, [code]));
    const r = await as(db, { user: bob }, () => db.query<{ display_name: string }>(`select * from public.incoming_friend_requests()`));
    expect(r.rows.map((x) => x.display_name)).toEqual(['Carol']);
    expect((await as(db, { user: carol }, () => db.query(`select * from public.incoming_friend_requests()`))).rows).toHaveLength(0);
  });
  it('rate limits add_friend_by_code', async () => {
    const u = await newUser(db, 'Spam');
    await as(db, { user: u }, async () => { for (let i = 0; i < 30; i++) await db.query(`select public.add_friend_by_code('ZZZZZZ')`); });
    await expect(as(db, { user: u }, () => db.query(`select public.add_friend_by_code('ZZZZZZ')`))).rejects.toThrow(/Too many/);
  });
  it('are_friends(a, b) is not callable by signed-in users; the caller-relative helper is', async () => {
    await expect(as(db, { user: alice }, () => db.query(`select public.are_friends($1, $2)`, [bob, carol]))).rejects.toThrow(/permission denied/);
    expect((await as(db, { user: alice }, () => db.query<{ f: boolean }>(`select public.are_friends_with_me($1) as f`, [bob]))).rows[0]!.f).toBe(false);
  });
});

describe('hero_config shape', () => {
  const set = (cfg: unknown, u = alice) => as(db, { user: u }, () => db.query(`update public.profiles set hero_config = $1::jsonb where id = $2`, [JSON.stringify(cfg), u]));
  it('accepts what the client writes', async () => {
    await set({ appearance: { ...defaultAppearance(), frame: 'female', wear: { top: 'tee', bottom: 'shorts', color: 2 } }, loadout: defaultLoadout() });
  });
  it('rejects bad shapes', async () => {
    for (const bad of [{ x: 1 }, { appearance: { skinTone: -1 } }, { appearance: { build: 2 } }, { appearance: { evil: 1 } }, { loadout: { tactic: 'x' } }, { loadout: { abilities: ['a', 'b', 'c'] } }, []]) {
      await expect(set(bad)).rejects.toThrow(/hero_config_shape/);
    }
  });
  it('sanitizeHeroConfig repairs the same junk', () => {
    const c = sanitizeHeroConfig({ appearance: { skinTone: -4, build: 9 }, loadout: { tactic: 'x', abilities: 5 }, extra: 1 });
    expect(c.appearance.skinTone).toBe(0);
    expect(c.appearance.build).toBe(1);
    expect(c.loadout.tactic).toBe('measured');
  });
});

describe('server workout ledger', () => {
  it('reads the whole account in chronological order or reports that it exceeds the cap', async () => {
    const owner = await newUser(db, 'Ledger fixture');
    const read = async () => (await db.query<{ ledger: { id: number }[] | null }>(
      'select public.read_workout_ledger($1) as ledger', [owner])).rows[0]!.ledger;
    const insert = async (start: number, end: number) => db.query(
      `insert into public.workouts(owner_id, id, client_op_id, performed_at, data)
       select $1, n::text, n::text, '2026-01-01'::timestamptz - n * interval '1 minute', jsonb_build_object('id', n)
       from generate_series($2::int, $3::int) n`, [owner, start, end]);
    expect(await as(db, 'service_role', read)).toEqual([]);
    await insert(1, 5000);
    const ledger = await as(db, 'service_role', read);
    expect(ledger).toHaveLength(5000);
    expect(ledger?.[0]).toEqual({ id: 5000 });
    expect(ledger?.at(-1)).toEqual({ id: 1 });
    await insert(5001, 5001);
    expect(await as(db, 'service_role', read)).toBeNull();
    await expect(as(db, { user: owner }, read)).rejects.toThrow(/permission denied/);
    await expect(as(db, 'anon', read)).rejects.toThrow(/permission denied/);
  });
});
