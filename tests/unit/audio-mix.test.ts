import { describe, expect, it } from 'vitest';
import { BATTLE_OUTCOME_SOUND, BUDGETS, MixGate, SFX_CATEGORY, REDUCED_BUDGETS } from '../../src/audio/mix';
import { SFX_NAMES } from '../../src/audio/synth';

const req = (key: string, category: keyof typeof BUDGETS, minInterval = 0) => ({ key, category, minInterval });

it('uses a neutral confirmation cue for a drawn fight', () => {
  expect(BATTLE_OUTCOME_SOUND).toEqual({ a: 'victory', b: 'defeat', draw: 'ui_confirm' });
});

describe('mix budgets', () => {
  it('lets a category start N voices in its window, blocks the next, then allows again', () => {
    const gate = new MixGate();
    const { max, windowMs } = BUDGETS.hit;
    for (let i = 0; i < max; i++) expect(gate.admit(req(`h${i}`, 'hit'), i * 10)).toBe(true);
    expect(gate.admit(req('hx', 'hit'), (max - 1) * 10 + 1)).toBe(false);
    expect(gate.admit(req('hy', 'hit'), windowMs - 1)).toBe(false);
    expect(gate.admit(req('hz', 'hit'), windowMs)).toBe(true);
  });

  it('spaces repeats of one sound by its minimum interval', () => {
    const gate = new MixGate();
    expect(gate.admit(req('ui_tap', 'ui', 40), 0)).toBe(true);
    expect(gate.admit(req('ui_tap', 'ui', 40), 39)).toBe(false);
    expect(gate.admit(req('ui_tap', 'ui', 40), 40)).toBe(true);
  });

  it('caps hits and crits together at the impact budget', () => {
    const gate = new MixGate();
    for (let i = 0; i < 4; i++) expect(gate.admit(req(`h${i}`, 'hit'), i * 10)).toBe(true);
    expect(gate.admit(req('c1', 'crit'), 40)).toBe(true);
    expect(gate.admit(req('c2', 'crit'), 50)).toBe(false);
  });

  it('uses the reduced table when reduced effects are on', () => {
    const gate = new MixGate();
    gate.setReduced(true);
    const { max } = REDUCED_BUDGETS.crit;
    for (let i = 0; i < max; i++) expect(gate.admit(req(`c${i}`, 'crit'), i)).toBe(true);
    expect(gate.admit(req('cx', 'crit'), max)).toBe(false);
  });

  it('maps every REPBOUND sound to a category', () => {
    for (const name of SFX_NAMES) expect(SFX_CATEGORY[name]).toBeDefined();
  });
});
