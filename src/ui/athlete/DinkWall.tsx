import { useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { court, renderDink } from '../../render/athlete/dink';
import { play } from '../hooks';
import { Canopy } from './Canopy';
import { advance, bounce, period, ready, tap, wall } from './dink';

type Props = {
  look: HeroAppearance;
  morph: Morphology;
  night: boolean;
  motion: boolean;
  best: number;
  saveBest: (value: number) => void;
  exit: () => void;
  background: () => HTMLCanvasElement;
};

const cues = {
  ready: 'Tap after each bounce',
  out: 'Watch the ball',
  back: 'Wait for the bounce…',
  bounce: 'Bounce! Tap now',
  queued: 'Got it!',
  early: 'Early! Let it bounce',
  late: 'Just missed it!',
};

export function DinkWall({ look, morph, night, motion, best, saveBest, exit, background }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [practice, setPractice] = useState(!motion);
  const [rally, setRally] = useState(ready);
  const elapsed = useRef(0);
  const { phase, score } = rally;
  const ended = phase === 'early' || phase === 'late';
  const idle = ended || phase === 'ready';
  const [backdrop] = useState(() => {
    const layer = background();
    court(layer.getContext('2d')!);
    return layer;
  });

  useEffect(() => {
    const g = canvas.current!.getContext('2d')!;
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.imageSmoothingEnabled = false;
    let id = 0,
      last = performance.now();
    function draw(now: number) {
      if (document.hidden) return;
      // A stutter or a screen lock cannot consume a return window.
      if (!idle) elapsed.current += Math.max(0, Math.min(40, now - last)) / period(score);
      last = now;
      if (practice && phase === 'bounce') elapsed.current = Math.min(0.97, elapsed.current);
      const n = elapsed.current;
      const next = advance(rally, n, practice);
      if (next !== rally) {
        if (next.phase === 'out') {
          elapsed.current = 0;
          play('dink');
          if (next.score === 5) play('net');
          if (!practice && next.score > best) saveBest(next.score);
        } else if (next.phase === 'back') play('ui_tap');
        else if (next.phase === 'bounce') play('bounce');
        else if (next.phase === 'late') play('rim');
        setRally(next);
        return;
      }
      g.drawImage(backdrop, 0, 0);
      const still = phase === 'bounce' ? bounce : phase === 'back' ? wall : 0;
      renderDink(g, look, morph, rally, motion ? n : still, motion);
      if (!idle && !(practice && phase === 'bounce' && n >= 0.97)) id = requestAnimationFrame(draw);
    }
    function visibility() {
      cancelAnimationFrame(id);
      last = performance.now();
      if (!document.hidden) draw(last);
    }
    draw(last);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [backdrop, best, idle, look, morph, motion, phase, practice, rally, saveBest, score]);

  function hit() {
    const next = tap(rally, practice);
    if (next === rally) return;
    if (idle) {
      elapsed.current = 0;
      play('dink');
    }
    if (next.phase === 'early') play('rim');
    setRally(next);
  }

  return (
    <>
      <div className="court-board dink-board" data-scored={phase === 'out' && !!score}>
        <div>
          <small>Pickleball</small>
          <b>Dink wall</b>
        </div>
        <div>
          <small>Rally</small>
          <b>{score}</b>
        </div>
        <div>
          <small>{practice ? 'Mode' : 'Best'}</small>
          <b>{practice ? 'Practice' : best}</b>
        </div>
      </div>
      <Canopy night={night} />
      <div className="dink-gold" data-lit={score >= 5}>
        <div aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <i key={i} data-on={i <= score} />
          ))}
        </div>
        {score >= 5 ? 'Golden rally!' : '5 returns for a gold trail'}
      </div>
      <div className="rb-camp dink-court">
        <canvas
          className="rb-scene"
          width={480}
          height={340}
          ref={canvas}
          aria-label="Pickleball dinking wall"
        />
        {!ended && (
          <button
            className="dink-glass"
            aria-label="Tap court to play"
            data-sfx="none"
            onClick={hit}
            onKeyDown={(e) => {
              if (e.repeat) e.preventDefault();
            }}
          />
        )}
      </div>
      <div className="court-panel dink-panel" data-phase={phase}>
        <div className="court-line">
          <strong role="status">
            {ended ? 'Rally ' + score + ' · ' : ''}
            {cues[phase]}
          </strong>
          {motion && idle && (
            <button
              aria-pressed={practice}
              onClick={() => {
                elapsed.current = 0;
                setPractice(!practice);
                setRally(ready);
              }}
            >
              {practice ? 'Timed play' : 'Practice'}
            </button>
          )}
          <button className="rb-exit" aria-label="Exit pickleball" onClick={exit}>
            ×
          </button>
        </div>
        <button
          key={ended ? 'retry' : 'play'}
          className="court-fire"
          data-sfx="none"
          onClick={hit}
          onKeyDown={(e) => {
            if (e.repeat) e.preventDefault();
          }}
        >
          {ended
            ? 'Play again'
            : phase === 'ready'
              ? 'Serve'
              : phase === 'bounce'
                ? 'Dink now!'
                : phase === 'queued'
                  ? 'Got it!'
                  : 'Dink'}
        </button>
      </div>
    </>
  );
}
