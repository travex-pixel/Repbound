import { useEffect, useRef, useState } from 'react';
import type { HeroAppearance, Morphology } from '../../core/types';
import { court, renderDink } from '../../render/athlete/dink';
import { play } from '../hooks';
import { Canopy } from './Canopy';
import { DinkClock, bounce, ready, wall } from './dink';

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
  ready: 'Tap after the bounce',
  out: 'Wait · to the wall',
  back: 'Wait for the bounce…',
  bounce: 'Bounce! Tap now',
  queued: 'Got it!',
  early: 'Early! Let it bounce',
  late: 'Missed · tap sooner',
};

export function DinkWall({ look, morph, night, motion, best, saveBest, exit, background }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [clock] = useState(() => new DinkClock());
  const [state, show] = useState({ rally: ready, practice: false, perfect: false });
  const { rally, practice, perfect } = state;
  const send = useRef<(cmd: 'hit' | 'serve' | boolean) => void>(() => {});
  const meter = useRef<HTMLProgressElement>(null);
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
    let id = 0;
    function frame(command: 'hit' | 'serve' | 'tick' | 'pause' | 'resume' | boolean = 'tick') {
      cancelAnimationFrame(id);
      if (typeof command === 'boolean') clock.mode(command);
      const events = clock.update(performance.now(), typeof command === 'boolean' ? 'tick' : command);
      for (const e of events) {
        if (e.phase === 'out') {
          play('dink');
          if (clock.perfect || e.score === 5) play('net');
          if (!clock.practice && e.score > best) saveBest(e.score);
        } else if (e.phase === 'back') play('ui_tap');
        else if (e.phase === 'bounce') play('bounce');
        else if (e.phase === 'early' || e.phase === 'late') play('rim');
      }
      if (events.length || typeof command === 'boolean')
        show({ rally: clock.rally, practice: clock.practice, perfect: clock.perfect });
      const n = clock.progress;
      const pose = {
        ready: 0,
        out: 0.12,
        back: wall,
        bounce: bounce + 0.085,
        queued: 0.98,
        early: 0,
        late: 0,
      };
      g.drawImage(backdrop, 0, 0);
      renderDink(g, look, morph, clock.rally, motion ? n : pose[clock.rally.phase], motion);
      if (meter.current)
        meter.current.value = clock.rally.phase === 'bounce' ? Math.ceil((8 * (1.07 - n)) / 0.37) : 0;
      if (!clock.paused && !clock.idle && !(clock.practice && clock.rally.phase === 'bounce' && n >= 0.97))
        id = requestAnimationFrame(() => frame());
    }
    send.current = frame;
    const pause = () => frame('pause');
    const resume = () => {
      if (!document.hidden) frame('resume');
    };
    const visibility = () => (document.hidden ? pause() : resume());
    frame();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', pause);
    window.addEventListener('focus', resume);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', pause);
      window.removeEventListener('focus', resume);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
    };
  }, [clock, backdrop, best, look, morph, motion, saveBest]);
  function fire() {
    send.current(idle ? 'serve' : 'hit');
  }
  const input: React.ButtonHTMLAttributes<HTMLButtonElement> = {
    onPointerDown: (e) => {
      if (e.isPrimary && e.button === 0) fire();
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) fire();
      }
    },
    onClick: (e) => {
      if (e.detail === 0) fire();
    },
  };
  return (
    <>
      <div className="court-board dink-board" data-scored={phase === 'out' && !!score}>
        <div>
          <small>{practice ? 'Practice' : 'Timed'}</small>
          <b>Dink wall</b>
        </div>
        <div>
          <small>Rally</small>
          <b>{score}</b>
        </div>
        <div>
          <small>{practice ? 'Assisted' : 'Best'}</small>
          <b>{practice ? '∞' : best}</b>
        </div>
      </div>
      <Canopy night={night} />
      {idle ? (
        <div className="wall-choice" role="group" aria-label="Play mode">
          <button aria-pressed={!practice} onClick={() => send.current(false)}>
            Timed
          </button>
          <button aria-pressed={practice} onClick={() => send.current(true)}>
            Practice · waits for you
          </button>
        </div>
      ) : (
        <div className="dink-gold" data-lit={score >= 5}>
          <div aria-hidden="true">
            {[1, 2, 3, 4, 5].map((i) => (
              <i key={i} data-on={i <= score} />
            ))}
          </div>
          {perfect
            ? 'Perfect!'
            : score && phase === 'out'
              ? practice
                ? 'Assisted return'
                : 'Clean return'
              : score >= 5
                ? 'Golden rally!'
                : '5 returns for a gold trail'}
        </div>
      )}
      <div className="rb-camp dink-court">
        <canvas
          className="rb-scene"
          width={480}
          height={340}
          ref={canvas}
          aria-label="Pickleball dinking wall"
        />
        {!ended && (
          <button className="dink-glass" aria-label="Tap court to play" data-sfx="none" {...input} />
        )}
      </div>
      <div className="court-panel dink-panel" data-phase={phase}>
        <div className="court-line">
          <strong role="status">
            {perfect ? 'Perfect! · ' : ''}
            {practice && phase === 'bounce' ? 'Tap when ready' : cues[phase]}
          </strong>
          {!idle && !practice && <progress aria-label="Time left to return" ref={meter} max={8} />}
          <button className="rb-exit" aria-label="Exit pickleball" onClick={exit}>
            ×
          </button>
        </div>
        <button key={ended ? 'retry' : 'play'} className="court-fire" data-sfx="none" {...input}>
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
