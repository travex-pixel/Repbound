import { LakeArt } from './LakeArt';
import type { LakeVisits } from '../../core/types';
import { Insignia } from './Insignia';
import { regionalShares } from '../../core/workouts/muscles';
import type { Target } from '../../core/types';
import { actions, labels } from './Regions';
import { useMemo, useState, useCallback, useRef } from 'react';
import type { HeroAppearance, Morphology, Workout, WorkoutReward } from '../../core/types';
import { Stage } from './Stage';
import { focus, sportOf } from './model';
import { type Move, moves } from './director';
import { family, nameOf, summary } from './gym';
import { contribution, reason, milestones } from './training';
import { play } from '../hooks';
import { sfx } from '../../audio/sfx';

export function montageOf(session: Workout) {
  return [
    ...new Set(
      session.exercises?.map((s) => family(s.exerciseId)) ?? session.targets?.map((g) => actions[g])
    ),
  ].slice(0, 3);
}
export function Reward({
  lake,
  memory,
  count,
  previous,
  routine,
  session,
  credit,
  flag,
  days,
  look,
  morph,
  motion,
  fixed,
  home,
  progress,
}: {
  lake?: LakeVisits;
  previous?: number;
  memory?: string;
  count: number;
  routine: (done: () => void) => void;
  session: Workout;
  credit?: WorkoutReward;
  flag: boolean;
  days: number;
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  fixed?: boolean;
  home: () => void;
  progress: () => void;
}) {
  const montage = useMemo(() => montageOf(session), [session]);
  const [current, setCurrent] = useState<Move>();
  const action = useCallback(
    (move: Move) => {
      setCurrent(move);
      // Cue the changes between exercises. No additional timers or sources survive navigation.
      const step = montage.indexOf(move);
      if (step > 0) sfx.play('equip', { volume: 0.45, pitch: step === 1 ? 1.125 : 1.5 });
    },
    [montage]
  );
  const exercises = session.exercises?.filter((s) => family(s.exerciseId) === current);
  const stageLabel =
    current === 'proud'
      ? 'Set complete'
      : current === 'bench'
        ? 'Chest press'
        : current === 'incline'
          ? 'Incline press'
          : exercises?.length
            ? [...new Set(exercises.map((x) => nameOf(x.exerciseId)))].length === 1
              ? nameOf(exercises[0].exerciseId)
              : 'Combined sets'
            : session.targets && current
              ? labels[session.targets.find((g) => actions[g] === current) ?? 'arms']
              : sportOf(session);

  const [saved, markSaved] = useState(false);
  const [done, finish] = useState(!motion);
  const [run, replay] = useState(0);
  const [reveal, show] = useState(!motion);
  const announced = useRef(false);
  const end = useCallback(() => finish(true), []);
  const personalBest = !!credit?.personalBests.length;
  const beat = useCallback(
    (phase: string) => {
      if (phase === 'act') play('log_stamp');
      if (phase === 'cheer') {
        show(true);
        if (motion && !announced.current) play(personalBest ? 'best' : flag ? 'victory' : 'item_unlock');
        announced.current = true;
      }
    },
    [flag, motion, personalBest]
  );
  const shares = regionalShares(session);
  const parts = focus(session).split(' + ').filter(Boolean) as Target[];
  const sport = sportOf(session),
    mark = milestones.find((m) => m[0] === days);
  return (
    <div className="rb-reward rb-stack" data-reveal={reveal}>
      <div className="film-shot">
        <Stage
          key={run}
          kind="reward"
          montage={montage}
          onAction={action}
          focus={focus(session)}
          pump={!!credit?.effort && !fixed}
          move={moves[sport]}
          look={look}
          morph={morph}
          motion={!done && motion}
          onEnd={end}
          onBeat={beat}
        />
        {reveal && lake?.active != null && (
          <div className="friend-cheer" aria-hidden="true">
            <i />
            <LakeArt id={lake.active} coat={lake.coat} />
          </div>
        )}
        <div className="frame-mark" aria-hidden="true">
          {reveal ? '✦' : '▸'} {String(count).padStart(2, '0')}
        </div>
      </div>
      <div className="rb-name">
        <h2>
          {session.targets?.length && session.targets.length <= 2
            ? session.targets.map((k, i) => (i ? labels[k].toLowerCase() : labels[k])).join(' & ')
            : session.exercises?.length && session.title && session.title.length <= 14
              ? session.title
              : sport}{' '}
          · {session.durationMin} min
        </h2>
        {motion && (
          <button
            onClick={() => {
              if (done) {
                announced.current = false;
                show(false);
                setCurrent(undefined);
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
      <div className="rb-recap">
        {!reveal && (
          <div className="rb-now" key={stageLabel}>
            <small>{session.exercises?.length ? 'GYM REPLAY' : 'IN MOTION'}</small>
            <h3>{stageLabel}</h3>
            <p>{exercises?.length ? summary(exercises) : parts.map((k) => labels[k]).join(' · ')}</p>
            <div className="rb-reel">
              {(montage.length ? montage : [moves[sport]]).map((move) => (
                <i key={move} data-live={current === move} />
              ))}
            </div>
          </div>
        )}
        <div className="rb-impact" role="status">
          <small>
            {session.distanceKm != null ? session.distanceKm + ' KM · ' : ''}
            {memory ? 'Memory saved' : 'Workout saved'}
          </small>
          {memory && (
            <div className="engraving">
              <Insignia name="Reel" />
              {memory}
            </div>
          )}
          <h3>
            {credit?.effort
              ? contribution[sport] + ' +' + Math.round(credit.effort) + ' pts'
              : reason(credit)}
          </h3>
          {!memory && previous !== undefined && (
            <div className="previous">
              {previous
                ? previous + ' previous ' + sport.toLowerCase() + (previous === 1 ? ' session' : ' sessions')
                : 'First entry for this activity'}
            </div>
          )}
          {!!session.exercises?.length && <strong>{summary(session.exercises)}</strong>}
          <div className="rb-pulses">
            {parts.length > 0 && parts.length <= 2 && <b className="focus-tag">Focus</b>}
            {parts.map((name, i) => (
              <span
                key={name}
                style={{
                  backgroundSize: Math.round(shares[name] * 100) + '% 3px',
                  animationDelay: 0.18 + i * 0.12 + 's',
                }}
              >
                {labels[name]}
                {parts.length <= 2 && shares[name] > 0 ? ' · ' + Math.round(shares[name] * 100) + '%' : ''}
              </span>
            ))}
          </div>
          {credit?.personalBests.length ? (
            <p>
              <Insignia name="Trophy" /> {nameOf(credit.personalBests[0].exerciseId)} ·{' '}
              {credit.personalBests[0].newBestKg} kg
              {credit.personalBests.length > 1 ? ' +' + (credit.personalBests.length - 1) + ' more' : ''}
            </p>
          ) : null}
          {flag && mark && (
            <strong>
              <Insignia name="Trophy" /> {mark[1]} · {mark[2]}
            </strong>
          )}
        </div>
      </div>
      <div className="rb-choice">
        {!!session.exercises?.length && (
          <button
            disabled={saved}
            onClick={() => {
              routine(() => markSaved(true));
            }}
          >
            {saved ? 'In routines' : 'Save routine'}
          </button>
        )}
        <button onClick={progress}>Progress</button>
        <button className="rb-main" onClick={home}>
          Done
        </button>
      </div>
    </div>
  );
}
