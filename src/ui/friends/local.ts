'use client';
// Local practice rivals from the social core. Every rival is simulated and says so.
import { useMemo } from 'react';
import { useGame, useStore } from '../../state/react';
import { buildChallengeSetup, rivalryRecord, simulatedRivals } from '../../core/social';
import type { FriendsProps, RivalSummary } from './types';

export function useLocalFriends(): FriendsProps {
  const g = useGame();
  const store = useStore();
  const profiles = useMemo(() => simulatedRivals(store.clock()), [store]);
  const battles = g.save?.battles;
  return useMemo<FriendsProps>(() => {
    const duels = (battles ?? []).filter((b) => b.opponentSimulated && b.setup.mode !== 'boss');
    const rivals: RivalSummary[] = profiles.map(({ card }) => {
      const rec = rivalryRecord(duels, card.combat.id);
      const latest = duels.findLast((b) => b.setup.b.id === card.combat.id);
      return {
        id: card.playerId, name: card.name, simulated: true, level: card.level, stageTitle: card.archetype.stageTitle,
        className: card.archetype.className, attributes: card.attributes, look: card.look, record: rec,
        latestDuel: latest && { id: latest.id, simVersion: latest.setup.simVersion },
      };
    });
    return {
      rivals,
      onReplay: (id) => store.replay(id),
      onChallenge(rival, mode) {
        const p = profiles.find((x) => x.card.playerId === rival.id);
        const d = store.getState().derived;
        if (!p || !d) return;
        const setup = buildChallengeSetup(mode, store.heroSpec('friendly'), d.progress.attributes, d.progress.level, p.card, store.nextSeed(`duel:${rival.id}:${mode}`));
        return store.fightOpponent(setup, rival.name, true);
      },
    };
  }, [profiles, battles, store]);
}
