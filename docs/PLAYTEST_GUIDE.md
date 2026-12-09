# Playtest guide

How to play REPBOUND as a tester, what to try, and how to report what you find. You need no account and no
workout data: the game starts in Local Demo Mode and everything is saved on the device.

## Run it

```bash
npm ci
npm run dev                    # http://localhost:3000 (development: test hooks on)
# or, closer to what players get:
npm run build && npm start     # production build, service worker on, test hooks off
```

Use a phone, or desktop Chrome DevTools device mode at 360×800, 390×844 or 430×932. The game is built
for portrait phones first; on a desktop it shows a centred column.

## Session 1: the first two minutes (new player)

Start in a fresh profile or a private window.

1. **Title**: a hero sleeps by a campfire. Tap **Begin your legend**.
2. **Who are you?**: name the hero and pick skin, hair colour and hair style. The hero is shown large.
3. **Premise and first session**: tap **Forge my first session**, then log the sample session (or your own:
   pick exercises, sets, reps, load).
4. **Forge**: watch the reward sequence. The hero's look changes partway through; XP, level and
   attributes rise.
5. **New gear**: tap **Equip** on the reward you were given.
6. **Hearth**: the sanctuary. Watch for a minute without touching anything, then tap the hero, the fire,
   the dummy, the weapon rack and the trophy shelf.
7. **Anvilheart stirs**: tap **Enter the Arena** and **Fight** the boss, Anvilheart. Watch for telegraphs on
   the floor before its heavy attacks.
8. **Results**: read what happened and why.
9. Close the tab, reopen it: your hero, sessions and rewards must all still be there.

Write down the moment you first felt attached to the hero (or that you never did), and anything you had
to guess.

## Session 2: a developed hero

Open the menu (☰ at the top right) → **Demo heroes** and enter one (a new player can also tap
**Try a demo hero** on the title screen):

| Demo | What to look for |
|---|---|
| Day One | a brand-new hero after a single strength session |
| Iron, Week Two | an early Iron build: low, wide stance; the camp has become a hut |
| Gale, Four Months In | a developed Gale hero: on the toes, forward lean |
| Flow, Four Months In | a developed Flow hero: tall, calm, centred |
| Hybrid, Ten Months In | an advanced hybrid: two families' traits in one body |

The sanctuary grows with level (Camp → Hut → Training Hall → Champion's Keep), so compare the demos'
Hearths too. Demo heroes are clearly labelled, never uploaded and never used for competitive play. Your own hero is
untouched; **Exit** in the banner returns to it.

Try in each demo:
- Can you tell the families apart by **posture and movement alone** (ignore colours and effects)?
- Does a later hero look and move like a stronger, more practised version of the same person?
- **Friends** tab: fight a **Friendly** duel (as you are, gear and all) and a **Balanced** one (equal footing).
  Practice rivals carry a **Simulated** label.
- **Arena** → **Battle history** → **Replay**: a past battle must play out exactly the same way.

## Session 3: edges

- **Night**: change the device clock to 22:00 (or wait), reload. The Hearth should be dark blue, not black,
  and the hero's face and the fire must stay readable.
- **Reduced motion**: turn on the OS setting (or DevTools → Rendering → prefers-reduced-motion). No screen
  shake, no camera punch, fewer particles; everything must still be understandable.
- **Graphics**: menu → Graphics → Saver. Effects thin out and the frame rate caps at 30 fps. Auto
  lowers quality only if the device is struggling.
- **Offline** (production build only): load once, go offline, reload, log a workout. It must save.
- **Small screen**: 360×800. Nothing important may be cut off; every button must be easy to hit.
- **Tab away and back** during a battle and during the Forge: nothing breaks, nothing double-plays.
- **Battle speed**: 1×, 2×, 4× and Skip.

## Test hooks (development builds only)

`window.__REPBOUND_TEST__` exposes the store, the clock, storage and the canvas (`freeze`, `step`,
`stats`, `loseContext`). Production builds do not include it unless built with `NEXT_PUBLIC_TEST_HOOKS=1`
(CI only). The hooks never touch multiplayer rules.

## Scoring sheet

Score each 1–10 and give the reason in one line. A 7 means "I would show this to a friend".

| Area | Question |
|---|---|
| Attachment | Do you care about this hero after two minutes? |
| Evolution | Can you see your workouts in the hero's body and movement? |
| Hearth | Does the sanctuary feel alive when you are not touching it? |
| Combat clarity | Could you always see the hero, the boss and what was about to happen? |
| Combat feel | Did hits land with weight? |
| Logging speed | How long did logging a session take? Was anything fiddly? |
| UI | Readable, thumb-friendly, nothing cut off? |
| Performance | Any stutter, heat or battery drain? (Say which device.) |
| Overall | Would you open this again tomorrow? |

## Reporting a defect

Add a row to `docs/DEFECTS.md`:

- **Severity**: P0 blocks play or loses data · P1 breaks a main feature or badly hurts the experience ·
  P2 noticeable but has a workaround · P3 polish.
- **Where**: screen, viewport, browser and device.
- **Steps**: numbered, from a fresh load or a named demo hero.
- **Expected / actual**, plus a screenshot.

Never report a measurement you did not take (frame rates, battery, device names): write "not measured"
instead.
