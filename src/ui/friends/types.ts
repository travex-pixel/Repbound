// Contract between the Friends tab and the social module (built in parallel). The orchestrator connects
// a hook or prop that supplies RivalSummary[] and a challenge callback; the UI only renders them.
import type { Attributes, HeroLook } from '../../core/types';
import type { BattleOutcome, GameStore } from '../../state/store';

export interface RivalSummary {
  id: string;
  name: string;
  /** True for local practice heroes. Every simulated rival shows a SIMULATED badge. */
  simulated: boolean;
  level: number;
  stageTitle: string;
  className: string;
  attributes: Attributes;
  look: HeroLook;
  record: { wins: number; losses: number; draws: number };
  latestDuel?: { id: string; simVersion: number };
}

export type ChallengeMode = 'friendly' | 'balanced';

export interface FriendsProps {
  rivals: RivalSummary[];
  onReplay(id: string): ReturnType<GameStore['replay']>;
  /** Called when the player taps Friendly or Balanced in the compare sheet. */
  /** Return the BattleOutcome (from store.fightOpponent) and the tab plays and shows it; return nothing to handle it elsewhere. */
  onChallenge(rival: RivalSummary, mode: ChallengeMode): BattleOutcome | void;
}
