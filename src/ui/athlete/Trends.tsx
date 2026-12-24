import { Pennant } from './GoalBook';
import { measureFor, sameMeasure } from './goalProgress';
import type { Measure } from '../../core/workouts/goals';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { HeroAppearance, Morphology, Workout } from '../../core/types';
import { dayLabel } from './memories';
import { Insignia } from './Insignia';
import { Picture, download } from './Picture';
import { landscape } from '../../render/athlete/landscape';
import { portrait } from '../../render/athlete/portrait';
import { detail, lastMonth, plot, records, results, type RecordSeries } from './recordSeries';
import './trends.css';

type Athlete = { look: HeroAppearance; morph: Morphology };
type Points = ReturnType<typeof results>;
const metric = {
  kg: 'Top weight',
  km: 'Distance',
  reps: 'Total reps',
  s: 'Total seconds',
  m: 'Total metres',
};

function Viewfinder() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    landscape(ref.current!.getContext('2d')!, 0);
  }, []);
  return <canvas width={240} height={170} aria-hidden ref={ref} />;
}

function poster({ look, morph }: Athlete, title: string, measure: string, unit: string, samples: Points) {
  const card = document.createElement('canvas');
  card.width = 1080;
  card.height = 1350;
  const g = card.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const bg = document.createElement('canvas');
  bg.width = 240;
  bg.height = 170;
  landscape(bg.getContext('2d')!, 0);
  g.drawImage(bg, -60, -40, 1200, 850);
  const shade = g.createLinearGradient(0, 500, 0, 800);
  shade.addColorStop(0, '#09132700');
  shade.addColorStop(1, '#091327');
  g.fillStyle = shade;
  g.fillRect(0, 500, 1080, 850);
  const mint = '#83efd8',
    gold = '#ffab64',
    cream = '#fff5df';
  function word(
    t: string,
    x: number,
    y: number,
    size: number,
    color = cream,
    align: CanvasTextAlign = 'left',
    max = 940
  ) {
    g.fillStyle = color;
    g.font = 'italic 900 ' + size + 'px "Alegreya Sans", sans-serif';
    g.textAlign = align;
    g.fillText(t, x, y, max);
  }
  word('REPBOUND', 64, 93, 62);
  word('GROW THROUGH SWEAT', 1016, 88, 34, gold, 'right');
  g.save();
  g.translate(300, 122);
  g.scale(6, 6);
  portrait(g, look, morph, 'proud', 1, false, false, 3);
  g.restore();
  const { best, points } = plot(samples);
  word(title, 64, 839, 86);
  word(
    measure + '   /   ' + samples.length + ' session' + (samples.length === 1 ? '' : 's'),
    64,
    907,
    43,
    mint
  );
  g.strokeStyle = '#32435a';
  g.lineWidth = 3;
  for (const y of [974, 1050, 1126]) {
    g.beginPath();
    g.moveTo(70, y);
    g.lineTo(1010, y);
    g.stroke();
  }
  const xy = points.map((p) => ({ x: 70 + 940 * p.x, y: 974 + 152 * p.y }));
  g.strokeStyle = mint;
  g.lineWidth = 9;
  g.lineJoin = 'round';
  g.beginPath();
  for (const p of xy) g.lineTo(p.x, p.y);
  g.stroke();
  for (const [i, p] of xy.entries()) {
    if (xy.length > 45 && i > 0 && i < xy.length - 1 && samples[i] !== best) continue;
    g.fillStyle = samples[i] === best ? gold : cream;
    g.beginPath();
    g.arc(p.x, p.y, 12, 0, 2 * Math.PI);
    g.fill();
  }
  for (const [i, s] of [samples[0], best, samples.at(-1)!].entries()) {
    const x = 70 + i * 470,
      align = (['left', 'center', 'right'] as const)[i];
    word(['First', 'Best', 'Latest'][i], x, 1215, 35, i === 1 ? gold : mint, align);
    word(s.value + ' ' + unit, x, 1289, 69, cream, align, 300);
  }
  card.toBlob((blob) => {
    if (blob) download(blob, 'Repbound-progress.png');
  });
}

function Chart({
  samples,
  unit,
  choose,
}: {
  samples: Points;
  unit: RecordSeries['unit'];
  choose: (load: number) => void;
}) {
  const [picked, pick] = useState<number>();
  const index = Math.min(picked ?? Infinity, samples.length - 1);
  const sample = samples[index],
    prev = samples[index - 1];
  const id = useId();
  const { best, points, low } = useMemo(() => plot(samples), [samples]);
  const x = (i: number) => 10 + points[i].x * 300;
  const y = (i: number) => 10 + points[i].y * 64;
  const line = points.map((_, i) => x(i) + ',' + y(i)).join(' ');
  const desc = detail(sample, unit);
  const change = prev ? +(sample.value - prev.value).toFixed(3) : 0;
  const label = dayLabel(sample.day) + ' · ' + sample.value + ' ' + unit;
  if (samples.length === 1)
    return (
      <div className="trace-first">
        <b>{label}</b>
        {desc && <strong>{desc}</strong>}
        <span>One session here. Your next result will start a comparison.</span>
      </div>
    );
  return (
    <div className="trace-graph">
      <div className="trace-readout" aria-live="polite">
        <span>{dayLabel(sample.day)}</span>
        <b>
          {sample.value} {unit}
          {prev && <em> {change === 0 ? 'Unchanged' : (change > 0 ? '+' : '') + change + ' vs prior'}</em>}
        </b>
      </div>
      <div className="trace-row">
        <div className="trace-scale" aria-hidden>
          {best.value === low ? (
            low
          ) : (
            <>
              <span>{best.value}</span>
              <span>{low}</span>
            </>
          )}
        </div>
        <div className="trace-plot">
          <svg viewBox="0 0 320 84" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id={id} x2="0" y2="1">
                <stop stopColor="#53edc7" stopOpacity=".36" />
                <stop offset="1" stopColor="#53edc7" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M10 10H310 M10 42H310 M10 74H310" stroke="#354866" strokeDasharray="3 4" />
            <polygon points={'10,84 ' + line + ' 310,84'} fill={'url(#' + id + ')'} />
            <polyline
              fill="none"
              points={line}
              stroke="#76e9d1"
              strokeWidth="2.6"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {points.length <= 36 &&
              points.map((_, i) => <circle key={i} cx={x(i)} cy={y(i)} r="3" fill="#c9fff1" />)}
            <path d={'M' + x(index) + ' 0V84'} stroke="#ffb55f" strokeWidth="1.5" />
          </svg>
          <i style={{ left: x(index) / 3.2 + '%', top: y(index) / 0.84 + '%' }} />

          <input
            type="range"
            aria-label="Explore sessions"
            aria-valuetext={label + ' ' + desc}
            min="0"
            max={samples.length - 1}
            value={index}
            onChange={(e) => {
              const i = +e.currentTarget.value;
              pick(i);
              if (unit === 'kg') choose(samples[i].value);
            }}
          />
        </div>
      </div>
      <div className="trace-small">
        <span>
          ↔ {index + 1} / {samples.length}
        </span>
        <span>{desc || 'Slide to compare'}</span>
      </div>
      <div className="trace-stats">
        {[samples[0], samples.at(-1)!, best].map((s, i) => (
          <div key={i}>
            {['First', 'Latest', 'Best'][i]}
            <strong>
              {s.value} {unit}
            </strong>
          </div>
        ))}
      </div>
      <span className="trace-alt">
        Range {low} to {best.value} {unit}. Changes are from the previous plotted session.
      </span>
    </div>
  );
}

function Trend({
  series,
  today,
  athlete,
  load,
  goal,
  setGoal,
}: {
  goal?: import('../../core/workouts/goals').Milestone;
  setGoal?: (measure: Measure) => void;
  series: RecordSeries;
  today: string;
  athlete?: Athlete;
  load?: number;
}) {
  const [weight, choose] = useState(load || series.samples.at(-1)!.value);
  const [compare, toggle] = useState(!!load && series.unit === 'kg');
  const [month, limit] = useState(false);
  const matched = useMemo(() => results(series, compare ? weight : undefined), [series, weight, compare]);
  // A correction in another tab can remove the selected load.
  const atWeight = compare && matched.length > 0;
  const all = atWeight ? matched : series.samples;
  const recent = useMemo(() => lastMonth(all, today), [all, today]);
  const samples = month && recent.length ? recent : all;
  const unit = atWeight ? 'reps' : series.unit;
  const measure = atWeight ? 'Reps at ' + weight + ' kg' : metric[unit];
  const best = samples.reduce((a, b) => (a.value >= b.value ? a : b));
  const older = useMemo(
    () => lastMonth(series.samples, today).length < series.samples.length,
    [series, today]
  );
  const showMonth = month && recent.length > 0;
  const focus = measureFor(series, atWeight ? weight : undefined);
  const tracked = goal && sameMeasure(goal, focus);
  return (
    <>
      {athlete && (
        <div className="trace-hero">
          <Viewfinder />
          <Picture studio {...athlete} motion action="proud" label="Your athlete today" />
          <div>
            <small>
              <Insignia name="Trophy" />
              {samples.length === 1 ? 'Starting mark' : showMonth ? '30-day best' : 'All-time best'}
            </small>
            <strong>
              {best.value} {unit}
            </strong>
            <span>{dayLabel(best.day)}</span>
          </div>
        </div>
      )}
      <div className="trace-tabs">
        {series.unit === 'kg' ? (
          <>
            <button
              aria-pressed={!atWeight}
              onClick={() => {
                if (compare) {
                  choose(series.samples.at(-1)!.value);
                  toggle(false);
                }
              }}
            >
              Top weight
            </button>
            <button
              aria-pressed={atWeight}
              onClick={() => {
                if (!matched.length) choose(series.samples.at(-1)!.value);
                toggle(true);
              }}
            >
              Reps at {matched.length ? weight : series.samples.at(-1)!.value} kg
            </button>
          </>
        ) : (
          <b>{measure}</b>
        )}
        {older && (
          <button
            aria-label="Last 30 days"
            aria-pressed={showMonth}
            disabled={!recent.length}
            onClick={() => {
              if (!compare) choose(series.samples.at(-1)!.value);
              limit(!month);
            }}
          >
            30 days
          </button>
        )}
      </div>
      <Chart
        choose={(amount) => {
          toggle(false);
          choose(amount);
        }}
        key={measure + ':' + month}
        samples={samples}
        unit={unit}
      />
      {athlete && (
        <div className="aim-actions">
          {setGoal && (
            <button aria-label={tracked ? 'Edit personal goal' : 'Set goal'} onClick={() => setGoal(focus)}>
              <Pennant done={tracked && all.some((s) => s.value >= goal.target)} />
              {tracked ? goal.target + ' ' + goal.unit : 'Set goal'}
            </button>
          )}
          {samples.length > 1 && (
            <button
              className="trace-save"
              onClick={() =>
                poster(athlete, series.label, measure + (showMonth ? ' · 30 days' : ''), unit, samples)
              }
            >
              ↓ Save progress card
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function Records({
  rows,
  today,
  athlete,
  exercise,
  load,
  goal,
  setGoal,
}: {
  goal?: import('../../core/workouts/goals').Milestone;
  setGoal?: (measure: Measure) => void;
  rows: Workout[];
  today: string;
  athlete?: Athlete;
  exercise?: string;
  load?: number;
}) {
  const list = useMemo(() => records(rows, exercise), [rows, exercise]);
  const [index, select] = useState(() => {
    const i = list.findIndex(
      (s) =>
        load &&
        (s.unit === 'kg'
          ? s.samples.some((p) => p.lines.some((l) => l.load === load))
          : s.assistanceKg === load)
    );
    return Math.max(i, 0);
  });
  const series = list[index % list.length];
  if (!series)
    return (
      <div className="trace-empty">
        {athlete && <Picture studio {...athlete} motion action="wave" label="Your athlete" />}
        <h3>Your first mark</h3>
        <p>Log your first gym set or record a distance to start your chart.</p>
      </div>
    );
  return (
    <div className="trace">
      {list.length > 1 ? (
        <div className="trace-switch">
          <button aria-label="Previous best" onClick={() => select((index + list.length - 1) % list.length)}>
            ‹
          </button>
          <select
            aria-label="Activity record"
            value={index % list.length}
            onChange={(e) => select(+e.currentTarget.value)}
          >
            {list.map((entry, i) => (
              <option value={i} key={i}>
                {entry.label} · {entry.unit}
              </option>
            ))}
          </select>
          <button aria-label="Next best" onClick={() => select((index + 1) % list.length)}>
            ›
          </button>
        </div>
      ) : (
        <h3>{series.label}</h3>
      )}
      <Trend
        key={index + series.label + series.unit}
        goal={goal}
        setGoal={setGoal}
        series={series}
        today={today}
        athlete={athlete}
        load={series.samples.some((p) => p.lines.some((l) => l.load === load)) ? load : undefined}
      />
    </div>
  );
}
