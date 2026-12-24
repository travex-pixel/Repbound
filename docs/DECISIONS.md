# Decisions

Newest last. Each records what was decided, why, and what would reverse it.

**D1 — Stack: Vite + React + TypeScript, no Next.js.** REPBOUND is a client-only game; ASCEND's Next.js
App Router adds SSR concerns with no benefit here. Vite gives two static entries (`/` and
`/artist-preview/`) with no rewrites, fast builds, Vercel-compatible output. Reverse if server rendering
or API routes become necessary (they are not: multiplayer would use Supabase directly).

**D2 — Renderer: low-resolution Canvas2D pixel renderer, not PixiJS.** Internal canvas ≈ CSS size ÷ 2
(195×422 on a 390×844 phone) upscaled with nearest-neighbour. Chosen because (a) it produces the
"premium pixel-inspired" look of the concept boards natively, (b) 82k pixels per frame is cheap on weak
phones and avoids DPR and GPU texture limits, (c) the ASCEND audit found every reusable piece of feel code
(pose channels, damped blending, hit-stop table, camera spring/trauma, particles) is plain maths, while
ASCEND's Pixi code is scene-graph-specific. Reverse if profiling shows Canvas2D cannot hold 60 fps.

**D3 — Progression is a pure function of the workout ledger.** `computeProgress(workouts)` replays every
workout under the current rules version. This gives idempotency, duplicate protection, transparent edits
and deletes, and versioned formulas for free. Cost is negligible (a year of daily logs is < 400 entries).

**D4 — Combat is a discrete 20 Hz tick simulation on a 1-D line,** rebuilt rather than ported from ASCEND's
real-time World.ts (2,253 lines, live input, no replay log). Events carry ticks; a battle is reproduced from
`BattleSetup` (sim version, seed, both combatants). The renderer interpolates.

**D5 — Saves in localStorage with a backup key,** following ASCEND's SaveManager pattern (versioned
migrations, sanitiser, backup rotation, read-only when a save is newer than the code), without IndexedDB:
a save is tens of kilobytes. Reverse if saves approach 1 MB.

**D6 — Audio is synthesised (ported from ASCEND's offline synth),** played through Web Audio
`AudioBuffer`s instead of Howler. No audio files are needed, so there is nothing to license.

**D7 — ASCEND reuse is by the owner's direction.** ASCEND has no LICENSE file; it belongs to the same
owner, whose mission brief directs reuse of its proven technology. Ported files carry a header naming the
source file. See `docs/ASCEND_REUSE_AUDIT.md`.

**D8 — Harness adoption: installed, not forked.** The kit was installed with `install.mjs` (v0.6.0,
browser-game profile). `parallel_agents` raised from 3 to 5 at the operator's request for 4–6 concurrent
workers. See `docs/HARNESS_ADOPTION.md`.

**D9 — Artist assets live in a top-level `assets/` folder, bundled by Vite's `import.meta.glob`.**
Dropping `assets/equipment/<id>/item.json` + PNGs adds an item with no index file and no code change;
Vite fingerprints the PNGs for caching. (Acceptance A5 said `public/assets`; the intent — data and PNGs
only, no `src/` change — is unchanged.) Reverse if assets must be swapped without a rebuild.

**D10 — Typography: Cinzel (titles), Alegreya Sans (body), Pixelify Sans (numbers and stats),**
bundled from `@fontsource/*` (SIL OFL 1.1, served from our own build; no font CDN at runtime). Three
faces: a carved fantasy display face, a warm humanist body face readable at 14 px, and a pixel face that
ties numbers to the pixel-art world. Reverse if the bundle weight matters more than identity.

**D11 — React talks to the canvas only through `Director` (`src/render/director.ts`).** The UI asks for
scenes (`hearth`, `forge`, `arena`, `battle`, `rivals`, `preview`, `title`); the director draws them and
reports battle HUD values back. This let the UI and the renderer be built in parallel, and keeps React
out of the frame loop.

## Directive 2 (2026-12-09) — stack decisions superseded by the operator

**D12 — Next.js 16 (App Router) replaces Vite (supersedes D1).** Mandated. Routes `/` (game) and
`/artist-preview` (Studio). Pixi and every browser-only module load through `next/dynamic` with
`ssr: false` inside small client components; pages stay server components, so there is nothing to
hydrate in the canvas tree. Vite remains only as Vitest's internal engine.

**D13 — PixiJS v8 composes every scene (supersedes D2), with the pixel look preserved.** One persistent
Pixi `Application` (GameCanvasProvider) renders at a low internal resolution (CSS size ÷ pixel scale,
`antialias: false`, `resolution: 1`, nearest scaling, CSS `image-rendering: pixelated`). The procedural
Canvas2D painters and the hero rig built in wave B are kept: static scene layers are baked once into
textures; each animated character renders into its own small canvas (threshold + ink outline) that is
uploaded to a texture per frame. Pixi provides the single WebGL context, batching, parallax containers,
particles, blend-mode lighting, context-loss handling and texture ownership. On DPR: the internal canvas is
deliberately DPR-independent because the art is pixel art. Quality presets change the pixel scale cap,
particle budgets and post effects, not the DPR.

**D14 — IndexedDB saves (supersedes D5)** through `idb`, behind the existing `StorageLike` seam: an
in-memory mirror loaded at boot and written behind to IndexedDB (flushed on `pagehide` and
`visibilitychange`), so SaveStore's tested rules (backup rotation, read-only newer schema, corruption
fallback) are unchanged. One-time import from localStorage. An IndexedDB outbox queues server operations.

**D15 — Artist assets move to `public/assets/`** (Next serves only `public/`); `scripts/asset-index.ts`
generates `public/assets/index.json` before `dev` and `build`, and a dev-only route rescans on request,
so dropping a folder still adds an item with no code change (supersedes D9's mechanism, not its intent).

**D16 — PWA via Serwist** (`serwist` + `@serwist/turbopack` 9.6.0 for Next 16's Turbopack build, the maintained successor of next-pwa): versioned precache
of the app shell and game assets, runtime cache for same-origin static assets only, never for Supabase or
authenticated API calls; updates wait for the next launch, so no save is ever touched.

**D17 — Tailwind CSS v4** for the DOM UI with theme tokens in `@theme`; the canvas is unaffected.

**D18 — Scene composition: Canvas2D painters as textures inside one Pixi stage; scenes are long-lived.**
The rig, environment and boss painters (wave B) stay Canvas2D and are composed by Pixi as textures:
environment layers merged into runs (static runs baked once, dynamic runs re-uploaded), one canvas per
actor, one FX canvas. Two scenes cover the game: the Hearth also hosts the title, look preview and Forge;
the Arena also hosts rivals and battles. Requests between those apply in place, so the Forge starts in
the room the player was looking at and a fight begins with a camera move rather than a cut. Integer 2×
zoom for close-ups. *Why:* reuses the tested painters and post pass (D13) while giving one WebGL context,
GPU compositing, texture ownership and cross-fades. *Cost:* per-frame texture uploads (one per actor,
one per dynamic run, one FX canvas); measured in e2e stress runs, and Saver drops the dynamic runs.

**D19 — Canvas glows are encoded as colour plus coverage, not as black-backed additive bitmaps.**
Light pools (`PoolPainter`) store the light colour at full value with its strength in alpha and nothing
outside the circle. *Why:* under D18 a dynamic run is a transparent canvas composited normally by Pixi;
the old black-backed bitmap drawn with `lighter` left a translucent black rectangle per pool and replaced
the scene inside it (review cycle 1, P1-3). The new encoding gives the same additive result on an opaque
Canvas2D target, so the labs and the Studio are unchanged. *Rule:* any future glow painter follows the
same encoding.

**D20 — Docked framing follows the DOM dock's geometry.** Tabs with a dock frame the world so the floor
line sits 14 CSS px above the dock's top edge, computed from the dock's CSS (46dvh, 50dvh at ≤ 700 px,
the 64 px nav and the measured bottom safe-area inset) in `src/render/pixi/framing.ts`. *Why:* a fixed
fraction (47% of the height) put the fighters' feet under the dock (D-012). *Cost:* the numbers are
duplicated between CSS and TypeScript; `tests/unit/framing.test.ts` mirrors them and the comment in
`framing.ts` names the CSS rule, so a change to one must change both.

**D21 — One player across two views.** Athlete is an opt-in route at `/athlete`. Its portrait uses
the player's appearance and replays real workout prefixes with the current rules. Comparisons
hold clothing and pose constant. Classic keeps its rig and progression. There is no second ledger
or schema conversion. Corrections therefore affect both views and can change past comparisons.

**D22 — Confirm local writes before celebrating.** Athlete requires an exclusive writer and
IndexedDB. A failed transaction offers an export and retry. Restore needs explicit confirmation
and saves the previous player in the same batch. A browser-local backup cannot protect against
site data deletion. Keep a separate file outside the browser. The optional diary is separate
from save exports and journey images. Neither the diary nor the image is uploaded by the app.

**D23 — Separate animation from workout writes.** The front-facing rig shares hand anchors and
clothing across previews, Hearth actions and celebration clips. A finite cue samples elapsed
time. Replay restarts only the clip. No motion state is stored in a save. Training points allocate
each workout's credited effort to one practice category in the UI. Changing this mapping affects
the presentation of history, never the saved ledger or Classic attributes. Revisit if a sport
needs measured performance records beyond distance and lift load.

**D24 — Keep a Gym session as one workout.** The exercise list can contain repeated IDs with
different loads. A checked row becomes one entry with `sets: 1`. Expanding a grouped exercise
preserves the set count, muscle allocation and the duration floor. Repeats and routines initialise
unchecked rows. Corrections open existing completed sets, and changing a value unchecks its row.
Drafts stay in a separate IndexedDB key scoped to the save creation time. A new session uses
its draft ID, and the confirmed save and draft removal use the same storage batch. A correction
checks the source ID and timestamp. The routine list uses existing player templates. No change
to progression rules or save schema. The high score, movement and reward playback are separate
from the ledger.

**D25 — Memories follow the journal.** Rebuild sport firsts, the first recorded run of at least
5 km and improved lifting records from the ordered, credited history. Replay the prefix ending at
that workout with current rules and the current outfit. A replay has no write callback, and an
edit or deletion can change which workout was first. Sample looks on the welcome screen use a
separate illustration function with no access to persistence. Classic and save formats are unchanged.

**D26 — Athlete navigation and wardrobe.** Home, Train and Me share the same local save.
History and memories belong to Me. Settings are available via the gear. A workout in progress
can be resumed from Home. Outfit previews stay local until Save changes. Optional equipment
fields travel with the existing appearance in backups. Neither the outfit nor replays grant
training credit. The previous stud and wristband values remain readable.

**D27 — Lake friends.** Each optional invitation unlocks the next companion once per
local calendar date. The collection stores a count, the last invitation date and a
selection on the saved hero. No earlier visit history is inferred. Rest days count for
invitations. Only workouts count for athletic progress and active days. The collection
is independent of wardrobe changes and travels with the standard local backup.

**D28 — Monthly book.** A manual visit can add one stamp alongside the existing
companion invitation. Four distinct visit days complete a page. Each calendar
month has a returning edition. Finish a started page after a break before opening
the current one. The archive stores up to twelve month numbers and stamp counts
with no additional visit dates. Seasonal clothing, lake lights and coat colours
are optional cosmetics saved with the athlete. They have no effect on workouts,
training credit or records.

### Athlete collections and historical comparisons

- Each garment is identified by a permanent collection ID and slot. An optional
  hero locker stores ownership and up to three outfits in the existing save and
  backup. Existing players start with their current look. A full outfit replaces
  only its own slots. Trying a look in the wardrobe keeps its normal save step.
- Three kits can be claimed. Court Legends requires a round of three user shots,
  with manual aiming available. Repeated rounds and claims cannot add a second
  copy. Playing, claiming, dressing and sharing create no training records.
- Workout edits and deletions recompute derived records, memories and training
  displays from the remaining journal. They never revoke independent kit or
  lake ownership. Restoring a backup replaces the entire player with that
  snapshot, including the outfits saved at that time.
- Training previews are synthetic and isolated. Historical comparisons use the
  current appearance and rules on both sides. The brief flex after a credited
  workout uses a temporary copy of the drawing inputs.

### Athlete comparison and session impact

- Keep Classic at `/` and the unlisted athlete experience at `/athlete`. Both use the existing
  shared writer. Keep the compatibility link under Advanced and explain the shared journal on entry.
- The welcome screen uses two matched renders and isolated examples. Only the chosen starting
  appearance can pass into creation. No example sessions or credits enter the journal.
- Athlete requests an optional breakdown during the same chronological replay. Capture region
  amounts after daily, repeat and muscle limits. The general score has a separate weekly cap.
  Keep the breakdown outside persisted progress. A correction recomputes all affected sessions.
- A tap on a training contribution opens its inspection view. The impact sheet shows shares
  of the applied regional budget. These shares describe the game, not physiological changes.
- Basketball uses a continuous timing sweep across attempts. Both the meter and Shoot
  accept timed shots. Untimed play keeps the adjustable range and explicit Shoot button.
  Score presentation follows rim contact. The personal best and outfit still save on
  the third committed shot, independent of animation and training history.
- Athlete portraits share the same face, clothing and joint anchors from the opening
  comparison through the studio and game. The scoop neckline belongs to the plain
  sports top. Changing the cut or the visual taper never edits saved training.
- Home's paddle opens a one-bounce pickleball rally. Five returns light up a gold
  trail for this rally. Practice waits for input and never changes the timed best.
  Only the timed best persists as a device preference alongside hoops. Neither
  mode writes to workouts, records, appearance, or training progression.
- The athlete studio samples the existing 80 × 112 rig on a 240 × 336 grid.
  Facial features, garment cuts and shoes follow its anchors while muscle contours
  still come from the training history. Saved looks retain the underlying cut and
  trouser colour when a collection covers them. Revisit density if phone profiling
  shows sustained frame loss.
- Athlete growth styles affect illustration only. Existing saves default to Athletic.
  The fitting room's labelled example uses a synthetic history that never enters
  the save. Coordinated outfits use ordinary editable wardrobe selections.
  Yoga shares mobility credit and retains its title for replay and repeats.
- Personal medals and trophies are self-reported keepsakes. Only workouts
  contribute training credit. Artwork is unofficial. Backups include the
  selected 64 × 64 crop, never the source file. Revisit if an organiser
  provides licensed designs or verified results.
- Athlete form uses the ledger’s capped muscle contributions and local training
  dates. All athletes get seven clear rest days per region, then lose 2.5 points
  of visible form daily down to 30% on day 35 from full form. Up to six
  credited units restore up to 15 points per day. Start is the untrained build. Peak is the first day with
  maximum combined group development under current rules. Backdating, editing
  and deleting replay the curve. No form values, dates or snapshots are stored.
  Classic, measured records and earned totals are independent of the illustration.
- Coast and Club are free wardrobe presets. Cuts, hems and accessory choices
  stay in the existing appearance save and have no effect on training.
  The shoes at the lake open Hurdles. Like Dink, its best is local to this
  browser. Practice can wait at the centre and never writes a score.
- A comeback compares the same local day before and after a new workout.
  The zoomed comparison uses one pose and the current outfit on both sides.
  Hurdles stores up to 512 successful takeoff times for the device best.
  A previous score without timings gets a ghost when matched or beaten.
  Three clears in a single run (including practice) permanently unlock
  Relay shoes in the backed-up locker. No workout or form credit is issued.

### Athlete · Lakeside living
- Store the five Hearth choices alongside saved looks. The fixed anchors keep
  movement and object hit targets predictable. Previewing changes is local
  until Save Hearth, and backups include the chosen furniture. The cabinet
  reads the existing award shelf, so changing the display never edits awards.
- Keep the three main destinations. Home separates a completed activity from
  a live Gym session. Me groups Shop and Inventory beneath the athlete.
- Shuttle Flight only saves a device best in timed play. Slow practice is
  unranked. Neither mode nor ambient actions write training history.

### Athlete race pilot
- Home → Play → Sunset Sprint extends the existing hurdle clock and athlete rig.
  One 14-gate heat uses equal rules by default. Athlete mode adds up to 10%
  clearance tolerance from recorded Speed and Endurance. Perfect timing stays
  identical. Virtual scores never enter a workout or unlock training credit.
- A race link contains a v1 appearance, race alias, visual proportions, bonus
  and jump timings. The fragment can be forwarded. Validate and rebuild on
  read. Treat every link and athlete as self-reported, including cosmetics.
  Do not send account IDs, notes, raw training stats or workout history.
- Local test only. Run the app at http://localhost:3000 and run
  `node_modules/.bin/tsx scripts/arena/host.ts` in a second shell. Use separate
  browser profiles on that computer. Open the race, choose Local party and
  Host TV. Match the mode in two more profiles, enter the code and join.
  Accept on the TV, ready both players and start. Reload a controller and
  return to Local party to reconnect in the same tab. Close the room on TV.
  The server listens on loopback and keeps ephemeral room tokens and
  timestamped inputs in memory. No account identity, durable friends or
  network hosting. Never expose the test server publicly.
- Workout shortcuts, unused custom definitions, favourites and arcade bests
  are local preferences. Saved sets carry their own movement definitions.
  Quick log opens a review. Live routines open unchecked.

### Reviewed strength imports in Athlete

- Train reads a Hevy CSV or pasted set list on-device. Only an explicit public
  link check sends the short workout ID to a fixed public Hevy page via
  Repbound. It uses no account token. Unsupported pages fall back to text
  or CSV. This is a best-effort reader, with no automatic synchronisation.
- Choose a single session and review the mappings. Unsupported sets require
  explicit exclusion. Notes default off. The Gym path opens unchecked sets.
  Saving a completed session writes one unverified external entry through
  the existing ledger. Recheck the original start-minute key and nearby
  strength or bodyweight sessions within ten minutes on write. The original
  key survives edits. Deleting the entry permits a later import.
- Sakura and Varsity use the existing locker. Paw café and Koi garden use
  the existing lounge and display anchors. Neither style nor room actions
  affect workouts.

### Hevy Workout Text

- Start with Share → Copy Text → Workout Text. Only a user action may read
  the clipboard. A normal paste also opens a local review. A link in the
  footer is ignored. Checking a standalone public link still needs a tap.
- A text share can omit duration. Leave it blank and ask for a preset or
  custom minutes. Never estimate training credit from the set count.
  A new unchecked Gym draft does not require a previous duration.

### Summer and festive styling

- Lagoon, Solstice and Noël use the Season Zero locker. The fitting room compares
  the same clothes on the starting and current game builds when visual growth
  is enabled and a workout exists. It does not estimate changes in body fat.
- Lake friends each keep a head and neck accessory independently. Preview is
  local to the dialog. Save outfit updates the chosen friend's appearance only.
  Existing visits, monthly stamps, coats and training credit are unchanged.
- The villa, reading sofa and fir reuse the Stay, Lounge and Display anchors.
  They inherit existing rest, read and wave actions.

### Two views of the same workout
Train with me and All sets edit one device draft. A persisted rest deadline
uses wall time. Arcade time excludes interruptions. Neither timer checks a
set. Suggestions change only draft reps for matching manual routines at
the same load. New draft fields are optional. No workout schema changes.

Compare single changes against the previous entry for that exercise in
the sorted current ledger. Only comparable working sets qualify. Omit a
comparison when the source, load, units or sequence are ambiguous. Rebuild
on correction and deletion. Touching the athlete reuses the read-only
results view for the latest qualifying session. It never invokes logging.
Edit short spoken lines in src/ui/athlete/dialogue.ts. Keep slot zero for
arrivals and the next two for alternating finishes. Leave factual results
outside the dialogue switch.

### Athlete sport equipment and Pro outfits

Home, training icons, movement poses and the courts share original equipment
art in render/athlete/equipment.ts. Competition colours distinguish the edge
and face of a bumper. Plates are decorative and never represent a loaded
weight calculation. The workout log remains the source of truth.
The four new cuts are ordinary wardrobe options on either frame, validated
through CUTS. The Pro row is free and has no effect on ownership or stats.

### Exercise progress in Athlete

Me → Records and Last time in a guided set read the same saved, non-demo
workouts. Each dot represents one session, spaced by session order. The
30-day filter uses recorded calendar days. Tap a top weight to choose
which load to compare. Count all recorded reps at exactly that load and
display set counts alongside them. Volume can rise by adding sets. This
is a record of work, not an estimate of strength or an extra PB award.

Generate a progress card on request from the current outfit, exercise label,
selected measure and summary values. No names of athletes, session titles,
notes, dates or IDs are needed. No new save fields or network calls.

### Athlete · personal and weekly goals

A player can choose one flexible weekly habit and one single-session best.
Weekly progress uses the seven recorded calendar dates ending today. Multiple
workouts on the same date count as one active day, or add their recorded
minutes if minutes are selected. The weekly window rolls forward with no
streak or penalty. The personal target uses all eligible saved history,
including existing bests. A target at a fixed load counts only the matching
reps within one session. A run distance target uses one run.

The private save and its backup contain the targets. Progress, including the
first qualifying date, comes from the saved workouts each time. A correction
or deletion can therefore change the result. Replays grant nothing. For saves
without goals, read the previous device weekly preference until the player
explicitly saves a plan. An empty plan preserves a deliberate removal.

Revisit the two-target limit if testers routinely replace active goals just
to switch between sports.

Keep each session on its recorded calendar date across time zones. Goals
count through the current device's local today. Restoring a backup on a
device one calendar day behind can temporarily exclude the newest session
until that date arrives. The session remains saved.
