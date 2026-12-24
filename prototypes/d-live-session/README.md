# Prototype D: the live session (3D concept)

A concept render, not game code. It shows one continuous 3D lakeside world for a live gym session:
the set as the scene, rest as a place that calls you back, the session as a lit trail, and a body
built from logged sets. The finished clip is `docs/concept/live-session-concept.mp4`.

- `scene.js` builds the world and the athlete in three.js. Every value is a pure function of time.
  The athlete is a joint-driven puppet with separate geometry for the nine muscle groups used by
  `src/core/character/physique.ts`. The 3D view renders at one third resolution and scales up with
  nearest-neighbour sampling, which keeps the pixel look of the current game.
- `render.mjs` captures frames in headless Chromium; `audio.mjs` synthesises the soundtrack.

```bash
cd prototypes/d-live-session
npm install                      # three.js and the three fonts; Playwright comes from the repository root
npm run stills                   # out/still-*.png
DSF=1.5 npm run video            # out/live-session-concept.mp4 (needs ffmpeg)
```

Open `index.html?play` through any static server to watch it in real time.

Frames were captured offline with software rendering. Frame rate on a phone is NOT VERIFIED.
Nothing here is wired into the app, and adopting 3D would change Directive 2's rendering stack,
which is the owner's decision.
