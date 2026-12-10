import { describe, expect, it } from 'vitest';
import { balancedAdvice, gapWords, levelGap, orderByCloseness } from '../../src/ui/friends/order';

const r = (name: string, level: number) => ({ name, level });

describe('rival ordering', () => {
  it('puts the closest level first, whichever side it is on', () => {
    const out = orderByCloseness([r('Far', 43), r('Mid', 25), r('Near', 6), r('Below', 2)], 3);
    expect(out.map((x) => x.name)).toEqual(['Below', 'Near', 'Mid', 'Far']);
  });
  it('breaks ties toward the stronger rival, then by name, and does not mutate', () => {
    const input = [r('B', 4), r('A', 2), r('C', 4)];
    expect(orderByCloseness(input, 3).map((x) => x.name)).toEqual(['B', 'C', 'A']);
    expect(input.map((x) => x.name)).toEqual(['B', 'A', 'C']);
  });
});

describe('level gap words and advice', () => {
  it('describes the gap', () => {
    expect(gapWords(levelGap(3, 3))).toBe('Same level');
    expect(gapWords(levelGap(3, 4))).toBe('1 level ahead');
    expect(gapWords(levelGap(3, 2))).toBe('1 level behind');
    expect(gapWords(levelGap(3, 5))).toBe('2 levels ahead');
    expect(gapWords(levelGap(3, 1))).toBe('2 levels behind');
    expect(gapWords(levelGap(3, 25))).toBe('22 levels ahead');
    expect(gapWords(levelGap(20, 12))).toBe('8 levels behind');
  });
  it('suggests Balanced, and says why, only when the gap is large', () => {
    expect(balancedAdvice(2, 'Ash')).toBeNull();
    expect(balancedAdvice(4, 'Ash')).toBeNull();
    expect(balancedAdvice(22, 'Ash')).toMatch(/Ash is 22 levels ahead.*equal footing/);
    expect(balancedAdvice(-9, 'Ash')).toMatch(/9 levels behind.*equal footing/);
  });
});
