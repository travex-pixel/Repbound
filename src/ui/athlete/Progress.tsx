import { Medal } from './Medal';
import { dayLabel, type highlights } from './memories';
import { moves } from './director';
import { montageOf } from './Reward';
import { landscape } from '../../render/athlete/landscape';
import { portrait } from '../../render/athlete/portrait';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Skylight } from './Skylight';
import { Insignia } from './Insignia';
import { dateOfForm, displayForm } from '../../core/character/form';
import { FormGuide } from './FormGuide';
import { parent } from '../../core/workouts/muscles';
import { getExercise } from '../../core/workouts/catalog';
import type { Hero } from '../../core/types';
import { impact, sportOf, timeline } from './model';
import { contribution, milestones, training, reason } from './training';
import { Picture } from './Picture';
import { MapView, labels } from './Regions';
import { computeProgress } from '../../core/progression';
import type { Target } from '../../core/types';

type History = ReturnType<typeof timeline>;
function Meter({ value }: { value: number }) {
  return (
    <span className="rb-meter">
      <i style={{ width: Math.min(100, value * 100) + '%' }} />
    </span>
  );
}
export function Body({
  history,
  hero,
  records,
  awards,
  initial,
}: {
  initial?: Target;
  history: History;
  hero: Hero;
  awards: () => void;
  records: () => void;
}) {
  const [flex, pose] = useState(false);

  const [view, compare] = useState<'Start' | 'Today' | 'Peak'>('Today');
  const [guide, explain] = useState(false);
  const start = view === 'Start';
  const peak = view === 'Peak';
  const peakDay = dateOfForm(history.form.peak);
  const point = peak ? history.form.peak : history.form.current;
  const [key, pick] = useState<Target>(
    () => initial ?? (history.latest && impact(history.regions.get(history.latest.id))[0]?.region) ?? 'chest'
  );
  const [rear, turn] = useState(() =>
    ['triceps', 'back', 'lats', 'upperBack', 'traps', 'hamstrings', 'glutes'].includes(key)
  );
  const [lit, light] = useState(!!initial);
  const baseline = useMemo(() => computeProgress([]).morphology, []);
  const size = point.size[key];
  const rate = displayForm(point.rate[key]);
  const log = useMemo(
    () =>
      history.rows.filter((w) =>
        Object.keys(history.regions.get(w.id) ?? {}).some((k) => k === key || parent(k as Target) === key)
      ),
    [history, key]
  );
  const viewed = peak ? log.filter(w => w.performedAt.slice(0,10) <= peakDay) : log;
  const last = viewed.at(-1);
  function inspect(k: Target) {
    pick(k);
    light(true);
    if (['back', 'glutes', 'lats', 'triceps', 'traps', 'hamstrings', 'upperBack'].includes(k)) turn(true);
    if (['chest', 'biceps', 'quads', 'core'].includes(k)) turn(false);
  }
  return (
    <div className="rb-stack rb-body">
      <div className="rb-choice form-tabs" role="group" aria-label="Athlete form">
        {(['Start', 'Today', 'Peak'] as const).map(x => (
          <button key={x} aria-pressed={x===view} onClick={()=>compare(x)}>{x}</button>
        ))}
      </div>
      <div className="rb-inspect">
        <Skylight />
        <div className="studio-title">
          <small>
            {start ? 'START' : peak ? 'PEAK' : 'CURRENT'} / {flex ? 'FLEX' : 'RELAXED'}
          </small>
          <b>{hero.name}</b>
        </div>
        <MapView
          animate
          look={hero.appearance}
          morph={start ? baseline : peak ? history.peak : history.current}
          focus={lit ? [key] : []}
          rear={rear}
          flex={flex}
          tap={inspect}
        />
        <button className="studio-medals" onClick={awards}>
          {hero.awards?.[0] ? <Medal award={hero.awards[0]} /> : (
            <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
              <path fill="#ff8357" d="M1 1h8l8 12H9z" />
              <path fill="#74e1cd" d="M25 1h-8L9 13h8z" />
              <circle cx="13" cy="19" r="9" fill="#fdc360" stroke="#fff0c4" strokeWidth="2" />
              <path fill="#97462c" d="m13 12 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" />
            </svg>
          )}
          Medals
        </button>
        <button className="studio-records" onClick={records}>
          <Insignia name="Trophy" /> Records
        </button>
        <div className="rb-tools">
          <button
            aria-pressed={rear}
            onClick={() => {
              turn(!rear);
              if (key === 'chest' || key === 'back') pick(rear ? 'chest' : 'back');
              if (['glutes', 'hamstrings', 'quads'].includes(key)) pick(rear ? 'quads' : 'hamstrings');
              if (['lats', 'traps', 'upperBack'].includes(key)) pick('chest');
              if (key === 'triceps' || key === 'biceps') pick(rear ? 'biceps' : 'triceps');
            }}
          >
            {rear ? 'Front' : 'Rear'}
          </button>
          <button aria-pressed={flex} onClick={() => pose(!flex)}>
            Flex
          </button>
          <button aria-pressed={lit} onClick={() => light(!lit)}>
            Highlight
          </button>
        </div>
      </div>
      <div className="rb-choice rb-cycle">
        <button aria-label="Previous region" onClick={() => inspect(cycle(key, -1))}>
          ‹
        </button>
        <div>
          {labels[key]} ·{' '}
          {start ? 'Before training' : viewed.length + (viewed.length === 1 ? ' session' : ' sessions')}
          <Meter value={start ? 0 : size} />
        </div>
        <button aria-label="Next region" onClick={() => inspect(cycle(key, 1))}>
          ›
        </button>
      </div>
      <button className="form-detail" aria-label="Compare form" onClick={()=>explain(true)}>
        <span>{start ? 'Same outfit · Starting build' : peak
          ? history.form.peak.total ? 'Peak · ' + dayLabel(peakDay) : 'Your first peak starts with training'
          : last ? rate + '% form · ' + dayLabel(last.performedAt) : 'How form works'}</span>
        <b>Compare ›</b>
      </button>
      {guide && <FormGuide history={history} hero={hero} region={key} rear={rear} flex={flex} close={()=>explain(false)} />}
    </div>
  );
}
function cycle(g: Target, d: number) {
  const keys = Object.keys(labels) as Target[];
  return keys[(keys.indexOf(g) + d + keys.length) % keys.length];
}
export function Records({ history, hero }: { history: History; hero: Hero }) {
  const [index, select] = useState(0);
  const entries = useMemo(() => {
    const marks = new Map<string, { value: number; unit: string; date: string; label: string }>();
    // The first lift sets a baseline. Only subsequent improvements earn a PB cue.
    for (const w of history.rows) {
      for (const set of w.exercises ?? []) {
        const id = set.exerciseId;
        const best = history.now.personalBests[id];
        if (best && set.loadKg === best && !marks.has(id)) {
          marks.set(id, {
            value: best,
            unit: 'kg',
            date: w.performedAt.slice(0, 10),
            label: getExercise(id)?.name ?? id,
          });
        }
      }
      const sport = sportOf(w);
      if (w.distanceKm && w.distanceKm > (marks.get(sport)?.value ?? 0)) {
        marks.set(sport, {
          value: w.distanceKm,
          unit: 'km',
          date: w.performedAt.slice(0, 10),
          label: 'Longest ' + sport.toLowerCase(),
        });
      }
    }
    return Array.from(marks, ([id, best]) => {
      const samples: number[] = [];
      for (const w of history.rows) {
        if (best.unit === 'km') {
          if (sportOf(w) === id && w.distanceKm) samples.push(w.distanceKm);
        } else {
          const loads = w.exercises?.filter(s => s.exerciseId === id).map(s => s.loadKg ?? 0);
          if (loads?.length) samples.push(Math.max(...loads));
        }
      }
      return { ...best, sessions: samples.length, first: samples[0], latest: samples.at(-1) };
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [history]);
  const mark = entries[index % entries.length];
  return (
    <div className="rb-stack rb-scores sig-records">
      <div className="sig-medal">
        <Picture
          studio
          look={hero.appearance}
          morph={history.current}
          motion
          action={mark ? 'proud' : 'wave'}
          label="Your athlete in the record room"
        />
        <div aria-live="polite">
          <small>
            <Insignia name="Trophy" />
            Recorded bests
          </small>
          <h3>{mark?.label ?? 'Your first mark'}</h3>
          {mark ? (
            <>
              <strong>
                {mark.value} {mark.unit}
              </strong>
              <p>{dayLabel(mark.date)}</p>
            </>
          ) : (
            <p>Record a lift or distance to put it here.</p>
          )}
        </div>
      </div>
      {entries.length > 1 ? (
        <div className="rb-choice rb-cycle">
          <button
            aria-label="Previous best"
            onClick={() => select((index + entries.length - 1) % entries.length)}
          >
            ‹
          </button>
          <div>
            {index + 1} / {entries.length} records
          </div>
          <button aria-label="Next best" onClick={() => select((index + 1) % entries.length)}>
            ›
          </button>
        </div>
      ) : null}
      <div className="rb-impact">
        {mark && mark.sessions > 1 ? (
          <>
            <small>{mark.unit === 'km' ? 'Distance per session' : 'Heaviest set per session'}</small>
            <div className="form-record">
              {['First','Latest','Best'].map((name,i) => (
                <div key={name}>{name}<b>{[mark.first,mark.latest,mark.value][i]} {mark.unit}</b></div>
              ))}
            </div>
            <p>Recorded results stay the same when form changes.</p>
          </>
        ) : mark ? (
          <>
            <small>Starting mark</small>
            <p>Your first result is saved. Log this activity again to compare your first, latest and best results.</p>
          </>
        ) : (
          <>
            <small>In your journal</small>
            <h3>{history.rows.length} sessions · {Math.round(history.now.totals.minutes)} min</h3>
            <p>Start a gym workout for weights or add a distance to your run.</p>
          </>
        )}
      </div>
    </div>
  );
}
export function Scores({ history }: { history: History }) {
  const [selected, pick] = useState(() =>
    history.latest
      ? ['Strength', 'Speed', 'Endurance', 'Skill'].indexOf(contribution[sportOf(history.latest)])
      : 0
  );
  const scores = useMemo(() => training(history.rows, history.now), [history]);
  const current = scores[selected];
  const latest = history.rows.findLast((w) => contribution[sportOf(w)] === current.name);
  const credit = history.now.rewards.find((r) => r.workoutId === latest?.id);
  const [record, next] = useState(0);
  const lifts = Object.entries(history.now.personalBests).sort((a, b) => b[1] - a[1]);
  const longest = history.rows.filter((w) => w.distanceKm).sort((a, b) => b.distanceKm! - a.distanceKm!)[0];
  return (
    <div className="rb-stack rb-scores">
      <div className="rb-scoregrid">
        {scores.map(({ name, score }, i) => (
          <button key={name} onClick={() => pick(i)} aria-pressed={selected === i}>
            <span>{name}</span>
            <b>
              <Insignia name={name} />
              {score}
            </b>
            <Meter value={score / (score + 120)} />
          </button>
        ))}
      </div>
      <div className="rb-impact" role="status">
        <small>
          {current.count} SESSION{current.count === 1 ? '' : 'S'} ·{' '}
          {latest ? sportOf(latest) + ' +' + Math.round(credit?.effort ?? 0) + ' LAST' : 'NO POINTS YET'}
        </small>
        <p>
          {(credit && reason(credit)) ||
            current.sports.join(' · ') ||
            ['Strength or bodyweight', 'Sprint practice', 'Run, walk, cycle or swim', 'Sport or mobility'][
              selected
            ]}
        </p>
      </div>
      <p>
        Game points reflect practice time and effort after daily and weekly limits. Check History for each
        session.
      </p>
      <div>
        <small>
          <Insignia name="Trophy" /> RECORDED BESTS
        </small>
        {lifts.length > 0 && (
          <button onClick={() => next(record + 1)}>
            {(record % lifts.length) + 1}/{lifts.length} ·{' '}
            {getExercise(lifts[record % lifts.length][0])?.name ?? lifts[record % lifts.length][0]} ·{' '}
            {lifts[record % lifts.length][1]} kg {lifts.length > 1 ? '›' : ''}
          </button>
        )}
        {longest && (
          <p>
            Longest · {sportOf(longest)} · {longest.distanceKm} km
          </p>
        )}
        {!longest && !lifts.length && <p>Log distance or Gym sets to see bests.</p>}
      </div>
    </div>
  );
}

// A thumbnail is a current-outfit illustration. Only the full replay rebuilds the ledger prefix.
function Postcard({
  workout,
  look,
  history,
}: {
  workout: History['rows'][number];
  look: Hero['appearance'];
  history: History;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    const move = montageOf(workout)[0] ?? moves[sportOf(workout)];
    g.save();
    g.translate(-36, 0);
    landscape(g, 0, true);
    g.translate(80, 44);
    portrait(g, look, history.current, move, move === 'shoot' ? 10 : 14);
    g.restore();
  }, [history, look, workout]);
  return <canvas ref={ref} width="168" height="164" aria-hidden="true" />;
}
export function Journey({
  reel,
  replay,
  history,
  today,
  open,
  look,
  cadence,
  setCadence,
}: {
  reel: ReturnType<typeof highlights>;
  replay: (index: number) => void;
  look: Hero['appearance'];
  cadence: number;
  setCadence?: (n: number) => void;
  history: History;
  today: string;
  open: () => void;
}) {
  const { latest, rows, now } = history;
  const [offset, page] = useState(0);
  const [recap, toggle] = useState(false);
  const days = now.totals.activeDays;
  const [item, choose] = useState(Math.max(0, milestones.filter(([n]) => n <= days).length - 1));
  const [target, title, prize] = milestones[item];
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.parse(today.slice(0, 10) + 'T12:00Z') - (6 - i) * 86400000);
    const n = rows.filter((w) => w.performedAt.startsWith(date.toISOString().slice(0, 10))).length;
    return { date: date.toISOString().slice(0, 10), label: 'SMTWTFS'[date.getUTCDay()], n };
  });
  const sessions = week.reduce((s, d) => s + d.n, 0);
  const weekStart = week[0].date;
  const prior = useMemo(
    () => (recap ? timeline(rows.filter((w) => w.performedAt.slice(0, 10) < weekStart),new Date(Date.parse(weekStart)-86400000).toISOString()).current : null),
    [recap, rows, weekStart]
  );
  if (prior) {
    const recent = rows.filter((w) => week.some((d) => w.performedAt.startsWith(d.date)));
    const credits = new Map(now.rewards.map((r) => [r.workoutId, r]));
    const sports = new Map<string, number>(),
      parts = new Map<string, number>();
    let best = 0;
    for (const w of recent) {
      const r = credits.get(w.id);
      best += r?.personalBests.length ?? 0;
      sports.set(sportOf(w), (sports.get(sportOf(w)) ?? 0) + 1);
      for (const [k, pts] of Object.entries(history.regions.get(w.id) ?? {})) {
        if (pts > 0) parts.set(k, (parts.get(k) ?? 0) + pts);
      }
    }
    const top = (map: Map<string, number>) =>
      Array.from(map)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    return (
      <div className="rb-stack rb-seven">
        <small>
          LAST 7 DAYS · {sessions} SESSION{sessions === 1 ? '' : 'S'} · {best} LIFT BEST
          {best === 1 ? '' : 'S'}
        </small>
        <div className="rb-weekart">
          {[prior, history.current].map((s, i) => (
            <div key={i}>
              <Picture
                studio
                look={look}
                morph={s}
                label={i ? 'Today' : 'Before this week'}
                motion={false}
              />
              <small>{i ? 'TODAY' : 'BEFORE'}</small>
            </div>
          ))}
        </div>
        <div>
          <strong>
            {top(sports)
              .map(([s, n]) => s + ' ×' + n)
              .join(' · ') || 'A quiet week'}
          </strong>
          <p>
            {top(parts)
              .map(([k]) => labels[k as Target])
              .join(' · ') || 'Rest is part of training.'}
          </p>
        </div>
        <div className="rb-choice">
          <button disabled={!setCadence} onClick={() => setCadence?.((cadence + 1) % 8)}>
            {cadence
              ? week.filter((d) => d.n).length + ' / ' + cadence + ' days · Change'
              : 'Set weekly goal'}
          </button>
          <button onClick={() => toggle(false)}>Overview</button>
        </div>
      </div>
    );
  }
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
            <span key={i} data-active={n > 0} title={dayLabel(week[i].date)}>
              {label}
              <b>{n || '·'}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="rb-choice">
        <button onClick={() => toggle(true)}>Weekly recap</button>
        <button onClick={open}>Full history</button>
      </div>

      <section className="story">
        <h3>Memories</h3>
        {reel.length === 0 && (
          <div className="first-story">
            <Insignia name="Reel" />
            <p>Your first workout will start your story here.</p>
          </div>
        )}
        {reel.slice(offset, offset + 3).map(({ workout: w, titles }, i) => (
          <button
            className="moment"
            key={w.id}
            onClick={() => replay(offset + i)}
            aria-label={'Play ' + titles[0]}
          >
            <div className="postcard">
              <Postcard workout={w} look={look} history={history} />
            </div>
            <span>
              <b>{titles[0]}</b>
              <time>
                {dayLabel(w.performedAt)} · {w.durationMin} min
              </time>
            </span>
            <span className="play-mark" aria-hidden="true">
              <svg width="30" height="30" viewBox="0 0 30 30">
                <circle cx="15" cy="15" r="14" fill="#ffae68" />
                <path d="M12 9L21 15L12 21Z" fill="#101a2b" />
              </svg>
            </span>
          </button>
        ))}
        {reel.length > 3 && (
          <div className="rb-choice">
            <button disabled={offset === 0} onClick={() => page(offset - 3)}>
              Newer
            </button>
            <button disabled={offset + 3 >= reel.length} onClick={() => page(offset + 3)}>
              Older
            </button>
          </div>
        )}
      </section>
      <details className="collection">
        <summary>
          <Insignia name="Trophy" /> Achievements · {days} active {days === 1 ? 'day' : 'days'}
        </summary>
        <div>
          <small>Days active</small>
          <div className="rb-choice">
            {milestones.map(([n], i) => (
              <button
                key={n}
                aria-pressed={item === i}
                className={days >= n ? 'earned' : ''}
                onClick={() => choose(i)}
              >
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
          <small>Favourite activities</small>
          <p>
            {activities
              .slice(0, 3)
              .map(([s, n]) => s + ' ×' + n)
              .join(' · ') || 'Your first workout starts the collection.'}
          </p>
        </div>

        {latest && (
          <p>
            Latest · {sportOf(latest)} · {dayLabel(latest.performedAt)}
          </p>
        )}
      </details>
    </div>
  );
}
