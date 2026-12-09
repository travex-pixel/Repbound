'use client';
import { useEffect } from 'react';
import { useDirector, useGame } from '../../state/react';
import { IconHero } from '../icons';
import { useUi } from '../kit';
import { useScene } from '../hooks';

export function HearthScreen() {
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
      <button className="btn primary" data-testid="btn-hero" onClick={ui.openCharacter}><IconHero width={20} height={20} />Hero</button>
      <span className="fine" style={{ textShadow: '0 1px 3px #000', textAlign: 'right' }}>{d.vitality.message}</span>
    </div>
  );
}
