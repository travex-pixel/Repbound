'use client';
import { useEffect, useMemo, useState } from 'react';
import { useDirector, useGame } from '../../state/react';
import { ATTRIBUTES, SIM_VERSION } from '../../core/types';
import { Bar, Dock, Sheet } from '../kit';
import { useScene } from '../hooks';
import { ATTRIBUTE_INFO } from '../format';
import type { FriendsProps, RivalSummary } from './types';
import { BattleView } from '../arena/Battle';
import { Results, type View } from '../arena/Arena';
import { OnlinePanel } from './Online';
import { balancedAdvice, gapWords, levelGap, orderByCloseness } from './order';

export const MULTIPLAYER_NOTE = "Live multiplayer isn't switched on in this build. Rivals marked SIMULATED are local practice heroes.";

export function FriendsScreen({ rivals, onChallenge, onReplay }: FriendsProps) {
  const g = useGame();
  const director = useDirector();
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<View>({ kind: 'idle' });
  const picked = rivals.find((r) => r.id === sel) ?? null;
  const heroLevel = g.derived?.progress.level ?? 1;
  const ordered = useMemo(() => orderByCloseness(rivals, heroLevel), [rivals, heroLevel]);

  useScene(() => (view.kind !== 'idle' ? null : { kind: 'rivals', looks: rivals.map((r) => ({ id: r.id, look: r.look, name: r.name })), selected: sel ?? undefined }),
    [rivals, sel, view.kind]);
  useEffect(() => {
    director.onRivalTap((id) => setSel(id));
    return () => director.onRivalTap(null);
  }, [director]);

  const challenge = (r: RivalSummary, mode: 'friendly' | 'balanced') => {
    const out = onChallenge(r, mode);
    if (out) { setSel(null); setView({ kind: 'battle', setup: out.record.setup, result: out.result, outcome: out, record: out.record }); }
  };
  const replay = (id: string) => {
    const saved = onReplay(id);
    if (saved) setView({ kind: 'battle', setup: saved.record.setup, result: saved.result, outcome: null, record: saved.record });
  };
  if (view.kind === 'battle') {
    return <BattleView setup={view.setup} result={view.result}
      onDone={() => setView({ ...view, kind: 'results' })} />;
  }
  if (view.kind === 'results') return <Results view={view} onboarding={false} onClose={() => setView({ kind: 'idle' })} />;

  return (
    <>
      <Dock title="Friends" testid="friends-dock">
        <div className="stack">
          <OnlinePanel />
          {rivals.length === 0 ? (
            <div className="card" data-testid="friends-empty">
              <p><b>No rivals yet.</b></p>
              <p className="muted">When practice heroes or friends are available they will gather here.</p>
            </div>
          ) : (
            <div className="list" data-testid="rival-list">
              {ordered.map((r) => (
                <button key={r.id} className="li" data-testid={`rival-${r.id}`} onClick={() => setSel(r.id)}>
                  <span className="main">
                    <b>{r.name} {r.simulated && <span className="tag sim" data-testid="badge-simulated">Simulated</span>}</b>
                    <small>{r.className} · {r.stageTitle}</small>
                  </span>
                  <span className="rival-lv"><span className="num gold">Lv {r.level}</span><small>{gapWords(levelGap(heroLevel, r.level))}</small></span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Dock>
      <Sheet open={!!picked} onClose={() => setSel(null)} title={picked?.name ?? ''} initial="full" testid="compare-sheet">
        {picked && g.derived && (
          <Compare rival={picked} onChallenge={challenge} onReplay={replay} />
        )}
      </Sheet>
    </>
  );
}

function Compare({ rival, onChallenge, onReplay }: { rival: RivalSummary; onChallenge(r: RivalSummary, m: 'friendly' | 'balanced'): void; onReplay(id: string): void }) {
  const g = useGame();
  const me = g.derived!.progress;
  const latest = rival.latestDuel;
  const advice = balancedAdvice(levelGap(me.level, rival.level), rival.name);
  return (
    <div className="stack">
      <div className="row between">
        <span><b>{rival.className}</b> <span className="muted">{rival.stageTitle}</span></span>
        {rival.simulated && <span className="tag sim">Simulated</span>}
      </div>
      <div className="row between fine muted"><span>You · Lv {me.level}</span><span>{rival.name} · Lv {rival.level}</span></div>
      <div className="stack tight" data-testid="compare-attrs">
        {ATTRIBUTES.map((a) => (
          <div key={a}>
            <div className="row between"><span className="num jade">{Math.round(me.attributes[a])}</span><span className="fine muted">{ATTRIBUTE_INFO[a].label}</span><span className="num crimson">{Math.round(rival.attributes[a])}</span></div>
            <div className="row" style={{ gap: 6 }}>
              <div className="grow" style={{ transform: 'scaleX(-1)' }}><Bar className="hp" value={me.attributes[a]} label={`You ${ATTRIBUTE_INFO[a].label}`} /></div>
              <div className="grow"><Bar className="hp foe" value={rival.attributes[a]} label={`${rival.name} ${ATTRIBUTE_INFO[a].label}`} /></div>
            </div>
          </div>
        ))}
      </div>
      <div className="row between">
        <p className="fine muted" data-testid="rival-record">Recent duels<br />Wins {rival.record.wins} · Losses {rival.record.losses} · Draws {rival.record.draws}</p>
        {latest?.simVersion === SIM_VERSION && <button className="btn small" data-testid="btn-replay-rival" onClick={() => onReplay(latest.id)}>Replay last duel</button>}
      </div>
      {latest && latest.simVersion !== SIM_VERSION && <p className="fine muted">Last duel used a different rules version.</p>}
      {advice && <p className="card fine" data-testid="balanced-advice">{advice}</p>}
      <div className="row">
        <button className={`btn grow ${advice ? '' : 'primary'}`} data-testid="btn-challenge-friendly" onClick={() => onChallenge(rival, 'friendly')}>Friendly</button>
        <button className={`btn grow ${advice ? 'primary' : ''}`} data-testid="btn-challenge-balanced" onClick={() => onChallenge(rival, 'balanced')}>Balanced{advice ? ' (suggested)' : ''}</button>
      </div>
      <p className="fine muted">Friendly: as you are, gear and all. Balanced: equal footing, skill decides.</p>
    </div>
  );
}
