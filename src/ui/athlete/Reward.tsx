import { useState, useCallback, useRef } from 'react';
import type { HeroAppearance, Morphology, Workout, WorkoutReward } from '../../core/types';
import { Stage } from './Stage';
import { focus, sportOf } from './model';
import { moves } from './director';
import { contribution, milestones } from './training';
import { play } from '../hooks';

export function Reward({
  session,
  credit,
  flag,
  days,
  look,
  morph,
  motion,
  home,
  progress,
}: {
  session: Workout;
  credit?: WorkoutReward;
  flag: boolean;
  days: number;
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  home: () => void;
  progress: () => void;
}) {
  const [done, finish] = useState(!motion);
  const [run, replay] = useState(0);
  const [reveal, show] = useState(!motion);
  const announced = useRef(false);
  const end = useCallback(() => finish(true), []);
  const beat = useCallback(
    (phase: string) => {
      if (phase === 'act') play('log_stamp');
      if (phase === 'cheer') {
        show(true);
        if (motion && !announced.current) play(flag ? 'victory' : 'item_unlock');
        announced.current = true;
      }
    },
    [flag, motion]
  );
  const sport = sportOf(session),
    mark = milestones.find((m) => m[0] === days);
  return (
    <div className="rb-reward rb-stack" data-reveal={reveal}>
      <Stage
        key={run}
        kind="reward"
        move={moves[sport]}
        look={look}
        morph={morph}
        motion={!done && motion}
        onEnd={end}
        onBeat={beat}
      />
      <div className="rb-name">
        <h2>
          {sport} · {session.durationMin} min
        </h2>
        {motion && (
          <button
            onClick={() => {
              if (done) {
                announced.current = false;
                show(false);
                finish(false);
                replay((r) => r + 1);
              } else {
                show(true);
                finish(true);
              }
            }}
          >
            {done ? 'Replay' : 'Skip'}
          </button>
        )}
      </div>
      <div className="rb-impact" role="status">
        <small>{session.distanceKm != null ? session.distanceKm + ' KM · ' : ''}SAVED ON DEVICE</small>
        <h3>
          {contribution[sport]} practice <em>{credit?.effort ? ' · ' + Math.round(credit.effort) + ' pts' : ''}</em>
        </h3>
        <p>
          Focus · {focus(session)}
          {credit?.personalBests[0] ? ' · Best lift ' + credit.personalBests[0].newBestKg + ' kg' : ''}
        </p>
        {flag && mark && (
          <strong>
            ★ {mark[1]} · {mark[2]}
          </strong>
        )}
      </div>
      <div className="rb-choice">
        <button onClick={progress}>See my progress</button>
        <button className="rb-main" onClick={home}>
          Return to Hearth
        </button>
      </div>
    </div>
  );
}
