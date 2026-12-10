'use client';
import { useState } from 'react';
import { useGame, useStore } from '../state/react';
import { IconArena, IconFriends, IconHearth, IconMenu, IconTrain } from './icons';
import { Ring, useUi } from './kit';
import { vitalityView } from './format';
import { demoInfo } from './settings/demo';

export type TabId = 'hearth' | 'train' | 'arena' | 'friends';
const TABS: { id: TabId; label: string; Icon: typeof IconHearth }[] = [
  { id: 'hearth', label: 'Hearth', Icon: IconHearth },
  { id: 'train', label: 'Train', Icon: IconTrain },
  { id: 'arena', label: 'Arena', Icon: IconArena },
  { id: 'friends', label: 'Friends', Icon: IconFriends },
];

export function BottomNav({ tab, onTab }: { tab: TabId; onTab(t: TabId): void }) {
  return (
    <nav className="nav" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => (
        <button key={id} className={tab === id ? 'on' : ''} data-testid={`tab-${id}`} aria-current={tab === id ? 'page' : undefined} onClick={() => onTab(id)}>
          <Icon /><span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function TopHud({ inspectHero = true }: { inspectHero?: boolean }) {
  const g = useGame();
  const ui = useUi();
  const [pop, setPop] = useState(false);
  const d = g.derived;
  const hero = g.save?.hero;
  if (!d || !hero) return null;
  const p = d.progress;
  const canInspect = inspectHero && g.rewards.length === 0;
  const vit = vitalityView(d.vitality.state, d.vitality.message, g.save?.workouts.length ?? 0);
  return (
    <>
      <header className="hud" data-testid="hud">
        <button className="hud-chip hud-hero" data-testid="hud-hero" disabled={!canInspect} onClick={ui.openCharacter}
          aria-label={`${hero.name}, level ${p.level}${canInspect ? '. Open character' : ''}`}>
          <Ring progress={p.levelProgress}><span data-testid="hud-level">{p.level}</span></Ring>
          <span className="grow">
            <div className="name">{hero.name}</div>
            <div className="stage" data-testid="hud-stage">{p.archetype.stageTitle}</div>
          </span>
        </button>
        <button className="hud-chip hud-vit" data-testid="hud-vitality" onClick={() => setPop((v) => !v)} aria-expanded={pop}>
          <span className="k">Vitality</span>
          <span className={`v v-${vit.cls}`}>{vit.word}</span>
        </button>
        <button className="hud-chip hud-menu" data-testid="btn-menu" aria-label="Menu" onClick={ui.openSettings}><IconMenu width={24} height={24} /></button>
      </header>
      {pop && <div className="pop" data-testid="vitality-message" role="status" onClick={() => setPop(false)}>{vit.message}</div>}
    </>
  );
}

export function DemoBanner() {
  const g = useGame();
  const store = useStore();
  if (!g.isDemo) return null;
  const id = g.slot.replace('demo:', '');
  return (
    <div className="demo-banner" data-testid="demo-banner">
      <span className="grow">DEMO HERO · {demoInfo(id, store.clock()).label}<br /><span className="sub">your own hero is safe</span></span>
      <button className="btn small" data-testid="btn-exit-demo" onClick={() => store.exitDemo()}>Exit</button>
    </div>
  );
}
