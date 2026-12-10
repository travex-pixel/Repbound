'use client';
import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { useGame, useStore } from '../../state/react';
import type { BattleOutcome } from '../../state/store';
import { BOSS_TIERS } from '../../state/store';
import type { BattleRecord, BattleResult, BattleSetup } from '../../core/types';
import { allItems, getItem } from '../../core/items/inventory';
import { IconCheck, IconLock } from '../icons';
import { Dock, Item, Sheet } from '../kit';
import { useScene } from '../hooks';
import { LoadoutEditor } from '../hearth/Loadout';
import { BattleView } from './Battle';
import { formatXp, statText, trialMood, trialWords } from '../format';

const ROMAN = ['I', 'II', 'III'] as const;
type Tier = 1 | 2 | 3;

function navigateTiers(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled'));
  const index = tabs.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;
  let next: number;
  switch (event.key) {
    case 'ArrowRight': next = (index + 1) % tabs.length; break;
    case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
    case 'Home': next = 0; break;
    case 'End': next = tabs.length - 1; break;
    default: return;
  }
  event.preventDefault();
  if (index !== next) {
    tabs[next].focus();
    tabs[next].click();
  }
}

export type View =
  | { kind: 'idle' }
  | { kind: 'battle'; setup: BattleSetup; result: BattleResult; outcome: BattleOutcome | null; record: BattleRecord }
  | { kind: 'results'; setup: BattleSetup; result: BattleResult; outcome: BattleOutcome | null; record: BattleRecord };

export function ArenaScreen({ onboarding, onFinish }: { onboarding?: boolean; onFinish?: () => void }) {
  const g = useGame();
  const store = useStore();
  const d = g.derived!;
  const save = g.save!;
  const level = d.progress.level;
  const tierGroup = useId();
  const [tier, setTier] = useState<Tier>(1);
  const [prep, setPrep] = useState(false);
  const [view, setView] = useState<View>({ kind: 'idle' });

  const defeated = (t: Tier) => !!save.bossesDefeated[`anvilheart:${t}`];
  useScene(() => (view.kind === 'idle' ? { kind: 'arena', look: d.look, bossTier: tier, defeated: defeated(tier) } : null),
    [view.kind, tier, d.look, save.bossesDefeated]);

  const forecasts = useMemo(
    () => BOSS_TIERS.map((b) => (level >= b.minLevel ? store.bossForecast(b.tier) : null)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.combat, d.loadout, level],
  );

  const fight = () => {
    setPrep(false);
    const outcome = store.fightBoss(tier);
    setView({ kind: 'battle', setup: outcome.record.setup, result: outcome.result, outcome, record: outcome.record });
  };
  const replay = (id: string) => {
    const r = store.replay(id);
    if (r) setView({ kind: 'battle', setup: r.record.setup, result: r.result, outcome: null, record: r.record });
  };

  if (view.kind === 'battle') {
    return <BattleView setup={view.setup} result={view.result}
      onDone={() => setView({ ...view, kind: 'results' })} />;
  }
  if (view.kind === 'results') {
    return <Results view={view} onboarding={!!onboarding}
      onClose={() => { setView({ kind: 'idle' }); if (onboarding) onFinish?.(); }}
      onAgain={() => { setView({ kind: 'idle' }); fight(); }} />;
  }

  const f = forecasts[tier - 1];
  const info = BOSS_TIERS[tier - 1];
  const locked = level < info.minLevel;
  const dropId = `anvilheart:${tier}`;
  const drop = allItems().find((i) => i.unlock.kind === 'boss' && i.unlock.bossId === dropId);
  const battles = [...save.battles].reverse().slice(0, 10);

  return (
    <>
      <Dock title="Arena" testid="arena-dock" startTall={onboarding}>
        <div className="stack">
          <div className="card stack tight" data-testid="boss-card">
            <h3 className="title" style={{ fontSize: 17 }}>Anvilheart, the Hollow Guardian</h3>
            <div className="seg three" role="tablist" aria-label="Anvilheart tiers" onKeyDown={navigateTiers}>
              {BOSS_TIERS.map((b) => {
                const lk = level < b.minLevel;
                return (
                  <button key={b.tier} role="tab" id={`${tierGroup}-${b.tier}`} tabIndex={tier === b.tier ? 0 : -1}
                    aria-controls={`${tierGroup}-panel`} aria-selected={tier === b.tier} className={`chip ${tier === b.tier ? 'on' : ''}`} data-testid={`tier-${b.tier}`}
                    disabled={onboarding && b.tier !== 1} onClick={() => setTier(b.tier)}>
                    {lk && <IconLock width={14} height={14} />}{ROMAN[b.tier - 1]} {b.name}
                  </button>
                );
              })}
            </div>
            <div role="tabpanel" id={`${tierGroup}-panel`} aria-labelledby={`${tierGroup}-${tier}`} className="stack tight" tabIndex={0}>
              {locked ? (
                <p className="muted" data-testid="tier-locked">Locked until level {info.minLevel}. Keep training.</p>
              ) : (
                <>
                  {f && <p data-testid="forecast"><b>{trialWords(f.winRate)}</b> <span className="muted">· {trialMood(f.winRate)}</span></p>}
                  {defeated(tier) && <p className="jade row" data-testid="defeated-badge"><IconCheck width={18} height={18} />Defeated</p>}
                </>
              )}
              {drop && (
                <p className="fine">First victory: <b>{drop.name}</b> <Item rarity={drop.rarity} />
                  <span className="num muted"> {Object.entries(drop.stats).map(([k, v]) => statText(k, v as number)).join(' ')}</span></p>
              )}
              {onboarding ? (
                <button className="btn primary block" data-sfx="confirm" data-testid="btn-fight" disabled={locked} onClick={fight}>Fight</button>
              ) : (
                <button className="btn primary block" data-testid="btn-prepare" disabled={locked} onClick={() => setPrep(true)}>Prepare</button>
              )}
            </div>
          </div>
          {!onboarding && (
            <>
              <h3 className="label">Battle history</h3>
              {battles.length === 0 && <p className="muted">No battles yet.</p>}
              <div className="list" data-testid="battle-history">
                {battles.map((b) => (
                  <div className="li" key={b.id}>
                    <span className="main"><b>{b.opponentName}</b>
                      <small className={b.winner === 'a' ? 'jade' : 'muted'}>{b.winner === 'a' ? 'Victory' : b.winner === 'b' ? 'Defeat' : 'Draw'} · {b.at.slice(0, 10)}</small></span>
                    <button className="btn small" data-testid={`btn-replay-${b.id}`} onClick={() => replay(b.id)}>Replay</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </Dock>

      <Sheet open={prep} onClose={() => setPrep(false)} title="Prepare" initial="peek" testid="loadout-sheet"
        footer={<button className="btn primary block" data-sfx="confirm" data-testid="btn-fight" onClick={fight}>Fight</button>}>
        <div className="stack">
          <LoadoutEditor />
          <div className="stat-grid six" data-testid="key-stats">
            {([['HP', d.combat.hp], ['Attack', d.combat.atk], ['Defence', d.combat.def]] as const).map(([k, v]) => (
              <div className="stat-box" key={k}><b>{Math.round(v)}</b><small>{k}</small></div>
            ))}
            {([['Speed', `${d.combat.spd.toFixed(2)}×`], ['Crit', `${Math.round(d.combat.crit * 100)}%`], ['Dodge', `${Math.round(d.combat.dodge * 100)}%`]] as const).map(([k, v]) => (
              <div className="stat-box" key={k}><b>{v}</b><small>{k}</small></div>
            ))}
          </div>
        </div>
      </Sheet>
    </>
  );
}

export function Results(props: { view: Extract<View, { kind: 'results' }>; onboarding: boolean; onClose(): void; onAgain?(): void }) {
  const { view, onboarding, onClose, onAgain } = props;
  const store = useStore();
  const g = useGame();
  const s = view.result.summary;
  const win = view.result.winner === 'a';
  const draw = view.result.winner === 'draw';
  const reward = view.outcome?.rewardItemId ? getItem(view.outcome.rewardItemId) : undefined;
  const uid = reward ? g.save?.inventory.find((o) => o.itemId === reward.id)?.uid : undefined;
  const worn = !!reward && !!uid && g.save?.equipped[reward.slot] === uid;
  return (
    <div className="overlay pass results" data-testid="battle-results">
      <div className="forge-card results-card">
        <div className="row between">
          <div className="forge-title" data-testid="result-title" style={{ color: win ? 'var(--gold)' : 'var(--muted)', fontSize: 22 }}>{win ? 'Victory' : draw ? 'Draw' : 'Defeat'}</div>
          <div className="fine muted">{view.record.setup.a.name} vs {view.record.opponentName}</div>
        </div>
        <div className="stat-grid compact">
          <div className="stat-box"><b>{formatXp(s.damageA)}</b><small>Damage</small></div>
          <div className="stat-box"><b>{s.critsA}</b><small>Crits</small></div>
          <div className="stat-box"><b>{s.dodgesA}</b><small>Dodges</small></div>
          <div className="stat-box"><b>{s.countersA}</b><small>Counters</small></div>
          <div className="stat-box"><b>{s.signaturesA}</b><small>Signatures</small></div>
          <div className="stat-box"><b>{Math.round(view.result.ticks / 20)}s</b><small>Length</small></div>
        </div>
        {reward && (
          <div className={`item-reveal ${reward.rarity}`} data-testid="reward-reveal">
            <div className="grow"><div className="label">First victory</div><b>{reward.name}</b> <Item rarity={reward.rarity} /><div className="fine">{reward.description}</div></div>
            {worn ? <span className="jade">Equipped</span> : (
              <button className="btn primary small" data-sfx="equip" data-testid={`btn-equip-${reward.id}`} disabled={!uid} onClick={() => uid && store.equip(uid)}>Equip</button>
            )}
          </div>
        )}
        {!win && <p data-testid="defeat-line">{lossLine(view.record.setup.mode, view.record.opponentName, draw)}</p>}
        <div className="row">
          {!win && !draw && !!view.outcome && onAgain && <button className="btn grow" data-testid="btn-fight-again" onClick={onAgain}>Fight again</button>}
          <button className="btn primary grow" data-testid="btn-results-done" onClick={onClose}>{onboarding ? 'To your Hearth' : 'Done'}</button>
        </div>
      </div>
    </div>
  );
}

/** What the loss or draw line says, for whoever the opponent was. Bosses test you; rivals just won. */
export function lossLine(mode: BattleSetup['mode'], opponent: string, draw: boolean): string {
  if (draw) return `An even match against ${opponent}. Neither of you gave an inch.`;
  if (mode === 'boss') return `${opponent.split(',')[0]} is testing you. Train, and return.`;
  if (mode === 'balanced') return `${opponent} won on equal footing, so it was skill, not gear. Train, and return.`;
  return `${opponent} took this one. Train, then challenge again, or try Balanced for equal footing.`;
}
