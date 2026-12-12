import { useMemo, useState } from 'react';
import { muscleMorphOf } from '../../core/character/physique';
import { muscleShares } from '../../core/workouts/muscles';
import { getExercise } from '../../core/workouts/catalog';
import type { Hero } from '../../core/types';
import { sportOf, timeline } from './model';
import { contribution, milestones, training } from './training';
import { Picture } from './Picture';

type History = ReturnType<typeof timeline>;
const regions = ['arms', 'shoulders', 'chest', 'core', 'thighs', 'calves'] as const;
function Meter({ value }: { value: number }) {
  return (
    <span className="rb-meter">
      <i style={{ width: Math.min(100, value * 100) + '%' }} />
    </span>
  );
}
export function Body({ history, hero }: { history: History; hero: Hero }) {
  const [flex, pose] = useState(false);
  const [key, inspect] = useState<(typeof regions)[number]>('arms');
  const morph = history.now.morphology;
  const { size, definition } = muscleMorphOf(morph);
  const top = history.rows
    .map((w) => ({ name: sportOf(w), share: muscleShares(w)[key] }))
    .filter((s) => s.share > 0)
    .sort((a, b) => b.share - a.share)[0];
  return (
    <div className="rb-body rb-stack">
      <div className="rb-bodyview">
        <Picture
          label={flex ? 'Front · flexed' : 'Front · relaxed'}
          studio
          look={hero.appearance}
          morph={morph}
          motion={false}
          action={flex ? 'proud' : 'idle'}
        />
        <div className="rb-region">
          {regions.map((r) => (
            <button key={r} aria-pressed={key === r} onClick={() => inspect(r)}>
              {r}
              <Meter value={size[r]} />
            </button>
          ))}
        </div>
      </div>
      <div className="rb-choice">
        {['Relaxed', 'Flex'].map((label, i) => (
          <button aria-pressed={flex === !!i} key={label} onClick={() => pose(!!i)}>
            {label}
          </button>
        ))}
      </div>
      <div className="rb-impact" role="status">
        <small>{key.toUpperCase()} · DEFINITION</small>
        <Meter value={definition[key]} />
        <p>{top ? 'Focus · ' + top.name + '.' : 'No training here yet.'} Illustrative only.</p>
      </div>
    </div>
  );
}
export function Scores({ history }: { history: History }) {
  const [selected, pick] = useState(() =>
    history.latest ? ['Strength', 'Speed', 'Endurance', 'Skill'].indexOf(contribution[sportOf(history.latest)]) : 0
  );
  const scores = useMemo(() => training(history.rows, history.now), [history]);
  const prior = useMemo(() => {
    const h = timeline(history.rows.slice(0, -1));
    return training(h.rows, h.now);
  }, [history]);
  const current = scores[selected],
    delta = current.score - prior[selected].score;
  const lifts = Object.entries(history.now.personalBests).sort((a, b) => b[1] - a[1]);
  const longest = history.rows.filter((w) => w.distanceKm).sort((a, b) => b.distanceKm! - a.distanceKm!)[0];
  return (
    <div className="rb-stack rb-scores">
      <div className="rb-scoregrid">
        {scores.map(({ name, score }, i) => (
          <button key={name} onClick={() => pick(i)} aria-pressed={selected === i}>
            <span>{name}</span>
            <b>{score}</b>
            <Meter value={score / (score + 120)} />
          </button>
        ))}
      </div>
      <div className="rb-impact" role="status">
        <small>
          {current.count} SESSION{current.count === 1 ? '' : 'S'} · {delta >= 0 ? '+' : ''}
          {delta} LATEST SESSION
        </small>
        <p>
          {current.sports.join(' · ') ||
            ['Strength or bodyweight', 'Sprint practice', 'Run, walk, cycle or swim', 'Sport or mobility'][selected]}
        </p>
      </div>
      <p>
        Game points from credited effort after daily limits. They track practice, not measured performance or
        recovery.
      </p>
      <div>
        <small>RECORDED BESTS</small>
        {lifts.length > 0 && (
          <p>
            Top load · {getExercise(lifts[0][0])?.name ?? lifts[0][0]} · {lifts[0][1]} kg
          </p>
        )}
        {longest && (
          <p>
            Longest · {sportOf(longest)} · {longest.distanceKm} km
          </p>
        )}
        {!longest && !lifts.length && <p>Add distance or a lift in Details to see bests.</p>}
      </div>
    </div>
  );
}
export function Journey({ history, today, open }: { history: History; today: string; open: () => void }) {
  const { latest, rows, now } = history;
  const days = now.totals.activeDays;
  const [item, choose] = useState(Math.max(0, milestones.filter(([n]) => n <= days).length - 1));
  const [target, title, prize] = milestones[item];
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.parse(today.slice(0, 10) + 'T12:00Z') - (6 - i) * 86400000);
    const n = rows.filter((w) => w.performedAt.startsWith(date.toISOString().slice(0, 10))).length;
    return { label: 'SMTWTFS'[date.getUTCDay()], n };
  });
  const sessions = week.reduce((s, d) => s + d.n, 0);
  const counts = new Map<string, number>();
  for (const w of rows) counts.set(sportOf(w), (counts.get(sportOf(w)) ?? 0) + 1);
  const activities = Array.from(counts).sort((a, b) => b[1] - a[1]);
  return (
    <div className="rb-stack rb-journey">
      <div>
        <small>
          LAST 7 DAYS · {sessions} SESSION{sessions === 1 ? '' : 'S'}
        </small>
        <div className="rb-week">
          {week.map(({ label, n }, i) => (
            <span key={i}>
              {label}
              <b>{n || '·'}</b>
            </span>
          ))}
        </div>
      </div>
      <div>
        <small>FIELD FLAGS · ACTIVE DAYS</small>
        <div className="rb-choice">
          {milestones.map(([n], i) => (
            <button key={n} aria-pressed={item === i} className={days >= n ? 'earned' : ''} onClick={() => choose(i)}>
              {days >= n ? '⚑ ' : ''}
              {n}
            </button>
          ))}
        </div>
        <p role="status">
          {title} · {days >= target ? prize : target + ' days'}
        </p>
      </div>
      <div>
        <small>MOST LOGGED</small>
        <p>
          {activities
            .slice(0, 3)
            .map(([s, n]) => s + ' ×' + n)
            .join(' · ') || 'Your first workout starts the collection.'}
        </p>
      </div>
      <button className="rb-main" onClick={open}>
        Full history
      </button>
      {latest && (
        <p className="rb-caption">
          Latest · {sportOf(latest)} · {latest.durationMin} min · {latest.performedAt.slice(0, 10)}
        </p>
      )}
    </div>
  );
}
