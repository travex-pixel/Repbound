# Deployment

**Status: live at https://repbound.vercel.app.** The owner imported the repository in the Vercel dashboard
(Git integration, Local Demo Mode, no environment variables). The production branch is the default branch,
`ccr-0cb96369-b0s4g2`, so **every push to it deploys to production**; pull requests get preview URLs. The
first production deploy was commit 44174b6 (Vercel commit status "success"), and the live site passed
`npm run smoke:prod -- https://repbound.vercel.app` on 2026-12-09 (headless Chromium; real phones NOT VERIFIED).
No Supabase project exists. The Supabase steps below are a procedure to follow, not a record of a run.

## Vercel

1. Import the repository in Vercel. Framework preset: **Next.js** (auto-detected). Root directory: the repository root.
2. Node.js version: set by `engines` in `package.json` (`>=20.9.0 <25`), which overrides Project Settings, so Vercel
   builds and runs on **24.x**. Keep the upper bound: with an open range (`>=20.9.0`) Vercel picks its newest Node
   (26.x when checked), which this project has not been tested on. Raise it only after testing the new major.
3. Install and build commands: leave Vercel's defaults (it runs `npm install`, then `npm run build`). `npm run build`
   runs `prebuild`, which generates `public/assets/index.json`; overriding the build command with plain
   `next build` would ship without artist items. Output directory: leave as the default.
4. Environment variables (Project Settings, Environment Variables), see `.env.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`: optional (below). For a demo, set nothing.
   - Do **not** set `SUPABASE_SERVICE_ROLE_KEY` on the app project. It belongs only in Supabase edge functions
     (injected there by Supabase).
   - Leave `NEXT_PUBLIC_TEST_HOOKS` unset in Vercel. A Vercel build with hooks enabled fails during configuration. Local test-hook builds require Local Demo Mode or a loopback Supabase URL.
5. The production branch is the repository's default branch, `ccr-0cb96369-b0s4g2`. Pull requests get preview
   deployments; they work without Supabase.
6. After a deploy, smoke-test the live site: `npm run smoke:prod -- https://<project>.vercel.app` (taps through a new
   player's first fight, reload, all tabs, offline reload, demo hero and Studio; fails on any page, console or HTTP
   error; screenshots in `test-results/smoke/`).

### Pre-deploy check (2026-12-09, commit after 6f81b8a)

Run locally on a fresh clone, with Vercel's own builder and no environment variables:

- `vercel build --prod` (Vercel CLI, project settings: framework Next.js, defaults): build completed; static output
  includes `assets/index.json`; the service worker is prerendered at `/serwist/sw.js`. With the old open `engines`
  range the CLI warned that Node 26.x would be used; with `<25` it selects 24.x.
- Node 24: `next start` on the Turbopack production build (no test hooks) passed `scripts/smoke-prod.mjs`, and the
  full Chromium e2e suite (22 specs, including visual baselines) passed against a Turbopack build with test hooks.
- Not verified: a build on Vercel's own machines, and the live URL (no Vercel access from the authoring session).
  npm 11 prints "install scripts not yet covered by allowScripts" for esbuild and @swc/core; the build does not need
  them (esbuild bundled the service worker in the same run).

### Without Supabase

If both `NEXT_PUBLIC_SUPABASE_*` variables are unset or empty, the app runs in **Local Demo Mode**: saves are in
IndexedDB on the device, rivals are simulated and labelled as such, and no network call to Supabase is made.
Nothing fails; it is a supported configuration.

## Supabase (optional)

From `supabase/README.md` (that file is the source of truth; every step there is NOT VERIFIED until run):

```
supabase login
supabase link --project-ref <ref>
supabase db push                      # applies supabase/migrations/0001_init.sql
npx esbuild src/core/social/server.ts --bundle --format=esm --platform=neutral --outfile=supabase/functions/_shared/core.js
supabase functions deploy resolve-challenge
supabase functions deploy submit-workouts
```

Re-bundle and redeploy the functions whenever `src/core/` changes so server and client run the same rules version.
Then set the two public variables in Vercel from Supabase Project Settings, API, and redeploy.

## PWA behaviour

- The service worker is built by Serwist at `/serwist/sw.js` (route `app/serwist/[path]/route.ts`, source `app/sw.ts`)
  and registers only in production builds. `npm run dev` never registers it.
- After one online visit the app shell (`/`, `/artist-preview`, `/~offline`), JS/CSS chunks, fonts and
  `public/**` (icons, `assets/**`, `assets/index.json`) are precached, so the game opens offline. Saves are in IndexedDB;
  the worker never reads or writes IndexedDB or localStorage.
- Unknown routes fall back to `/~offline` when there is no network.
- **Never cached** (NetworkOnly): `/api/**`, any Supabase host (`*.supabase.co`, `*.supabase.in`, and the
  `NEXT_PUBLIC_SUPABASE_URL` origin), any request carrying an `Authorization` header, non-GET requests and all
  cross-origin requests. Rules live in `app/pwa/rules.ts`; `tests/unit/pwa.test.ts` pins them.
- **Updates.** Every deploy changes the precache revision. The new worker installs in the background and **waits**; it
  does not take over mid-session, so a battle is never interrupted. When it is ready the page fires a window event:

  ```ts
  window.addEventListener('repbound:sw-update', (e) => {
    const { apply } = (e as CustomEvent<{ apply: () => void }>).detail;
    // Show "New version ready" in a safe place (never mid-battle); call apply() when the player agrees.
  });
  ```

  `apply()` asks the waiting worker to activate and reloads the page once it controls it. If the UI never calls it, the
  new version activates on the next launch after all tabs are closed. Activation deletes only stale caches whose
  names start with `repbound-`; the old precache is replaced cleanly.
  Note: the event fires once per page load (when the worker is waiting); a UI that mounts later should also check
  `navigator.serviceWorker.getRegistration().then(r => r?.waiting)`.
- The worker file is served with `Cache-Control: no-cache` so browsers pick up new versions promptly.

## Verification

Offline check (`tests/e2e/pwa.spec.ts`, tagged `@critical`): visit online, wait for the worker to control the page, go
offline, reload, and `data-testid="app"` is visible; an unknown route shows the offline page. It needs a production
server (the worker is disabled in dev; the spec skips itself against `next dev`):

```
npx next build --webpack && npx next start -p 3202 && npx playwright test tests/e2e/pwa.spec.ts
```

Use `--webpack` only inside a git worktree with a symlinked `node_modules`; a normal checkout uses plain `next build`.

## CI

`.github/workflows/ci.yml` (pull requests, pushes to `main`, manual): assets, typecheck, lint, unit tests, balance smoke
(skips with a note if the lab is absent), build, then the `@critical` Playwright subset against `next start`.
`.github/workflows/full.yml` (manual, weekly): the full Playwright suite and the full balance lab. No secrets are
required; the Supabase variables are read from optional repository secrets and may be absent. The CI build sets
`NEXT_PUBLIC_TEST_HOOKS=1` for its throwaway build only; it is never deployed.

## Security checklist

- [ ] `SUPABASE_SERVICE_ROLE_KEY` is not in Vercel, the client bundle or any `NEXT_PUBLIC_*` variable.
- [ ] Row Level Security is on for every table (`select tablename, rowsecurity from pg_tables where schemaname = 'public';`).
- [ ] `NEXT_PUBLIC_TEST_HOOKS` is unset or empty in Production (hooks are on whenever `NODE_ENV !== 'production'`).
- [ ] Only the anon key is public; open sign-ups are off if the alpha is invite-only.
- [ ] `.env*` files are untracked (`.gitignore`); `.env.example` has names only.
- [ ] Edge functions keep JWT verification on.
- [ ] No API route or Supabase response is cacheable by the service worker (unit-tested).
