// Challenge set-up, rivalry records and card comparison. Pure; the caller supplies the seed.
import { ATTRIBUTES, SIM_VERSION } from '../types';
import type {
  AttributeId, Attributes, BattleRecord, BattleSetup, CombatantSpec, DuelMode, PublicHeroCard,
} from '../types';
import { normaliseForBalanced } from '../combat/stats';

export type ChallengeMode = Exclude<DuelMode, 'boss'>;

export const DEFAULT_ARENA = 'wilds';

/**
 * Friendly: both sides fight with their real stats. Balanced: both sides are rescaled with normaliseForBalanced
 * (equal attribute total, fixed level, standard kit), so build shape matters and training volume does not.
 * The hero is always side 'a' (left).
 */
export function buildChallengeSetup(
  mode: ChallengeMode,
  hero: CombatantSpec,
  heroAttributes: Attributes,
  heroLevel: number,
  rival: PublicHeroCard,
  seed: number,
): BattleSetup {
  const a = mode === 'balanced' ? normaliseForBalanced(hero, heroAttributes, heroLevel) : hero;
  const b = mode === 'balanced' ? normaliseForBalanced(rival.combat, rival.attributes, rival.level) : rival.combat;
  return { simVersion: SIM_VERSION, seed: seed >>> 0, mode, a, b, arenaId: DEFAULT_ARENA };
}

export interface RivalryRecord {
  wins: number;
  losses: number;
  draws: number;
  /** ISO time of the most recent battle against this rival, or null. */
  lastAt: string | null;
}

/** Wins, losses and draws from the player's side against one rival (matched on the opponent's combatant id). */
export function rivalryRecord(battles: readonly BattleRecord[], rivalId: string): RivalryRecord {
  const out: RivalryRecord = { wins: 0, losses: 0, draws: 0, lastAt: null };
  for (const b of battles) {
    if (b.setup.b.id !== rivalId || b.setup.mode === 'boss') continue;
    if (b.winner === 'a') out.wins++;
    else if (b.winner === 'b') out.losses++;
    else out.draws++;
    if (out.lastAt === null || b.at > out.lastAt) out.lastAt = b.at;
  }
  return out;
}

export interface CardComparison {
  /** a minus b per attribute: positive means a leads. */
  deltas: Attributes;
  levelDelta: number;
  summary: string;
}

// What leading in an attribute says about training style. `you` phrases follow "you ..."; `them` follow "<Name> ...".
const STYLE: Record<AttributeId, { you: string; them: string }> = {
  power: { you: 'hit harder', them: 'hits harder' },
  fortitude: { you: 'take more punishment', them: 'takes more punishment' },
  agility: { you: 'move faster', them: 'moves faster' },
  endurance: { you: 'outlast them', them: 'out-endures you' },
  dexterity: { you: 'strike more precisely', them: 'strikes more precisely' },
  mastery: { you: 'have more finesse', them: 'has more finesse' },
};
const MARGIN = 5; // attribute points below which a gap is not worth mentioning

/** Compare `a` (normally the player) with `b` (a friend or rival). */
export function compareCards(a: PublicHeroCard, b: PublicHeroCard): CardComparison {
  const deltas = {} as Attributes;
  for (const k of ATTRIBUTES) deltas[k] = Math.round((a.attributes[k] - b.attributes[k]) * 100) / 100;
  const first = (sign: 1 | -1) => {
    let best: AttributeId | null = null;
    for (const k of ATTRIBUTES) {
      if (deltas[k] * sign < MARGIN) continue;
      if (best === null || deltas[k] * sign > deltas[best] * sign) best = k;
    }
    return best;
  };
  const theirs = first(-1);
  const yours = first(1);
  const given = b.name.split(' ')[0];
  let summary: string;
  if (theirs && yours) summary = `${given} ${STYLE[theirs].them}; you ${STYLE[yours].you}.`;
  else if (theirs) summary = `${given} ${STYLE[theirs].them}; you are otherwise evenly matched.`;
  else if (yours) summary = `You ${STYLE[yours].you}; otherwise you are evenly matched with ${given}.`;
  else summary = `You and ${given} train in very similar ways.`;
  return { deltas, levelDelta: a.level - b.level, summary };
}
