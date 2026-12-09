import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../../supabase/migrations/', import.meta.url);
const sql = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
const stripped = sql.replace(/--.*$/gm, '');
const tables = [...stripped.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)].map((m) => m[1]);

describe('supabase migration', () => {
  it('creates the expected tables', () => {
    expect(tables.sort()).toEqual(['battles', 'challenges', 'friendships', 'hero_snapshots', 'profiles', 'rate_limits', 'workout_mutation_receipts', 'workouts']);
  });
  for (const t of tables) {
    it(`${t}: row level security enabled and at least one policy`, () => {
      expect(stripped).toMatch(new RegExp(`alter table public\\.${t}\\s+enable row level security`, 'i'));
      expect(stripped).toMatch(new RegExp(`create policy \\w+\\s+on public\\.${t}\\b`, 'i'));
    });
  }
  it('never grants client write policies on server-authoritative tables', () => {
    for (const t of ['hero_snapshots', 'battles', 'workouts']) {
      const policies = [...stripped.matchAll(new RegExp(`create policy \\w+\\s+on public\\.${t}\\s+for (\\w+)`, 'gi'))].map((m) => m[1].toLowerCase());
      expect(policies.every((p) => p === 'select')).toBe(true);
    }
    for (const t of ['challenges', 'hero_snapshots', 'battles', 'workouts']) {
      expect(stripped).toMatch(new RegExp(`revoke insert, update, delete on public\\.${t} from authenticated`, 'i'));
    }
  });
  it('workouts are readable only by their owner', () => {
    const w = [...stripped.matchAll(/create policy \w+\s+on public\.workouts[^;]*;/gi)].map((m) => m[0]);
    expect(w.length).toBeGreaterThan(0);
    for (const p of w) expect(p).toMatch(/owner_id = \(select auth\.uid\(\)\)/);
  });
  it('workouts carry an idempotency key unique per user', () => {
    expect(stripped).toMatch(/client_op_id\s+text not null/i);
    expect(stripped).toMatch(/unique \(owner_id, client_op_id\)/i);
  });
});
