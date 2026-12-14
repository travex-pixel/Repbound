'use client';
import { useEffect, useState } from 'react';
import { useGame } from '../state/react';
import { defaultSettings } from '../core/save/schema';
import type { Settings } from '../core/types';
import { sfx } from '../audio/sfx';

export function useSettings(): Settings {
  const g = useGame();
  return g.save?.settings ?? defaultSettings();
}

/** Effective reduced-motion: the setting, falling back to the system preference. */
export function useReducedMotion(): boolean {
  const { reducedMotion } = useSettings();
  const [sys, setSys] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setSys(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reducedMotion === 'on' ? true : reducedMotion === 'off' ? false : sys;
}

export type UiSound = 'takeoff' | 'dink' | 'rim' | 'bounce' | 'net' | 'best' | 'ui_tap' | 'ui_confirm' | 'ui_back' | 'log_stamp' | 'equip' | 'victory' | 'defeat' | 'level_up' | 'item_unlock';
export function play(name: UiSound) {
  try { sfx.play(name); } catch { /* sound is never essential */ }
}

/** Install once: retry audio on gestures, tick on buttons (data-sfx overrides the sound, 'none' silences). */
export function installTapSounds(): () => void {
  const gestures = ['pointerup', 'touchend', 'click', 'keydown'];
  const unlock = () => { void sfx.unlock(); };
  const resume = () => { if (document.visibilityState === 'visible') void sfx.resume(); };
  const onClick = (e: Event) => {
    const btn = (e.target as HTMLElement | null)?.closest?.('button,[role=button]') as HTMLElement | null;
    if (!btn) return;
    const s = btn.dataset.sfx;
    if (s === 'none') return;
    play((s as UiSound) || 'ui_tap');
  };
  for (const event of gestures) window.addEventListener(event, unlock, { capture: true });
  window.addEventListener('pageshow', resume);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('click', onClick, { capture: true });
  return () => {
    for (const event of gestures) window.removeEventListener(event, unlock, { capture: true });
    window.removeEventListener('pageshow', resume);
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('click', onClick, { capture: true });
  };
}

import { useDirector } from '../state/react';
import type { SceneRequest } from '../render/director';

let lastScene: SceneRequest | null = null;
/** The scene the UI last asked for, so a sheet that borrows the canvas can hand it back. */
export const getLastScene = () => lastScene;

/** Ask the canvas for a scene whenever `deps` change; stays quiet while a reward sequence owns the canvas. */
export function useScene(make: () => SceneRequest | null, deps: readonly unknown[]) {
  const director = useDirector();
  const g = useGame();
  const blocked = g.rewards.length > 0;
  useEffect(() => {
    if (blocked) return;
    const req = make();
    if (req) { lastScene = req; director.show(req); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, blocked, director]);
}
