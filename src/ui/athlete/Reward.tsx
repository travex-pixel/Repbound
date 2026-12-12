import { useMemo, useState, useCallback, useRef } from 'react';
import type { HeroAppearance, Morphology, Workout, WorkoutReward } from '../../core/types';
import { Stage } from './Stage';
import { focus, sportOf } from './model';
import { moves } from './director';
import { family, nameOf, summary } from './gym';
import { earned, milestones } from './training';
import { play } from '../hooks';

export function Reward({
  routine,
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
  routine: () => void;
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
  const montage = useMemo(
    () => [...new Set(session.exercises?.map((s) => family(s.exerciseId)))].slice(0, 3),
    [session]
  );
  const [saved, markSaved] = useState(false);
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
        montage={montage}
        focus={focus(session)}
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
        <h3>{earned(session, credit)} </h3>
        {!!session.exercises?.length && <strong>{summary(session.exercises)}</strong>}
        <p>Focus · {focus(session)}</p>
        {credit?.personalBests.length ? (
          <p>
            ★ {nameOf(credit.personalBests[0].exerciseId)} · {credit.personalBests[0].newBestKg} kg
            {credit.personalBests.length > 1 ? ' +' + (credit.personalBests.length - 1) + ' more' : ''}
          </p>
        ) : null}
        {flag && mark && (
          <strong>
            ★ {mark[1]} · {mark[2]}
          </strong>
        )}
      </div>
      <div className="rb-choice">
        {!!session.exercises?.length && (
          <button
            disabled={saved}
            onClick={() => {
              routine();
              markSaved(true);
            }}
          >
            {saved ? 'In routines' : 'Save routine'}
          </button>
        )}
        <button onClick={progress}>See my progress</button>
        <button className="rb-main" onClick={home}>
          Return to Hearth
        </button>
      </div>
    </div>
  );
}
