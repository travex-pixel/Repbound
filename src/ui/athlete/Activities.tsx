import type { Plan } from './Splits';
import { useRef, useEffect, useState } from 'react';
import { choices, sportOf, type Sport } from './model';
import { ball, disk, weight, racket, stroke } from '../../render/athlete/actions';
import { paintTools } from '../../render/athlete/landscape';
import type { Workout } from '../../core/types';

export function Badge({ sport }: { sport: Sport }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current!.getContext('2d')!,
      { rect: r, poly: p } = paintTools(g);
    const white = '#fff1ce',
      t = '#74decf',
      a = '#ff9957',
      b = '#528bd3';
    g.clearRect(0, 0, 36, 32);
    switch (sport) {
      case 'Basketball':
        ball(g, 18, 16);
        break;
      case 'Strength':
        weight(g, 18, 16);
        break;
      case 'Sprints':
        p('#ff6a39', 18, 3, 30, 3, 21, 13, 29, 13, 9, 31, 14, 19, 7, 19);
        p('#ffe67f', 19, 4, 27, 4, 18, 15, 25, 15, 13, 25, 17, 16, 11, 16);
        r(white, 3, 9, 9, 2);
        r(a, 0, 14, 7, 2);
        break;
      case 'Golf':
        r(white, 12, 3, 2, 21);
        p('#ff7c5a', 14, 3, 29, 8, 14, 13);
        r(t, 4, 23, 27, 3);
        r('#447866', 7, 26, 21, 2);
        disk(g, white, 24, 20, 3);
        break;
      case 'Pickleball':
      case 'Badminton':
      case 'Racket sport':
        racket(g, [6, 29], [20, 12], sport === 'Pickleball');
        if (sport === 'Badminton') p(white, 24, 24, 33, 21, 33, 29);
        disk(g, sport === 'Badminton' ? white : '#ffe64a', 24, 25, 3);
        break;
      case 'Cycling':
        for (const x of [9, 27]) {
          disk(g, t, x, 20, 8);
          disk(g, '#19273c', x, 20, 6);
        }
        stroke(g, a, [9, 20], [15, 12], 2);
        stroke(g, a, [9, 20], [18, 20], 2);
        stroke(g, a, [18, 20], [23, 11], 2);
        stroke(g, a, [14, 12], [24, 12], 2);
        stroke(g, white, [27, 20], [22, 6], 2);
        stroke(g, a, [18, 20], [13, 8], 2);
        r(white, 9, 7, 8, 2);
        r(white, 22, 5, 6, 2);
        break;
      case 'Swim':
        for (const x of [10, 26]) {
          disk(g, white, x, 14, 7);
          disk(g, b, x, 14, 5);
          r(t, x - 4, 12, 5, 2);
        }
        r(white, 15, 12, 6, 2);
        for (let x = 1; x < 34; x++) r(t, x, 25 + 2 * Math.sin(x * 0.4), 1, 2);
        break;
      case 'Mobility':
      case 'Bodyweight':
      case 'Other sport': {
        const k = sport === 'Mobility' ? 0 : sport === 'Bodyweight' ? 1 : 2;
        const c = [t, a, white][k];
        disk(g, c, 18, 6, 4);
        r(c, 16, 11, 5, 10);
        for (const x of [-1, 1]) {
          stroke(g, c, [18, 13], [18 + x * 12, [4, 14, 17][k] + x * 3], 3);
          stroke(g, c, [18, 19], [18 + x * 9, k === 0 ? 23 : 29], 4);
        }
        if (!k) r(b, 4, 28, 29, 2);
        if (k === 2) disk(g, a, 29, 9, 4);
        break;
      }
      default:
        p(sport === 'Run' ? a : t, 5, 10, 12, 13, 20, 8, 24, 15, 33, 20, 32, 24, 4, 24);
        r(white, 4, 23, 29, 3);
        r(b, 8, 16, 8, 3);
        r(white, 18, 14, 6, 2);
        r(white, 20, 17, 6, 2);
    }
  }, [sport]);
  return <canvas aria-hidden="true" width={36} height={32} ref={ref} />;
}
const list: Sport[] = [
  'Strength',
  'Run',
  'Basketball',
  'Sprints',
  'Pickleball',
  'Cycling',
  'Swim',
  'Mobility',
  'Walk',
];
const catalogue = [...list, ...choices.filter((s) => !list.includes(s))];
export function Activities({
  plans,
  load,
  favourites,
  gym,
  resume,
  rows,
  pick,
  repeat,
}: {
  plans: Plan[];
  load: (p: Plan) => void;
  favourites: Sport[];
  gym: () => void;
  resume: boolean;
  rows: Workout[];
  pick: (s: Sport) => void;
  repeat: (w: Workout) => void;
}) {
  const [filter, set] = useState('All');
  const [page, turn] = useState(0);
  const latest = rows.at(-1);
  const sorted = [...plans].sort((a, b) => Number(!!b.star) - Number(!!a.star));
  const [index, cycle] = useState(0);
  const picked = sorted[index % sorted.length];
  const recent = [...new Set([...rows].reverse().map(sportOf))];
  const options =
    filter === 'Favourites'
      ? favourites
      : filter === 'Recent'
        ? recent
        : filter === 'Sports'
          ? catalogue.filter((x) =>
              ['Basketball', 'Badminton', 'Golf', 'Pickleball', 'Other sport', 'Racket sport'].includes(x)
            )
          : catalogue;
  return (
    <div className="rb-stack rb-picker">
      <button
        className="rb-gym-launch"
        aria-label={resume ? 'Resume workout' : 'Start a gym workout'}
        onClick={gym}
      >
        {resume ? 'Resume workout' : 'Start a gym workout'} <span>Sets & routines ›</span>
      </button>
      <h2>Log an activity</h2>
      <div className="rb-choice rb-tabs">
        {['All', 'Recent', 'Favourites', 'Sports'].map((x) => (
          <button
            key={x}
            aria-pressed={filter === x}
            onClick={() => {
              set(x);
              turn(0);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      {options.length === 0 && (
        <p>
          {filter === 'Favourites'
            ? 'Tap ☆ beside an activity to pin it here.'
            : 'Your recent activities will appear here.'}
        </p>
      )}
      <div className="rb-tiles">
        {options.slice(page * 9, page * 9 + 9).map((sport) => (
          <button data-sfx="equip" aria-label={sport} key={sport} onClick={() => pick(sport)}>
            <Badge sport={sport} />
            {sport}
            {recent.includes(sport) && (
              <span className="last-duration">
                {rows.findLast((w) => sportOf(w) === sport)?.durationMin}m
              </span>
            )}
          </button>
        ))}
      </div>
      {options.length > 9 && (
        <div className="rb-choice">
          <button disabled={!page} onClick={() => turn(0)}>
            ‹ Previous
          </button>
          <small>{page + 1} / 2</small>
          <button disabled={!!page} onClick={() => turn(1)}>
            More ›
          </button>
        </div>
      )}
      {picked ? (
        <div className="rb-choice">
          <button className="train-repeat" onClick={() => load(picked)}>
            {picked.name} · {picked.minutes} min
          </button>
          {plans.length > 1 && (
            <button aria-label="Next split" onClick={() => cycle(index + 1)}>
              ›
            </button>
          )}
        </div>
      ) : (
        latest?.source.kind === 'manual' && (
          <button className="train-repeat" onClick={() => repeat(latest)}>
            Repeat {sportOf(latest)} · {latest.durationMin} min
          </button>
        )
      )}
    </div>
  );
}
