import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { as, createDb, newUser } from './helpers/pg';

describe('publishing a resolved challenge', () => {
  let db: Awaited<ReturnType<typeof createDb>>;
  let challenger: string;
  let opponent: string;
  beforeAll(async () => {
    db = await createDb();
    challenger = await newUser(db, 'Fixture A');
    opponent = await newUser(db, 'Fixture B');
  });
  afterAll(() => db.close());

  const result = () => ({
    record: { id: randomUUID(), at: '2026-12-09T10:00:00Z', setup: { seed: 42 } },
    rulesVersion: 1, simVersion: 1, summary: { winner: 'a' },
    challengerCard: { name: 'A' }, opponentCard: { name: 'B' },
  });
  const publish = (id: string, value: object) => db.query(
    'select public.store_resolved_challenge($1,$2,$3,$4,$5,$6)',
    [id, challenger, opponent, 'friendly', 42, JSON.stringify(value)],
  );

  it('rolls back a failed card write and stores the replay and both cards on retry', async () => {
    const id = randomUUID();
    const valid = result();
    const { opponentCard: _missing, ...invalid } = valid;
    await expect(as(db, 'service_role', () => publish(id, invalid))).rejects.toThrow(/null value/);
    for (const table of ['challenges', 'battles', 'hero_snapshots']) {
      expect((await db.query('select 1 from public.' + table)).rows).toHaveLength(0);
    }
    await as(db, 'service_role', () => publish(id, valid));
    const replay = await db.query('select record from public.battles where challenge_id = $1', [id]);
    expect(replay.rows).toEqual([{ record: valid.record }]);
    const cards = await db.query("select card->>'name' as name from public.hero_snapshots order by name");
    expect(cards.rows).toEqual([{ name: 'A' }, { name: 'B' }]);
  });

  it('exposes publication only to the server role', async () => {
    for (const actor of ['anon', { user: challenger }] as const) {
      await expect(as(db, actor, () => publish(randomUUID(), result()))).rejects.toThrow(/permission denied/);
    }
  });
});
