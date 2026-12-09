// Server-authoritative challenge resolution as a pure function. The Supabase edge function is a thin wrapper
// around this: it loads both ledgers with the service role and calls resolveChallenge(). Also unit-tested here.
import type { BattleRecord, BattleResult, Hero, Loadout, PublicHeroCard, Workout } from '../types';
import { RULES_VERSION } from '../progression';
import { runBattle } from '../combat/sim';
import { cardFromLedger } from './card';
import { buildChallengeSetup, type ChallengeMode } from './challenge';

export interface LedgerSide {
  playerId: string;
  hero: Hero; // display name + cosmetic appearance only
  loadout: Loadout; // a request, clamped against the ledger
  workouts: readonly Workout[];
}

export interface ResolvedChallenge {
  challengerCard: PublicHeroCard;
  opponentCard: PublicHeroCard;
  record: BattleRecord; // setup + winner, event log omitted (replay it with runBattle(record.setup))
  summary: { winner: BattleResult['winner']; ticks: number; stats: BattleResult['summary'] };
  rulesVersion: number;
  simVersion: number;
}

/** `seed` and `nowIso` are chosen by the server, never by a client. Attributes, items and levels come from the ledgers. */
export function resolveChallenge(args: {
  mode: ChallengeMode; challenger: LedgerSide; opponent: LedgerSide; seed: number; nowIso: string; battleId: string;
}): ResolvedChallenge {
  const side = (s: LedgerSide) => cardFromLedger({ playerId: s.playerId, hero: s.hero, workouts: s.workouts, loadout: s.loadout, simulated: false, nowIso: args.nowIso });
  const challengerCard = side(args.challenger);
  const opponentCard = side(args.opponent);
  const setup = buildChallengeSetup(args.mode, challengerCard.combat, challengerCard.attributes, challengerCard.level, opponentCard, args.seed);
  const result = runBattle(setup);
  const record: BattleRecord = {
    id: args.battleId, at: args.nowIso, setup, winner: result.winner, ticks: result.ticks,
    opponentName: opponentCard.name, opponentSimulated: false,
  };
  return {
    challengerCard, opponentCard, record,
    summary: { winner: result.winner, ticks: result.ticks, stats: result.summary },
    rulesVersion: RULES_VERSION, simVersion: setup.simVersion,
  };
}
