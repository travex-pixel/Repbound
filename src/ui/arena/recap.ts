import type { BattleResult, BattleSetup } from '../../core/types';

export function battleRecap(result: BattleResult, setup: BattleSetup) {
  const end = result.events[result.events.length - 1];
  if (result.winner === 'draw') return 'Time ran out with the same share of health on both sides.';
  const won = result.winner === 'a';
  const fighter = won ? 'You' : setup.b.name;
  if (end?.text === 'timeout') {
    return `${fighter} won on remaining health when time ran out.`;
  }
  const strike = result.events.findLast(event =>
    event.type === 'strike' && event.actor === result.winner && event.t === end?.t);
  const move = strike?.move?.replace(/^(boss|ability|signature)\./, '').replace(/-/g, ' ');
  const finisher = move === 'light' || move === 'heavy' ? `a ${move} attack` : move;
  const hp = won ? end?.hpA : end?.hpB;
  if (hp === undefined) return `${fighter} landed the knockout.`;
  const left = Math.max(0, Math.round(hp)).toLocaleString('en-AU');
  return finisher
    ? `${fighter} won with ${finisher} and had ${left} HP left.`
    : `${fighter} landed the knockout with ${left} HP left.`;
}

export function trainingTip(result: BattleResult, setup: BattleSetup) {
  if (setup.mode === 'balanced') return 'Balanced rivals share a stat budget. Try a different tactic in Prepare.';
  if (result.events.some(event => event.type === 'stamina-low' && event.actor === 'a')) {
    return 'Your hero ran low on stamina. A run or ride builds Endurance for longer fights.';
  }
  if (result.winner === 'b') return 'For your next planned session, strength work builds Fortitude for defence.';
  return 'For your next planned session, strength work builds Power for stronger hits.';
}
