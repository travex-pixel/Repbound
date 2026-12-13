import { useEffect, useMemo, useRef, useState } from 'react';
import type { Hero, Morphology } from '../../core/types';
import { computeProgress } from '../../core/progression';
import type { GameRuntime } from '../../state/boot';
import { landscape } from '../../render/athlete/landscape';
import { portrait } from '../../render/athlete/portrait';
import { Body, Scores } from './Progress';
import { download, Picture } from './Picture';
import { record, type timeline } from './model';

function drawCard(
  canvas: HTMLCanvasElement,
  hero: Hero,
  before: Morphology,
  today: Morphology,
  title: string,
  count: number | null
) {
  const scratch = document.createElement('canvas');
  scratch.width = 240;
  scratch.height = 170;
  const ctx = scratch.getContext('2d')!;
  landscape(ctx);
  for (const [i, m] of [before, today].entries()) {
    ctx.save();
    ctx.translate(i ? 136 : 24, 45);
    ctx.fillStyle = '#352a40';
    ctx.fillRect(16, 102, 48, 5);
    portrait(ctx, hero.appearance, m);
    ctx.restore();
  }
  const out = canvas.getContext('2d')!;
  out.imageSmoothingEnabled = false;
  out.fillStyle = '#101a2c';
  out.fillRect(0, 0, 960, 1080);
  out.drawImage(scratch, 0, 156, 960, 680);
  out.textAlign = 'center';
  out.fillStyle = '#ffab62';
  out.font = 'bold 56px sans-serif';
  out.fillText('REPBOUND', 480, 100);
  out.fillStyle = '#fff4db';
  out.font = 'bold 36px sans-serif';
  out.fillText(title, 256, 900);
  out.fillText('TODAY', 704, 900);
  out.fillStyle = '#b1c5d2';
  out.font = '32px sans-serif';
  out.fillText(
    count === null ? 'My training journey' : count + ' logged workout' + (count === 1 ? '' : 's'),
    480,
    980
  );
  out.font = '25px sans-serif';
  out.fillText('repbound.vercel.app/athlete', 480, 1036);
}

interface Props {
  rt: GameRuntime;
  history: ReturnType<typeof timeline>;
  hero: Hero;
}
export function Mirror({
  statsFirst,
  wardrobe,
  ...props
}: Props & { statsFirst: boolean; wardrobe?: () => void }) {
  const [page, select] = useState(statsFirst ? 'Stats' : 'Physique');
  return (
    <>
      <div className="rb-choice rb-tabs">
        {['Physique', 'Stats', 'Timeline', 'Records', ...(wardrobe ? ['Outfit'] : [])].map((x) => (
          <button
            key={x}
            onClick={() => (x === 'Outfit' ? wardrobe?.() : select(x))}
            aria-pressed={page === x}
          >
            {x}
          </button>
        ))}
      </div>
      {page === 'Physique' ? (
        <Body {...props} />
      ) : page === 'Stats' || page === 'Records' ? (
        <Scores records={page === 'Records'} history={props.history} />
      ) : (
        <Timeline {...props} />
      )}
    </>
  );
}
function Timeline({ rt, history, hero }: Props) {
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);
  const [count, setCount] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);
  const before = useMemo(() => computeProgress(history.rows.slice(0, step)).morphology, [history, step]);
  const months = history.rows.map((w) => w.performedAt.slice(0, 7));
  const nextMonth = months.findIndex((m, i) => i >= step && i < months.length - 1 && months[i + 1] !== m);
  const title = step ? 'SESSION ' + step : 'START';
  const today = history.now.morphology;
  useEffect(() => {
    if (!show || !ref.current) return;
    let active = true;
    const canvas = ref.current;
    drawCard(canvas, hero, before, today, title, count ? history.now.totals.sessions : null);
    canvas.toBlob((blob) => {
      if (!active) return;
      if (!blob) setMessage('Could not make a PNG. Try again.');
      else setFile(new File([blob], 'repbound-journey.png', { type: 'image/png' }));
    });
    return () => {
      active = false;
    };
  }, [show, count, hero, before, today, title, history]);
  async function share() {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
      record(rt, 'share_exported');
      setMessage('Card passed to the share sheet.');
    } catch (e) {
      if ((e as Error).name !== 'AbortError')
        setMessage('Sharing unavailable here. Download your card instead.');
    }
  }
  return (
    <div className="rb-stack rb-timeline">
      {!show ? (
        <>
          <div className="rb-compare">
            {[before, today].map((m, i) => (
              <div key={i}>
                <Picture studio label={i ? 'Today' : title} look={hero.appearance} morph={m} motion={false} />
                <b>{i ? 'TODAY' : title}</b>
              </div>
            ))}
          </div>
          {history.moments.length > 1 && (
            <div>
              <p>
                {step
                  ? 'Session ' + step + ' · ' + history.rows[step - 1].performedAt.slice(0, 10)
                  : 'Before my first workout'}
              </p>
              {(nextMonth >= 0 || step > 0) && (
                <button onClick={() => setStep(nextMonth + 1)}>
                  {nextMonth >= 0 ? 'End of ' + months[nextMonth] : 'Reset comparison'}
                </button>
              )}
              <input
                type="range"
                aria-label="Earlier session"
                min={0}
                max={history.rows.length - 1}
                step={1}
                value={step}
                onChange={(e) => setStep(Number(e.target.value))}
              />
            </div>
          )}
          <p>Same pose and outfit. Your training redrawn with today’s rules.</p>
          {history.rows.length ? (
            <button
              className="rb-main"
              onClick={() => {
                setShow(true);
                record(rt, 'share_started');
              }}
            >
              Make journey card
            </button>
          ) : (
            <p>Your first workout starts your timeline.</p>
          )}
        </>
      ) : (
        <>
          <canvas className="rb-card" ref={ref} width={960} height={1080} aria-label="Journey card preview" />
          <label className="rb-check">
            <input
              type="checkbox"
              checked={count}
              onChange={(e) => {
                setFile(null);
                setCount(e.target.checked);
              }}
            />
            Include session count
          </label>
          <p>Only this image is shared. Your name and workout details stay private.</p>
          {file && navigator.canShare?.({ files: [file] }) && (
            <button className="rb-main" onClick={share}>
              Share image
            </button>
          )}
          <button
            disabled={!file}
            onClick={() => {
              if (file) {
                download(file, file.name);
                record(rt, 'share_exported');
                setMessage('PNG download requested.');
              }
            }}
          >
            Download PNG
          </button>
          {message && <p role="status">{message}</p>}
          <button
            onClick={() => {
              setShow(false);
              setFile(null);
              setMessage('');
            }}
          >
            Back to Mirror
          </button>
        </>
      )}
    </div>
  );
}
