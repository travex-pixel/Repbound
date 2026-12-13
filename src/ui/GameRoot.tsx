'use client';
// Boots the browser runtime once (IndexedDB save, artist items, the Pixi director), then hands it
// to GameApp. Boot is shared by Strict Mode's double effects, so there is one store and one canvas.
import { useEffect, useState } from 'react';
import { bootRuntime, type GameRuntime } from '../state/boot';
import { loadRegistry } from '../assets/registry';
import { spriteSourceFromRegistry } from '../assets/sprites';
import { bodySpriteId } from '../assets/schema';
import { registerItems } from '../core/items/inventory';
import { createPixiDirector, type PixiDirector } from '../render/pixi/director';
import { setGameSprites } from '../render/pixi/world';
import { setTitleLook } from '../render/pixi/scenes/hearth';
import { derive } from '../state/store';
import { generateDemoProfile, saveFromDemo } from '../core/demo/profiles';
import { gameCanvasCreations, peekGameCanvas } from '../render/pixi/GameCanvas';
import { liveTextureCount } from '../render/pixi/textures';
import { readQualityPreset } from './quality';
import { BootScreen } from './BootScreen';
import { GameApp } from './GameApp';
import { isDebug } from './env';
import { setNetRuntime } from '../net/runtime';
import { getSupabaseConfig } from '../net/config';

interface Booted { runtime: GameRuntime; director: PixiDirector; assetProblems: string[] }

let booting: Promise<Booted> | null = null;

async function boot(sessionOnly: boolean): Promise<Booted> {
  const runtime = await bootRuntime({ sessionOnly });
  setNetRuntime(sessionOnly ? null : { outbox: runtime.outbox, storage: runtime.storage });
  // Multiplayer sync loads only in a configured build; Local Demo Mode never pulls in the network client.
  if (!sessionOnly && getSupabaseConfig()) void import('../net/startSync').then((m) => m.startNetSync(runtime)).catch(() => { /* stays local */ });
  const assetProblems: string[] = [];
  try {
    const reg = await loadRegistry();
    registerItems(reg.items());
    const sprites = spriteSourceFromRegistry(reg);
    const ids = [
      ...reg.items().flatMap((i) => i.layers.map((l) => l.sprite)).filter((s) => s.startsWith('png:')),
      ...Object.keys(reg.bodyOverrides()).map(bodySpriteId),
    ];
    assetProblems.push(...reg.problems(), ...(await sprites.preload([...new Set(ids)])));
    setGameSprites(sprites);
  } catch (e) {
    assetProblems.push(`artist assets were not loaded: ${(e as Error).message}`);
  }
  // The title screen shows the first demo hero asleep by the fire until the player makes their own.
  try {
    const now = runtime.clock();
    setTitleLook(derive(saveFromDemo(generateDemoProfile('day1', now), now), now).look);
  } catch { /* title hero is decoration */ }
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const director = createPixiDirector({ now: runtime.clock, quality: readQualityPreset(), reducedMotion: reduced });
  if (isDebug()) installTestHook(runtime, director);
  return { runtime, director, assetProblems };
}

function installTestHook(runtime: GameRuntime, director: PixiDirector): void {
  const w = window as unknown as Record<string, unknown>;
  const prev = (w.__REPBOUND_TEST__ as Record<string, unknown> | undefined) ?? {};
  w.__REPBOUND_TEST__ = {
    ...prev,
    store: runtime.store,
    outbox: runtime.outbox,
    clock: runtime.clock,
    storage: { backend: runtime.storage.backend, flush: () => runtime.storage.flush(), pending: () => runtime.storage.pending },
    canvas: {
      freeze: (on = true) => director.canvas.setFrozen(on),
      step: (frames = 1, dt = 1 / 60) => director.canvas.step(frames, dt),
      stats: () => director.canvas.stats(),
      loseContext: (ms = 200) => director.canvas.simulateContextLoss(ms),
      creations: () => gameCanvasCreations(),
      alive: () => peekGameCanvas() !== null,
      textures: () => liveTextureCount(),
    },
  };
}

export function GameRoot({ temporary }: { temporary: boolean }) {
  const [booted, setBooted] = useState<Booted | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (booting ??= boot(temporary)).then((b) => { if (alive) setBooted(b); }, (e: unknown) => { if (alive) setError((e as Error)?.message ?? String(e)); });
    return () => { alive = false; };
  }, [temporary]);
  if (error) return <BootScreen message={`REPBOUND could not start: ${error}`} />;
  if (!booted) return <BootScreen />;
  return <GameApp store={booted.runtime.store} director={booted.director} temporary={temporary} />;
}
