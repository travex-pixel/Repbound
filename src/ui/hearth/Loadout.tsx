'use client';
import { useState } from 'react';
import { useGame, useStore } from '../../state/react';
import type { Tactic } from '../../core/types';
import { ABILITIES } from '../../core/items/catalog';
import { IconLock } from '../icons';
import { RULES } from '../../core/progression';
import { FAMILY_BLURB, FAMILY_LABEL } from '../format';

export const TACTICS: { id: Tactic; label: string; hint: string }[] = [
  { id: 'aggressive', label: 'Aggressive', hint: 'Strike first, hit harder' },
  { id: 'measured', label: 'Measured', hint: 'Balanced pace' },
  { id: 'defensive', label: 'Defensive', hint: 'Guard, dodge, counter' },
];

/** Two ability slots, one signature, one tactic. Locked abilities show what unlocks them. */
export function LoadoutEditor() {
  const g = useGame();
  const store = useStore();
  const d = g.derived!;
  const lo = d.loadout;
  const [showLocked, setShowLocked] = useState(false);
  const avail = new Set(d.abilities.map((a) => a.id));
  const toggle = (id: string) => {
    const has = lo.abilities.includes(id);
    const abilities = has ? lo.abilities.filter((x) => x !== id) : [...lo.abilities, id].slice(-2);
    store.setLoadout({ ...lo, abilities });
  };
  const actives = ABILITIES.filter((a) => a.kind !== 'signature');
  const sigs = ABILITIES.filter((a) => a.kind === 'signature');
  const locked = [...actives, ...sigs].filter((a) => !avail.has(a.id));
  return (
    <div className="stack" data-testid="loadout">
      <div className="stack tight">
        <span className="label">Tactic</span>
        <div className="seg">
          {TACTICS.map((t) => (
            <button key={t.id} className={`chip ${lo.tactic === t.id ? 'on' : ''}`} data-testid={`tactic-${t.id}`} aria-pressed={lo.tactic === t.id} onClick={() => store.setLoadout({ ...lo, tactic: t.id })}>{t.label}</button>
          ))}
        </div>
        <p className="fine muted">{TACTICS.find((t) => t.id === lo.tactic)?.hint}</p>
      </div>
      <div className="stack tight">
        <span className="label">Abilities <span className="muted">({lo.abilities.length}/2)</span></span>
        {actives.filter((a) => avail.has(a.id)).map((a) => {
          const on = lo.abilities.includes(a.id);
          return (
            <button key={a.id} className="li" data-testid={`ability-${a.id}`} aria-pressed={on} onClick={() => toggle(a.id)}>
              <span className="main"><b>{a.name} <span className="tag">{a.kind}</span></b><small>{a.description}</small></span>
              <span className={`chip ${on ? 'on' : ''}`} style={{ minHeight: 44 }}>{on ? 'Equipped' : 'Equip'}</span>
            </button>
          );
        })}
      </div>
      <div className="stack tight">
        <span className="label">Signature</span>
        {sigs.filter((a) => avail.has(a.id)).map((a) => {
          const on = lo.signature === a.id;
          return (
            <button key={a.id} className="li" data-testid={`signature-${a.id}`} aria-pressed={on} onClick={() => store.setLoadout({ ...lo, signature: a.id })}>
              <span className="main"><b>{a.name}</b><small>{a.description}</small></span>
              <span className={`chip ${on ? 'on' : ''}`}>{on ? 'Active' : 'Use'}</span>
            </button>
          );
        })}
      </div>
      {locked.length > 0 && (
        <div className="stack tight">
          <button className="btn ghost block" data-testid="btn-locked-abilities" aria-expanded={showLocked} onClick={() => setShowLocked((v) => !v)}>
            <IconLock width={16} height={16} />{showLocked ? 'Hide' : 'Show'} {locked.length} locked abilities
          </button>
          {showLocked && locked.map((a) => {
            if (a.family === 'core') return null;
            const family = FAMILY_LABEL[a.family];
            const pointsLeft = Math.max(1, Math.ceil(RULES.familyTiers[a.tier - 1] - d.progress.familyPoints[a.family]));
            return (
              <div key={a.id} className="li" data-testid={`${a.kind === 'signature' ? 'signature' : 'ability'}-${a.id}`} aria-disabled="true">
                <IconLock width={16} height={16} />
                <span className="main">
                  <b>{a.name} <span className="tag">{a.kind}</span></b>
                  <small>{a.description}</small>
                  <small>{family} tier {a.tier} · {pointsLeft} more {family} {pointsLeft === 1 ? 'point' : 'points'}</small>
                  <small>{FAMILY_BLURB[a.family]}</small>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
