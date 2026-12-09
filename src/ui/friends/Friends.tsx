'use client';
import { useEffect, useState } from 'react';
import { useDirector, useGame } from '../../state/react';
import { ATTRIBUTES } from '../../core/types';
import { Bar, Dock, Sheet } from '../kit';
import { useScene } from '../hooks';
import { ATTRIBUTE_INFO } from '../format';
import type { FriendsProps, RivalSummary } from './types';

export const MULTIPLAYER_NOTE = "Live multiplayer isn't switched on in this build. Rivals marked SIMULATED are local practice heroes.";

export function FriendsScreen({ rivals, onChallenge }: FriendsProps) {
  const g = useGame();
  const director = useDirector();
  const [sel, setSel] = useState<string | null>(null);
  const picked = rivals.find((r) => r.id === sel) ?? null;

  useScene(() => ({ kind: 'rivals', looks: rivals.map((r) => ({ id: r.id, look: r.look, name: r.name })), selected: sel ?? undefined }),
    [rivals, sel]);
  useEffect(() => {
    director.onRivalTap((id) => setSel(id));
    return () => director.onRivalTap(null);
  }, [director]);

  return (
    <>
      <Dock title="Friends" testid="friends-dock">
        <div className="stack">
          <p className="fine gold" data-testid="friends-note">{MULTIPLAYER_NOTE}</p>
          {rivals.length === 0 ? (
            <div className="card" data-testid="friends-empty">
              <p><b>No rivals yet.</b></p>
              <p className="muted">When practice heroes or friends are available they will gather here.</p>
            </div>
          ) : (
            <div className="list" data-testid="rival-list">
              {rivals.map((r) => (
                <button key={r.id} className="li" data-testid={`rival-${r.id}`} onClick={() => setSel(r.id)}>
                  <span className="main">
                    <b>{r.name} {r.simulated && <span className="tag sim" data-testid="badge-simulated">Simulated</span>}</b>
                    <small>{r.className} · {r.stageTitle}</small>
                  </span>
                  <span className="num gold">Lv {r.level}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Dock>
      <Sheet open={!!picked} onClose={() => setSel(null)} title={picked?.name ?? ''} initial="full" testid="compare-sheet">
        {picked && g.derived && (
          <Compare rival={picked} onChallenge={onChallenge} />
        )}
      </Sheet>
    </>
  );
}

function Compare({ rival, onChallenge }: { rival: RivalSummary } & Pick<FriendsProps, 'onChallenge'>) {
  const g = useGame();
  const me = g.derived!.progress;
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
      <p className="fine muted">Record: {rival.record.wins} wins, {rival.record.losses} losses</p>
      <div className="row">
        <button className="btn primary grow" data-testid="btn-challenge-friendly" onClick={() => onChallenge(rival, 'friendly')}>Friendly</button>
        <button className="btn grow" data-testid="btn-challenge-balanced" onClick={() => onChallenge(rival, 'balanced')}>Balanced</button>
      </div>
      <p className="fine muted">Friendly: as you are, gear and all. Balanced: equal footing, skill decides.</p>
    </div>
  );
}
