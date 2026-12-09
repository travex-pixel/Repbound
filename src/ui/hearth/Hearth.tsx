'use client';
import { useEffect } from 'react';
import { useDirector, useGame } from '../../state/react';
import { IconHero } from '../icons';
import { useUi } from '../kit';
import { useScene } from '../hooks';
import { vitalityView } from '../format';

export function HearthScreen({ onLog }: { onLog(): void }) {
  const g = useGame();
  const ui = useUi();
  const director = useDirector();
  const d = g.derived!;
  useScene(() => ({
    kind: 'hearth', look: d.look, tier: d.progress.sanctuaryTier,
    trophies: Object.keys(g.save!.bossesDefeated), vitality: d.vitality.state,
  }), [d.look, d.vitality.state, d.progress.sanctuaryTier, g.save!.bossesDefeated]);
  useEffect(() => {
    director.onHeroTap(() => ui.openCharacter());
    return () => director.onHeroTap(null);
  }, [director, ui]);
  return (
    <div className="screen-float">
      <span className="fine" style={{ textShadow: '0 1px 3px #000' }}>{vitalityView(d.vitality.state, d.vitality.message, g.save!.workouts.length).message}</span>
      <div className="row">
        {!g.readOnly && (
          <button className="btn primary" data-testid="hearth-log" onClick={onLog}>
            {g.save!.workouts.length ? 'Repeat last workout' : 'Log a workout'}
          </button>
        )}
        <button className="btn" data-testid="btn-hero" onClick={ui.openCharacter}><IconHero width={20} height={20} />Hero</button>
      </div>
    </div>
  );
}
