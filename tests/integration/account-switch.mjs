// Start next dev with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3477 and NEXT_PUBLIC_SUPABASE_ANON_KEY=local-fixture.
// Run node tests/integration/account-switch.mjs <local game URL> [screenshot.png].
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const game = new URL(process.argv[2]);
assert.ok(['localhost', '127.0.0.1'].includes(game.hostname));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  // Synthetic local sessions and intercepted PostgREST responses. No service is required.
  function session(id) {
    return { access_token: 'fixture-only', refresh_token: 'fixture-only', token_type: 'bearer',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id, email: id + '@example.invalid', aud: 'authenticated', role: 'authenticated',
        app_metadata: {}, user_metadata: {} } };
  }
  await page.addInitScript(s => localStorage.setItem('sb-127-auth-token', JSON.stringify(s)), session('first'));
  let switched = false;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await page.route('http://127.0.0.1:3477/**', async route => {
    const second = switched;
    if (second) await pending;
    await route.fulfill({ status: 200, headers: {
      'Content-Range': '*/' + (second ? 7 : 0), 'Content-Type': 'application/json',
      'Access-Control-Expose-Headers': 'Content-Range',
    }, body: route.request().method() === 'HEAD' ? '' : 'null' });
  });
  await page.goto(game.href, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await page.getByTestId('btn-begin').waitFor();
  await page.evaluate(() => {
    const store = window.__REPBOUND_TEST__.store;
    store.createHero({ name: 'Aster', appearance: { skinTone: 1, hairColor: 0, hairStyle: 0, build: .5, eyeColor: 0 } });
    store.completeOnboarding();
    store.logWorkout({ id: 'local-session', performedAt: store.clock(), category: 'run', durationMin: 25, distanceKm: 3 });
    for (const event of store.getState().rewards) store.consumeReward(event.id);
  });
  await page.getByTestId('btn-menu').click();
  await page.getByTestId('link-upload').waitFor();
  switched = true;
  await page.evaluate(s => {
    localStorage.setItem('sb-127-auth-token', JSON.stringify(s));
    const channel = new BroadcastChannel('sb-127-auth-token');
    channel.postMessage({ event: 'SIGNED_IN', session: s });
    channel.close();
  }, session('second'));
  await page.getByTestId('account-status').filter({ hasText: 'second@example.invalid' }).waitFor();
  await page.getByTestId('account-section').scrollIntoViewIfNeeded();
  if (process.argv[3]) await page.screenshot({ path: process.argv[3], style: 'nextjs-portal { display:none }' });
  const stale = await page.getByTestId('link-upload').count();
  release();
  await page.getByTestId('link-keep-local').waitFor();
  assert.match(await page.getByTestId('link-sheet').innerText(), /Account: 7 workouts/);
  assert.equal(stale, 0, 'A new account saw the previous account’s upload offer while its own lookup was pending');
  console.log('PASS: first account could upload, the pending second account had no offer, and its seven workouts produced the choice screen');
} finally {
  await browser.close();
}
