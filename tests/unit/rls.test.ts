import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, createDb, newUser } from './helpers/pg';

let db: PGlite;
let alice: string, bob: string, carol: string, dave: string;
let aliceCode: string;

const wk = (owner: string, id: string) => db.query(
  `insert into public.workouts (owner_id, id, client_op_id, performed_at, data) values ($1, $2, $2, now(), '{"x":1}')`, [owner, id]);

beforeAll(async () => {
  db = await createDb();
  [alice, bob, carol, dave] = [await newUser(db, 'Alice'), await newUser(db, 'Bob'), await newUser(db, 'Carol'), await newUser(db, 'Dave')];
  // Server-side (service_role) seeds: workouts, snapshots, a challenge between alice and bob.
  await as(db, 'service_role', async () => {
    await wk(alice, 'a1'); await wk(alice, 'a2'); await wk(bob, 'b1'); await wk(carol, 'c1');
    for (const [id, n] of [[alice, 'Alice'], [bob, 'Bob'], [carol, 'Carol']] as const) {
      await db.query(`insert into public.hero_snapshots (owner_id, card, rules_version, sim_version) values ($1, $2::jsonb, 1, 1)`, [id, JSON.stringify({ name: n })]);
    }
    const c = await db.query<{ id: string }>(
      `insert into public.challenges (challenger_id, opponent_id, mode, status, seed, resolved_at) values ($1, $2, 'balanced', 'resolved', 7, now()) returning id`, [alice, bob]);
    await db.query(`insert into public.battles (challenge_id, challenger_id, opponent_id, winner, record) values ($1, $2, $3, 'a', '{}'::jsonb)`, [c.rows[0]!.id, alice, bob]);
  });
  aliceCode = (await db.query<{ friend_code: string }>(`select friend_code from public.profiles where id = $1`, [alice])).rows[0]!.friend_code;
}, 120_000); // PGlite's WASM boot is slow when the whole suite runs in parallel
afterAll(async () => { await db?.close(); });

describe('signup trigger and friend codes', () => {
  it('creates a profile with a valid 6-character code per user', async () => {
    const r = await db.query<{ friend_code: string; display_name: string }>(`select friend_code, display_name from public.profiles order by display_name`);
    expect(r.rows.map((x) => x.display_name)).toEqual(['Alice', 'Bob', 'Carol', 'Dave']);
    for (const x of r.rows) expect(x.friend_code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(new Set(r.rows.map((x) => x.friend_code)).size).toBe(4);
  });
});

describe('workouts', () => {
  it('a user reads only their own workouts', async () => {
    const r = await as(db, { user: alice }, () => db.query<{ id: string; owner_id: string }>(`select id, owner_id from public.workouts order by id`));
    expect(r.rows.map((x) => x.id)).toEqual(['a1', 'a2']);
    expect(r.rows.every((x) => x.owner_id === alice)).toBe(true);
  });
  it('a user cannot insert workouts directly', async () => {
    await expect(as(db, { user: alice }, () => wk(alice, 'hack'))).rejects.toThrow(/permission denied/);
  });
  it('a user cannot update or delete workouts', async () => {
    await expect(as(db, { user: alice }, () => db.query(`update public.workouts set self_reported = false`))).rejects.toThrow(/permission denied/);
    await expect(as(db, { user: alice }, () => db.query(`delete from public.workouts`))).rejects.toThrow(/permission denied/);
  });
  it('the idempotency key rejects a duplicate client_op_id (service role retry)', async () => {
    await as(db, 'service_role', async () => {
      await expect(db.query(`insert into public.workouts (owner_id, id, client_op_id, performed_at, data) values ($1, 'a-dup', 'a1', now(), '{}')`, [alice])).rejects.toThrow(/duplicate key/);
    });
  });
});


describe('friends and public cards', () => {
  it('non-friends do not see each other, cards or profiles', async () => {
    const snaps = await as(db, { user: alice }, () => db.query<{ owner_id: string }>(`select owner_id from public.hero_snapshots`));
    expect(snaps.rows.map((x) => x.owner_id)).toEqual([alice]);
    const profs = await as(db, { user: alice }, () => db.query(`select id from public.profiles`));
    expect(profs.rows).toHaveLength(1);
  });

  it('add_friend_by_code cannot befriend yourself', async () => {
    const r = await as(db, { user: alice }, () => db.query<{ add_friend_by_code: string | null }>(`select public.add_friend_by_code($1)`, [aliceCode]));
    expect(r.rows[0]!.add_friend_by_code).toBeNull();
  });
  it('add_friend_by_code rejects unknown codes and anonymous callers', async () => {
    const r = await as(db, { user: alice }, () => db.query<{ add_friend_by_code: string | null }>(`select public.add_friend_by_code('ZZZZZZ')`));
    expect(r.rows[0]!.add_friend_by_code).toBeNull();
    await expect(as(db, 'anon', () => db.query(`select public.add_friend_by_code($1)`, [aliceCode]))).rejects.toThrow(/permission denied/);
  });

  it('add_friend_by_code creates a pending request, idempotently, tolerating spaces, dashes and case', async () => {
    const code = (await db.query<{ friend_code: string }>(`select friend_code from public.profiles where id = $1`, [bob])).rows[0]!.friend_code;
    const spaced = `${code.slice(0, 3).toLowerCase()}-${code.slice(3)}`;
    const a = await as(db, { user: alice }, () => db.query<{ add_friend_by_code: string }>(`select public.add_friend_by_code($1)`, [spaced]));
    const b = await as(db, { user: alice }, () => db.query<{ add_friend_by_code: string }>(`select public.add_friend_by_code($1)`, [code]));
    expect(b.rows[0]!.add_friend_by_code).toBe(a.rows[0]!.add_friend_by_code);
    const rows = await db.query<{ status: string; requester_id: string; addressee_id: string }>(`select status, requester_id, addressee_id from public.friendships`);
    expect(rows.rows).toEqual([{ status: 'pending', requester_id: alice, addressee_id: bob }]);
  });

  it('a pending request does not reveal cards; the requester cannot accept it', async () => {
    const snaps = await as(db, { user: alice }, () => db.query(`select owner_id from public.hero_snapshots`));
    expect(snaps.rows).toHaveLength(1);
    const upd = await as(db, { user: alice }, () => db.query(`update public.friendships set status = 'accepted'`));
    expect(upd.affectedRows).toBe(0);
  });

  it('once the addressee accepts, the two see each other public cards, and only each other', async () => {
    const upd = await as(db, { user: bob }, () => db.query(`update public.friendships set status = 'accepted'`));
    expect(upd.affectedRows).toBe(1);
    const aSees = await as(db, { user: alice }, () => db.query<{ owner_id: string }>(`select owner_id from public.hero_snapshots order by card->>'name'`));
    expect(aSees.rows.map((x) => x.owner_id)).toEqual([alice, bob]);
    const bSees = await as(db, { user: bob }, () => db.query<{ owner_id: string }>(`select owner_id from public.hero_snapshots order by card->>'name'`));
    expect(bSees.rows.map((x) => x.owner_id)).toEqual([alice, bob]);
    const carolSees = await as(db, { user: carol }, () => db.query<{ owner_id: string }>(`select owner_id from public.hero_snapshots`));
    expect(carolSees.rows.map((x) => x.owner_id)).toEqual([carol]);
    const profiles = await as(db, { user: alice }, () => db.query(`select id from public.profiles`));
    expect(profiles.rows).toHaveLength(2);
  });

  it('even accepted friends cannot read each other workouts', async () => {
    const r = await as(db, { user: bob }, () => db.query<{ owner_id: string }>(`select owner_id from public.workouts`));
    expect(r.rows.map((x) => x.owner_id)).toEqual([bob]);
  });

  it('the addressee cannot change anything but status (column grants)', async () => {
    await expect(as(db, { user: bob }, () => db.query(`update public.friendships set requester_id = requester_id`))).rejects.toThrow(/permission denied/);
  });
  it('a client cannot insert a friendship directly (only add_friend_by_code)', async () => {
    await expect(as(db, { user: carol }, () => db.query(`insert into public.friendships (requester_id, addressee_id) values ($1, $2)`, [carol, dave]))).rejects.toThrow(/permission denied/);
  });
  it('a user can rename themselves but not others, and cannot change their friend code', async () => {
    const own = await as(db, { user: alice }, () => db.query(`update public.profiles set display_name = 'Alice2' where id = $1`, [alice]));
    expect(own.affectedRows).toBe(1);
    const other = await as(db, { user: alice }, () => db.query(`update public.profiles set display_name = 'Pwned' where id = $1`, [bob]));
    expect(other.affectedRows).toBe(0);
    await expect(as(db, { user: alice }, () => db.query(`update public.profiles set friend_code = 'AAAAAA' where id = $1`, [alice]))).rejects.toThrow(/permission denied/);
  });
});

describe('challenges and battles', () => {
  it('are readable by the two parties only', async () => {
    for (const u of [alice, bob]) {
      const c = await as(db, { user: u }, () => db.query(`select id from public.challenges`));
      const b = await as(db, { user: u }, () => db.query(`select id from public.battles`));
      expect([c.rows.length, b.rows.length]).toEqual([1, 1]);
    }
    for (const u of [carol, dave]) {
      const c = await as(db, { user: u }, () => db.query(`select id from public.challenges`));
      const b = await as(db, { user: u }, () => db.query(`select id from public.battles`));
      expect([c.rows.length, b.rows.length]).toEqual([0, 0]);
    }
  });
  it('a party cannot insert, alter or delete challenges and battles', async () => {
    await expect(as(db, { user: alice }, () => db.query(`insert into public.challenges (challenger_id, opponent_id, mode, seed) values ($1, $2, 'friendly', 1)`, [alice, bob]))).rejects.toThrow(/permission denied/);
    await expect(as(db, { user: alice }, () => db.query(`update public.challenges set status = 'failed'`))).rejects.toThrow(/permission denied/);
    await expect(as(db, { user: alice }, () => db.query(`delete from public.battles`))).rejects.toThrow(/permission denied/);
    await expect(as(db, { user: alice }, () => db.query(`insert into public.hero_snapshots (owner_id, card, rules_version, sim_version) values ($1, '{}', 1, 1)`, [alice]))).rejects.toThrow(/permission denied/);
  });
});

describe('anon and service_role', () => {
  it('anon cannot read any private table', async () => {
    for (const t of ['profiles', 'friendships', 'workouts', 'hero_snapshots', 'challenges', 'battles']) {
      await expect(as(db, 'anon', () => db.query(`select * from public.${t}`))).rejects.toThrow(/permission denied/);
    }
  });
  it('anon cannot write either', async () => {
    await expect(as(db, 'anon', () => wk(alice, 'anon-hack'))).rejects.toThrow(/permission denied/);
  });
  it('an authenticated session with no subject sees nothing', async () => {
    const r = await as(db, { user: '' }, () => db.query(`select id from public.workouts`));
    expect(r.rows).toHaveLength(0);
  });
  it('service_role bypasses RLS: reads every workout and writes server tables', async () => {
    const r = await as(db, 'service_role', () => db.query(`select id from public.workouts`));
    expect(r.rows).toHaveLength(4);
    const s = await as(db, 'service_role', () => db.query(`update public.hero_snapshots set rules_version = 2 where owner_id = $1`, [alice]));
    expect(s.affectedRows).toBe(1);
  });
});

describe('account deletion', () => {
  it('cascades to all of a user rows', async () => {
    await db.query(`delete from auth.users where id = $1`, [dave]);
    expect((await db.query(`select 1 from public.profiles where id = $1`, [dave])).rows).toHaveLength(0);
  });
});
