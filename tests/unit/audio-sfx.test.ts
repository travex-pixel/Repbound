import { describe, expect, it } from 'vitest';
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
