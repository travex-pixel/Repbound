// Exercise the submit-workouts handler with a locally injected database failure.
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';

const result = await build({
  entryPoints: ['supabase/functions/submit-workouts/index.ts'],
  bundle: true,
  format: 'cjs',
  write: false,
  external: ['jsr:*', '../_shared/core.js'],
});

const rows = new Map();
let publicationUnavailable = true;
let handle;
const database = {
  auth: { getUser: () => ({ data: { user: { id: 'fixture' } } }) },
  from(table) {
    return {
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      single() { return { data: { display_name: 'Fixture' } }; },
      limit() { return { data: [...rows.values()] }; },
      upsert(input) {
        if (table === 'workouts') {
          for (const row of input) rows.set(row.id, row);
          return { error: null };
        }
        assert.equal(table, 'hero_snapshots');
        return { error: publicationUnavailable ? { message: 'unavailable' } : null };
      },
    };
  },
};

const core = {
  RULES_VERSION: 1, SIM_VERSION: 1,
  validateWorkout: workout => ({ ok: true, workout }),
  cardFromLedger: ({ workouts }) => ({ count: workouts.length }),
};
runInNewContext(result.outputFiles[0].text, {
  require(name) {
    if (name === '../_shared/core.js') return core;
    assert.equal(name, 'jsr:@supabase/supabase-js@2');
    return { createClient: () => database };
  },
  Response,
  Deno: { serve: callback => { handle = callback; }, env: { get: () => '' } },
});

const workout = { id: 'session', performedAt: new Date().toISOString(), source: { kind: 'manual' } };
const body = JSON.stringify({ workouts: [{ opId: 'retry', workout }] });
const send = () => handle(new Request('https://fixture.invalid', { method: 'POST', body }));
const first = await send();
assert.equal(first.status, 503);
assert.equal((await first.json()).accepted, undefined);
assert.equal(rows.size, 1);
publicationUnavailable = false;
const retry = await send();
assert.equal(retry.status, 200);
assert.deepEqual((await retry.json()).accepted, ['retry']);
assert.equal(rows.size, 1);
console.log('PASS: snapshot publication failure retries without duplicating the workout.');
