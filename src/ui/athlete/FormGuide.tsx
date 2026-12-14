import { useEffect, useRef, useState } from 'react';
import { dateOfForm, displayForm, FORM } from '../../core/character/form';
import { computeProgress } from '../../core/progression';
import type { Hero, Target } from '../../core/types';
import { type History, dayLabel } from './memories';
import { labels } from './Regions';
import { Picture } from './Picture';
import { Skylight } from './Skylight';

export function FormGuide({
  history,
  hero,
  region,
  rear,
  flex,
  close,
}: {
  history: History;
  hero: Hero;
  region: Target;
  rear: boolean;
  flex: boolean;
  close: () => void;
}) {
  const [split, setSplit] = useState(50);
  const [zoom, setZoom] = useState(false);
  const lower = ['quads', 'thighs', 'hamstrings', 'glutes', 'calves'].includes(region);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const { series, current, peak } = history.form;
  const first = series[0] ?? current;
  const peakDate = peak.total ? dayLabel(dateOfForm(peak)) : 'No training yet';
  const max = Math.max(0.001, ...series.map((p) => p.size[region]));
  const path = series
    .map((p) =>
      [
        4 + (312 * (p.day - first.day)) / Math.max(1, current.day - first.day),
        70 - (62 * p.size[region]) / max,
      ].join(',')
    )
    .join(' ');
  const present = current.rate[region];
  return (
    <dialog className="form-guide" ref={ref} onCancel={close} aria-label="Your form">
      <header>
        <h2>Your form</h2>
        <button onClick={close}>Close</button>
      </header>
      {zoom ? (
        <>
          <div className="form-lens" data-lower={lower}>
            <Skylight />
            {[history.peak, history.current].map((morph, i) => (
              <div
                key={i}
                className="lens-side"
                style={i ? { clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' } : {}}
              >
                <Picture
                  studio
                  label={i ? 'Today' : 'Peak'}
                  look={hero.appearance}
                  morph={morph}
                  motion={false}
                  rear={rear}
                  action={flex ? 'proud' : 'idle'}
                />
              </div>
            ))}
            <div className="lens-line" style={{ left: split + '%' }} />
            <span>Today</span>
            <span>Peak</span>
            <input
              type="range"
              aria-label="Reveal today over peak"
              value={split}
              onChange={(e) => setSplit(e.currentTarget.valueAsNumber)}
            />
          </div>
          <div className="rb-choice">
            <button onClick={() => setSplit(100)}>Today</button>
            <button onClick={() => setSplit(50)}>Split</button>
            <button onClick={() => setSplit(0)}>Peak</button>
          </div>
        </>
      ) : (
        <div className="form-lineup">
          <Skylight />
          {[computeProgress([]).morphology, history.current, history.peak].map((m, i) => {
            const name = ['Start', 'Current', 'Peak'][i];
            return (
              <div key={name}>
                <Picture
                  label={name}
                  look={hero.appearance}
                  morph={m}
                  studio
                  motion={false}
                  rear={rear}
                  action={flex ? 'proud' : 'idle'}
                />
                <b>{name}</b>
              </div>
            );
          })}
        </div>
      )}
      {!!peak.total && (
        <button className="lens-toggle" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
          {zoom ? 'Show all three' : 'Compare up close'}
        </button>
      )}
      <p className="form-stamp">Peak form · {peakDate}</p>
      {present > 0 && (
        <div className="form-curve">
          <div>
            <strong>{labels[region]} · development</strong>
            <b>{displayForm(present)}% form</b>
          </div>
          <svg
            viewBox="0 0 320 78"
            role="img"
            aria-label={labels[region] + ' visual development from first training day to today'}
          >
            <defs>
              <linearGradient id="form-glow" x2="0" y2="1">
                <stop stopColor="#6ef7d5" stopOpacity=".4" />
                <stop offset="1" stopColor="#63e2c0" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[8, 39, 70].map((y) => (
              <path key={y} d={'M4 ' + y + 'h312'} stroke="#47607a" strokeDasharray="3 4" />
            ))}
            {first.day !== current.day && (
              <polygon points={'4,76 ' + path + ' 316,76'} fill="url(#form-glow)" />
            )}
            <polyline points={path} fill="none" stroke="#79eacd" strokeLinejoin="round" strokeWidth="2.5" />
            <circle
              cx={first.day === current.day ? 4 : 316}
              cy={70 - (62 * current.size[region]) / max}
              r={4}
              fill="#ffe3ac"
            />
          </svg>
          <div>
            <span>{dayLabel(dateOfForm(first))}</span>
            <span>Today</span>
          </div>
        </div>
      )}
      <section>
        <h3>How your athlete changes</h3>
        <p>
          <b>Train a region</b> to build its shape. At 100% form you see all the development you’ve earned so
          far. You can still grow.
        </p>
        <p>
          <b>Take a break.</b> Each region holds for {FORM.grace} days after training, then fades{' '}
          {FORM.dailyLoss} points a day to a minimum of {FORM.floor}%.
        </p>
        <p>
          <b>Come back.</b> Credited training restores up to {FORM.dailyReturn} points per region each day.
          Small contributions restore less.
        </p>
        <p>
          <b>Peak</b> shows the day with the most combined development across your athlete, in your current
          outfit.
        </p>
        <p>
          These are game visuals. Your records and history stay intact. Repbound doesn’t measure muscle loss.
        </p>
      </section>
    </dialog>
  );
}
