import { displayForm } from '../../core/character/form';
import { LakeArt } from './LakeArt';
import type { LakeVisits } from '../../core/types';
import { Insignia } from './Insignia';
import type { RegionCredit } from '../../core/character/physique';
import type { Target } from '../../core/types';
import { actions, labels } from './Regions';
import { useMemo, useState, useCallback, useRef } from 'react';
import type { HeroAppearance, Morphology, Workout, WorkoutReward } from '../../core/types';
import { Stage } from './Stage';
import { impact, sportOf } from './model';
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
export function Reward({goalUpdate,extra,line,signature,talk,
  lake,
  memory,
  count,
  previous,
  routine,
  session,
  regions,
  rates,
  prior,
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
  goalUpdate?:ReturnType<typeof import('./goalProgress').goalReaction>;
  extra?:ReturnType<typeof import('./effort').extraRep>;
  line?:string;
  talk?:boolean;signature?:'proud'|'wave'|'smile';
  lake?: LakeVisits;
  previous?: number;
  memory?: string;
  count: number;
  routine: (done: () => void) => void;
  session: Workout;
  regions?: RegionCredit;
  rates: Record<Target, number>;
  prior?: Record<Target, number>;
  credit?: WorkoutReward;
  flag: boolean;
  days: number;
  look: HeroAppearance;
  morph: Morphology;
  motion: boolean;
  fixed?: boolean;
  home: () => void;
  progress: (region?: Target) => void;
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
  // Only count changes on an existing region credited by this save.
  const applied = impact(regions);
  const restored = applied.flatMap(({ region }) => {
    const before = displayForm(prior?.[region] ?? 0);
    const after = displayForm(rates[region]);
    return before > 0 && after > before ? [{ region, before, after }] : [];
  });
  const comeback = restored[0];
  const returning = !!comeback;
  const announced = useRef(false);
  const end = useCallback(() => finish(true), []);
  const personalBest = !!credit?.personalBests.length;
  const beat = useCallback(
    (phase: string) => {
      if (phase === 'act') play('log_stamp');
      if (phase === 'cheer') {
        show(true);
        if (motion && !announced.current)
          play(personalBest ? 'best' : flag || returning ? 'victory' : 'item_unlock');
        announced.current = true;
      }
    },
    [flag, motion, personalBest, returning]
  );
  const parts = applied.slice(0, 4).map((x) => x.region);
  const details = useRef<HTMLDialogElement>(null);
  const sport = sportOf(session),
    mark = milestones.find((m) => m[0] === days);
  return (
    <div className="rb-reward rb-stack" data-reveal={reveal}>
      <div className="film-shot">
        <Stage
          key={run}
          kind="reward" signature={extra?'one':signature}
          montage={montage}
          onAction={action}
          focus={extra&&done?undefined:parts.join(' + ')}
          pump={!!parts.length && !fixed}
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
            <LakeArt look={lake.styles?.[lake.active]} id={lake.active} coat={lake.coat} />
          </div>
        )}
        {reveal&&<button className="inspect-effort" aria-label="See session contribution" onClick={()=>details.current?.showModal()}><span>View impact ›</span></button>}
        {!extra&&comeback && reveal && (
          <div className="return-banner" key={'return' + run} data-motion={motion}>
            <strong>Welcome back!</strong>
            <span>{labels[comeback.region]} form</span>
            <b>
              {comeback.before}% → {comeback.after}%
            </b>
            <div>
              <i style={{ width: comeback.before + '%' }} />
              <i style={{ width: comeback.after - comeback.before + '%' }} />
            </div>
          </div>
        )}
        {goalUpdate && reveal && (
          <div role="status" className="aim-finish" data-met={goalUpdate.done}>
            <strong>{goalUpdate.done ? 'Goal reached!' : 'Goal progress'}</strong>
            <span>{goalUpdate.label}</span>
            <b>{goalUpdate.amount} / {goalUpdate.target} {goalUpdate.unit}</b>
            <progress value={Math.min(goalUpdate.amount,goalUpdate.target)} max={goalUpdate.target} aria-label="Goal progress"/>
          </div>
        )}
        <div className="frame-mark"  aria-hidden="true" hidden={(!!comeback||!!goalUpdate) && reveal}>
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
        <div className="rb-impact" role="status" aria-hidden={!reveal}>
          <small>
            {session.distanceKm != null ? session.distanceKm + ' KM · ' : ''}
            {extra?extra.name+' · Set '+extra.set:talk?(personalBest?'We set a record!':sport==='Run'?'That was a good run.':sport==='Basketball'?'Nice one, teammate!':count===1?'Our first one!':line):(memory ? 'Memory saved' : 'Workout saved')}
          </small>
          {!extra&&memory && (
            <div className="engraving">
              <Insignia name="Reel" />
              {memory}
            </div>
          )}
          <h3>
            {extra?'One more rep than last time.':credit?.effort
              ? contribution[sport] + ' +' + Math.round(credit.effort) + ' pts'
              : parts.length
                ? 'Regional training recorded'
                : reason(credit)}
          </h3>
          {extra&&<div className="more-rep">{extra.kg?extra.kg+' kg · ':''}{extra.before} → <b>{extra.after} reps</b></div>}
          {!extra&&comeback && !memory && (
            <div className="previous">
              Form restored in {restored.length} {restored.length === 1 ? 'region' : 'regions'} · See Impact
            </div>
          )}
          {!extra&&!comeback && !memory && previous !== undefined && (
            <div className="previous">
              {previous
                ? previous + ' previous ' + sport.toLowerCase() + (previous === 1 ? ' session' : ' sessions')
                : 'First entry for this activity'}
            </div>
          )}
          {!extra&&!!session.exercises?.length && <strong>{summary(session.exercises)}</strong>}
          {applied.length ? (
            <div className="growth-links" role="group" aria-label="Top trained regions">
              {applied.slice(0, 2).map(({ region, share }) => (
                <button
                  key={region}
                  aria-label={'Inspect ' + labels[region]}
                  onClick={() => progress(region)}
                >
                  {labels[region]} <span>›</span>
                  <i style={{ width: share * 100 + '%' }} />
                </button>
              ))}
              <button className="all-regions" onClick={() => details.current?.showModal()}>
                {!comeback && applied.length > 2 ? '+' + (applied.length - 2) + ' more' : 'Impact'}
              </button>
            </div>
          ) : credit?.effort ? (
            <p>Regional limit reached. Workout saved.</p>
          ) : null}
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
      <dialog ref={details} aria-label="Training impact" className="growth-sheet">
        <h2>Training impact</h2>
        <p>
          Workout shares reflect credited training. Form shows how much development is visible today. Tap a
          region to compare.
        </p>
        {extra&&<p>{credit?.effort?contribution[sport]+' +'+Math.round(credit.effort)+' pts':reason(credit)} · {session.exercises?.length?summary(session.exercises):session.durationMin+' min'}</p>}
        {applied.map(({ region, share }) => (
          <button key={region} onClick={() => progress(region)}>
            {labels[region]} ·{' '}
            {restored.find((r) => r.region === region)?.before ? displayForm(prior![region]) + '% → ' : ''}
            {displayForm(rates[region])}% form <b>{share < 0.01 ? '<1' : Math.round(share * 100)}% ›</b>
          </button>
        ))}
        <button className="rb-main" onClick={() => details.current?.close()}>
          Close
        </button>
      </dialog>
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
        <button onClick={() => progress(comeback?.region ?? parts[0])}>Progress</button>
        <button className="rb-main" onClick={home}>
          Done
        </button>
      </div>
    </div>
  );
}
