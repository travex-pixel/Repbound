import { describe, expect, it, vi } from 'vitest';
import { SfxPlayer } from '../../src/audio/sfx';

describe('SfxPlayer without AudioContext', () => {
  it('every call is a no-op and never throws', () => {
    const player = new SfxPlayer();
    expect(() => {
      player.unlock();
      player.play('ui_tap');
      player.play('crit', { volume: 0.5, pitch: 1.2 });
      player.startLoop();
      player.stopLoop();
      player.suspend();
      player.resume();
      player.setEnabled(false);
      player.setMasterVolume(0.3);
    }).not.toThrow();
    expect(player.available).toBe(false);
  });
});

it('retries suspended audio on gestures and resumes interruptions after foregrounding', async () => {
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  let gesture = false;
  class Context {
    static current: Context;
    state = 'suspended';
    constructor() { Context.current = this; }
    createGain() { return { gain: {}, connect() {} }; }
    async resume() {
      if (!gesture) throw new Error('Gesture required');
      this.state = 'running';
    }
  }
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('AudioContext', Context);
  try {
    const { installTapSounds } = await import('../../src/ui/hooks');
    const cleanup = installTapSounds();
    try {
      win.dispatchEvent(new Event('pointerup'));
      expect(Context.current.state).toBe('suspended');
      gesture = true;
      win.dispatchEvent(new Event('touchend'));
      expect(Context.current.state).toBe('running');
      Context.current.state = 'interrupted';
      doc.dispatchEvent(new Event('visibilitychange'));
      expect(Context.current.state).toBe('running');
      Context.current.state = 'suspended';
      win.dispatchEvent(new Event('pageshow'));
      expect(Context.current.state).toBe('running');
    } finally { cleanup(); }
    Context.current.state = 'suspended';
    win.dispatchEvent(new Event('keydown'));
    expect(Context.current.state).toBe('suspended');
  } finally { vi.unstubAllGlobals(); }
});
