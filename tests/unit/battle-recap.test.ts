import { expect, it } from 'vitest';
import { runBattle } from '../../src/core/combat/sim';
import { bossCombatant } from '../../src/core/combat/stats';
import { battleRecap, trainingTip } from '../../src/ui/arena/recap';
import { attrs, hero, setupOf } from './combat-helpers';

const player = hero('Rowan', attrs(8, 6, 4, 4, 4, 4), 2, { abilities: [], tactic: 'measured' });
const setup = setupOf(player, bossCombatant('anvilheart', 1), 17, 'boss');
const result = runBattle(setup);

it('uses final HP from the actual fight for the knockout recap', () => {
  const last = result.events[result.events.length - 1]!;
  expect(result.winner).not.toBe('draw');
  const winnerHp = result.winner === 'a' ? last.hpA : last.hpB;
  expect(battleRecap(result, setup)).toContain(`${winnerHp!.toLocaleString('en-AU')} HP left`);
});

it('distinguishes a timeout or a draw from a knockout', () => {
  const timeout = { ...result, events: [{ ...result.events[0]!, type: 'end' as const, text: 'timeout' }] };
  expect(battleRecap(timeout, setup)).toContain('time ran out');
  expect(battleRecap({ ...timeout, winner: 'draw' }, setup)).toContain('same share');
});

it('recommends endurance for observed player fatigue and tactics for balanced bouts', () => {
  const winded = { ...result, events: [{ ...result.events[0]!, type: 'stamina-low' as const, actor: 'a' as const }] };
  expect(trainingTip(winded, setup)).toContain('Endurance');
  expect(trainingTip(winded, { ...setup, mode: 'balanced' })).toContain('tactic');
  expect(trainingTip({ ...result, winner: 'b', events: [] }, setup)).toContain('Fortitude');
});

it.each([
  ['boss.forgequake', 'Forgequake'],
  ['signature.tempest-rush', 'Tempest Rush'],
  ['ability.ember-cleave', 'Ember Cleave'],
  ['counter', 'a counterattack'],
  ['heavy', 'a heavy attack'],
])('names the finishing %s in the recap', (move, name) => {
  const end = result.events.at(-1)!;
  const events = [{ ...end, type: 'strike' as const, actor: 'b' as const, move }, end];
  expect(battleRecap({ ...result, winner: 'b', events }, setup)).toContain(`won with ${name} and`);
});
