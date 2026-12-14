import { useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { drawRace } from '../../render/athlete/hurdles';
import { advanceRun, apex, leap, prompt, start, traceLimit, type Run } from './hurdles';
import { play } from '../hooks';
import { Canopy } from './Canopy';

export type HurdleRecord = {
  best: number;
  trace: number[];
  saveBest: (value: number, times: number[]) => void;
  relay: boolean;
  unlock: () => void;
  equip: () => void;
};
type Props = HurdleRecord & {
  look: HeroAppearance;
  morph: Morphology;
  night: boolean;
  motion: boolean;
  exit: () => void;
  background: () => HTMLCanvasElement;
};

export function Hurdles({
  look,
  morph,
  night,
  motion,
  best,
  saveBest,
  trace,
  relay,
  unlock,
  equip,
  exit,
  background,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [backdrop] = useState(background);
  const [practice, setPractice] = useState(!motion);
  const [view, setView] = useState(start);
  const run = useRef(start);
  const timings = useRef<number[]>([]);
  const [opponent, compete] = useState(trace);
  const [race, enableRace] = useState(true);
  const [prize, earn] = useState(false);
  const ghost = race && motion && !practice ? opponent : undefined;
  const [previousBest, remember] = useState(best);
  const state = prompt(view);
  const failed = state === 'early' || state === 'late';
  const active = view.phase === 'running';
  const held = practice && view.remaining === apex && state === 'go';
  const record = !practice && view.score > previousBest;
  const labels = {
    ready: 'Tap when you hit green',
    approach: 'Wait for green…',
    go: 'Aim for the gold centre',
    jump: 'Airborne',
    clear: record ? 'New best!' : 'Keep going!',
    early: 'Early · wait for green',
    late: 'Late · jump sooner',
  };

  useEffect(() => {
    const g = canvas.current!.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.imageSmoothingEnabled = false;
    let frame = 0,
      last = performance.now();
    function paint(s: Run) {
      g.drawImage(backdrop, 0, 0);
      drawRace(g, look, morph, s, motion, ghost);
    }
    function tick(now: number) {
      if (document.hidden) return;
      const old = run.current;
      const next = advanceRun(old, now - last, practice);
      last = now;
      run.current = next;
      const waiting = practice && next.remaining === apex && prompt(next) === 'go';
      const transition = prompt(next) !== prompt(old);
      if (next.score > old.score) {
        if (!practice && old.takeoff !== undefined) {
          if (timings.current.length < traceLimit) timings.current.push(old.takeoff);
          if (next.score > best || (next.score === best && !trace.length))
            saveBest(next.score, timings.current.slice());
        }
        if (next.score === 3 && !relay) {
          unlock();
          earn(true);
        }
        play(next.score === 5 ? 'best' : next.perfect ? 'net' : 'dink');
      } else if (next.phase !== 'running') play('rim');
      else if (transition && prompt(next) === 'go') play('ui_tap');
      if (motion || transition || waiting) paint(next);
      if (transition || waiting) setView(next);
      if (next.phase === 'running' && !waiting) frame = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (!document.hidden) {
        paint(run.current);
        if (active && !held) frame = requestAnimationFrame(tick);
      }
    }
    resume();
    document.addEventListener('visibilitychange', resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [active, held, practice, motion, best, saveBest, trace, ghost, unlock, relay, backdrop, look, morph]);

  function tap() {
    const next = leap(run.current, practice);
    if (next === run.current) return;
    if (!active) {
      remember(best);
      compete(trace);
      timings.current = [];
      earn(false);
    }
    run.current = next;
    play(active ? 'takeoff' : 'ui_confirm');
    setView(next);
  }
  // Judge against the frame under the finger. A long press cannot resample
  // the moving pad at release. Keyboard and assistive clicks stay available.
  const trigger = {
    'data-sfx': 'none',
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.isPrimary && e.button === 0) tap();
    },
    onClick: (e: React.MouseEvent) => {
      if (!e.detail) tap();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.repeat) e.preventDefault();
    },
  };
  return (
    <>
      <div className="court-board dink-board race-board" data-scored={state === 'clear'}>
        <div>
          <small>{active && ghost?.length ? 'vs ghost' : 'Lakeside'}</small>
          <b>Hurdles</b>
        </div>
        <div>
          <small>Cleared</small>
          <b>{view.score}</b>
        </div>
        <div>
          <small>{practice ? 'Mode' : 'Best'}</small>
          <b>{practice ? 'Practice' : best}</b>
        </div>
      </div>
      <Canopy night={night} />
      <div className="dink-gold race-gold" data-lit={view.score >= 5 || (record && failed)}>
        <div aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} data-on={n <= view.score} />
          ))}
        </div>
        {prize && relay
          ? 'Relay shoes earned!'
          : !relay && !practice && !failed
            ? 'Clear 3 to earn Relay shoes'
            : record && failed
              ? 'New best!'
              : practice
                ? 'Practice waits for your tap'
                : view.score >= 5
                  ? 'Golden stride!'
                  : 'Clear 5 for a gold trail'}
      </div>
      <div className="rb-camp dink-court">
        <canvas
          ref={canvas}
          className="rb-scene"
          width={480}
          height={340}
          aria-label="Lakeside running track"
        />
        <button className="dink-glass" aria-label="Tap track to play" {...trigger} />
        {(!active || (practice && prize && relay)) && (
          <div className="race-options">
            {motion && !practice && trace.length > 0 && (
              <button aria-pressed={race} onClick={() => enableRace(!race)}>
                Ghost {race ? 'on' : 'off'} · {best}
              </button>
            )}
            {prize && relay && <button onClick={equip}>Wear Relay shoes</button>}
          </div>
        )}
      </div>
      <div className="court-panel dink-panel hurdles" data-phase={state}>
        <div className="court-line">
          <strong role="status">{labels[state]}</strong>
          {!active && motion && (
            <button
              aria-pressed={practice}
              onClick={() => {
                run.current = start;
                setView(start);
                setPractice(!practice);
              }}
            >
              {practice ? 'Timed play' : 'Practice'}
            </button>
          )}
          <button className="rb-exit" aria-label="Exit hurdles" onClick={exit}>
            ×
          </button>
        </div>
        <button className="court-fire" {...trigger}>
          {failed
            ? 'Run again'
            : active
              ? state === 'go'
                ? 'Jump now!'
                : state === 'clear'
                  ? view.perfect
                    ? 'Perfect!'
                    : 'Cleared!'
                  : 'Jump'
              : 'Start run'}
        </button>
      </div>
    </>
  );
}
