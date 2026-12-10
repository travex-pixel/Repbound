'use client';
import { useEffect, useRef, useState } from 'react';
import { useDirector, useStore } from '../../state/react';
import type { BattleResult, BattleSetup } from '../../core/types';
import type { BattleHud } from '../../render/director';
import { Bar } from '../kit';
import { play, useReducedMotion, useSettings } from '../hooks';
import { RESULTS_DELAY_MS } from './timing';
import { hudName, pct } from '../format';

/** Full-screen battle: the canvas plays it, this HUD mirrors it. Calls onDone once, RESULTS_DELAY_MS after the fight ends (finish or Skip), so the KO reads first. */
export function BattleView(props: { setup: BattleSetup; result: BattleResult; replay: boolean; onDone(): void }) {
  const { setup, result, onDone } = props;
  const director = useDirector();
  const store = useStore();
  const reduced = useReducedMotion();
  const settings = useSettings();
  const [speed, setSpeed] = useState<1 | 2 | 4>(settings.battleSpeed);
  const [hud, setHud] = useState<BattleHud | null>(null);
  const done = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finish = useRef(onDone);
  useEffect(() => { finish.current = onDone; });

  useEffect(() => {
    done.current = false;
    director.show({
      kind: 'battle', setup, result, speed, reducedMotion: reduced, onHud: setHud,
      onDone: () => {
        if (done.current) return;
        done.current = true;
        play(result.winner === 'a' ? 'victory' : 'defeat');
        timer.current = setTimeout(() => finish.current(), RESULTS_DELAY_MS);
      },
    });
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup, result]);

  const pick = (s: 1 | 2 | 4) => { setSpeed(s); director.setSpeed(s); store.updateSettings({ battleSpeed: s }); };
  const h = hud;
  const fighter = (side: 'a' | 'b') => {
    const hp = h ? (side === 'a' ? h.hpA : h.hpB) : 0;
    const maxHp = h ? (side === 'a' ? h.maxHpA : h.maxHpB) : 1;
    const sta = h ? (side === 'a' ? h.staA : h.staB) : 0;
    const maxSta = h ? (side === 'a' ? h.maxStaA : h.maxStaB) : 1;
    const name = side === 'a' ? setup.a.name : setup.b.name;
    return (
      <div className={`fighter ${side}`} data-testid={`fighter-${side}`}>
        <div className="fname" title={name}>{hudName(name)}</div>
        <Bar className={`hp ${side === 'b' ? 'foe' : ''}`} value={pct(hp, maxHp)} label={`${name} health`} />
        <div className="num fine">HP {Math.max(0, Math.round(hp))}/{Math.round(maxHp)}</div>
        {maxSta < 500 && (<>
          <Bar className="sta thin" value={pct(sta, maxSta)} label={`${name} stamina`} />
          <div className="num fine muted">STA {Math.round(sta)}/{Math.round(maxSta)}</div>
        </>)}
      </div>
    );
  };
  return (
    <div className="overlay pass" data-testid="battle-overlay">
      <div className="battle-hud">{fighter('a')}{fighter('b')}</div>
      <div className="callout" data-testid="battle-callout" aria-live="polite">
        {h?.callout ?? (h && h.phase > 1 && !h.done && h.hpA > 0 && h.hpB > 0 ? `PHASE ${h.phase}` : '')}
      </div>
      <div className="battle-ctrl">
        {([1, 2, 4] as const).map((s) => (
          <button key={s} className={`chip ${speed === s ? 'on' : ''}`} data-sfx="none" data-testid={`speed-${s}`} aria-pressed={speed === s} onClick={() => pick(s)}>{s}×</button>
        ))}
        <span className="grow" />
        <button className="btn small" data-testid="btn-skip" onClick={() => director.skip()}>{props.replay ? 'Skip replay' : 'Skip'}</button>
      </div>
    </div>
  );
}
