import { useEffect, useMemo, useRef, useState } from 'react';
import type { Hero, Morphology, Target } from '../../core/types';
import type { GameRuntime } from '../../state/boot';
import { landscape } from '../../render/athlete/landscape';
import { portrait } from '../../render/athlete/portrait';
import { Records } from './Trends';
import { Body, Scores } from './Progress';
import { download, Picture } from './Picture';
import { record, timeline } from './model';

const poses = ['proud', 'wave', 'idle', 'smile'] as const;
const backgrounds = ['Lake', 'Stadium'] as const;

function drawCard(
  canvas: HTMLCanvasElement,
  hero: Hero,
  before: Morphology,
  today: Morphology,
  title: string,
  count: number | null,
  solo: boolean,
  pose: number,
  scene: number, poster: boolean, rear: boolean
) {
  const g = canvas.getContext('2d')!;
  canvas.width = solo && poster ? 1080 : 960;
  canvas.height = solo && poster ? 1920 : solo ? 960 : 1080;
  const h = canvas.height;
  const stamp = (text: string, y: number, size: number, color: string, x = 480) => {
    g.textAlign = 'center';
    g.fillStyle = color;
    g.font = '900 italic ' + size + 'px system-ui';
    g.fillText(text, x, y);
  };
  g.fillStyle = '#091321';
  g.fillRect(0, 0, 960, h);
  const art = document.createElement('canvas');
  art.width = 240;
  art.height = 170;
  const sky = art.getContext('2d')!;
  landscape(sky);
  if (scene) {
    // Night meet, seen from lane four.
    for (let i = 0; i < 10; i++) {
      sky.fillStyle = ['#16132e', '#201e43', '#282851', '#464172', '#72588e'][Math.min(4, i)];
      sky.fillRect(0, 17 * i, 240, 17);
    }
    for (let x = 0; x < 240; x++) {
      sky.fillStyle = '#1f2042';
      sky.fillRect(x, 58 + Math.floor(Math.sin((x * Math.PI) / 240) * 25), 1, 86);
      for (let i = 0; i < 5; i++) {
        sky.fillStyle = ['#ae76d0', '#e1a1a4', '#ffc367', '#69789c'][(i + x) % 4];
        sky.fillRect(x, ((x * 17 + i * 31) % 34) + 86, 1, 1);
      }
    }
    for (const x of [30, 209]) {
      sky.fillStyle = '#111934';
      sky.fillRect(x - 2, 24, 5, 70);
      sky.fillRect(x - 19, 21, 39, 22);
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) {
          sky.fillStyle = (i + j) % 2 ? '#ffc574' : '#fff3cf';
          sky.fillRect(x - 17 + i * 6, 24 + j * 6, 5, 4);
        }
    }
    sky.fillStyle = '#be5164';
    sky.fillRect(0, 121, 240, 52);
    sky.fillStyle = '#ffc183';
    for (const y of [122, 127, 135, 146, 161]) sky.fillRect(0, y, 240, 1);
  }
  g.imageSmoothingEnabled = false;
  if(solo && poster){
    g.fillStyle = '#0c172b';
    g.fillRect(0,0,1080,1920);
    g.drawImage(art,60,0,120,170,0,174,1080,1530);
    g.fillStyle='#0c172b';
    g.fillRect(0,1570,1080,350);
    g.fillStyle='#091120aa';
    g.fillRect(240,1484,600,28);
    g.save();
    g.translate(60,240);
    g.scale(12,12);
    portrait(g,hero.appearance,today,poses[pose],0,false,rear,4);
    g.restore();
    for(const y of [161,1570]) {
      g.fillStyle='#ff9957';g.fillRect(0,y,1080,12);
      g.fillStyle='#78e4d6';g.fillRect(0,y,286,12);
    }
    stamp('REPBOUND',124,108,'#fff2db',540);
    stamp('GROW THROUGH',1712,88,'#fff2db',540);
    stamp('SWEAT.',1834,142,'#ff9957',540);
    stamp(count===null?'MY ATHLETE':count+' TRAINING SESSION'+(count===1?'':'S'),1890,36,'#81e7db',540);
    return;
  }
  g.drawImage(art, 0, 116, 960, 680);
  g.fillStyle = '#0e1b30';
  g.fillRect(0, 792, 960, h - 792);
  for (let i = 0; i < 2; i++) {
    g.strokeStyle = i ? '#fff2d6' : '#ec9449';
    g.lineWidth = i ? 2 : 8;
    const edge = 14 + i * 12;
    g.strokeRect(edge, edge, 960 - 2 * edge, h - 2 * edge);
  }
  for (const x of [42, 790])
    for (let j = 0; j < 4; j++) {
      g.fillStyle = j % 2 ? '#ff9957' : '#fbca7c';
      for (let k = 0; k < 12; k++) g.fillRect(x + j * 28 + 24 - k * 2, 54 + 4 * k, 18, 4);
    }
  stamp('REPBOUND', 97, 70, '#fff2db');
  const frames = solo ? [today] : [before, today];
  frames.forEach((m, i) => {
    const x = solo ? 480 : i ? 708 : 252;
    const scale = solo ? 6 : 5;
    g.fillStyle = '#071027bc';
    g.fillRect(x - 162, 742, 324, 16);
    g.save();
    g.translate(x - 40 * scale, 750 - 105 * scale);
    g.scale(scale, scale);
    portrait(g, hero.appearance, m, solo ? poses[pose] : 'idle', 0, false, rear, 3);
    g.restore();
    stamp(solo ? 'MY ATHLETE' : i ? 'TODAY' : title, 862, 52, i || solo ? '#80dfce' : '#ffd095', x);
  });
  if (!solo) stamp('›', 600, 92, '#fff0c9');
  if (count !== null)
    stamp(count + (count === 1 ? ' SESSION' : ' SESSIONS'), solo ? 904 : 951, solo ? 28 : 44, '#ffab65');
  else if (!solo) stamp('YOUR TRAINING. YOUR ATHLETE.', 951, 37, '#ffab65');
  stamp('repbound.vercel.app/athlete', h - 50, solo ? 22 : 28, '#c8d9e6');
}

interface Props {
  initial?: Target;
  rt: GameRuntime;
  history: ReturnType<typeof timeline>;
  hero: Hero;
}
export function Mirror({ setGoal, tools, statsFirst, story, awards, ...props }: Props & { setGoal?:(measure:import('../../core/workouts/goals').Measure)=>void; tools?:React.ReactNode;awards: () => void; statsFirst: boolean; story: () => void }) {
  const [page, select] = useState(statsFirst ? 'Stats' : 'Athlete');
  const progress = page !== 'Athlete';
  return (
    <>
      <div className="rb-choice rb-tabs">
        <button aria-pressed={!progress} onClick={() => select('Athlete')}>
          Athlete
        </button>
        <button aria-pressed={progress} onClick={() => select('Stats')}>
          Progress
        </button>
        <button onClick={story}>History</button>
      </div>
      {progress && (
        <div className="rb-choice progress-nav">
          {['Stats', 'Timeline', 'Records'].map((x) => (
            <button key={x} onClick={() => select(x)} aria-pressed={page === x}>
              {x}
            </button>
          ))}
        </div>
      )}
      {page === 'Athlete' ? (
        <><Body {...props} awards={awards} records={() => select('Records')} />{tools}</>
      ) : page === 'Records' ? (
        <Records goal={props.rt.store.getState().save?.trainingGoals?.personal} setGoal={setGoal} rows={props.history.rows} today={props.rt.clock()} athlete={{ look: props.hero.appearance, morph: props.history.current }} />
      ) : page === 'Stats' ? (
        <Scores history={props.history} />
      ) : (
        <Timeline {...props} />
      )}
    </>
  );
}
function Timeline({ rt, history, hero }: Props) {
  const [pose, setPose] = useState(0),
    [scene, setScene] = useState(0);
  const [wipe, toggle] = useState(false);
  const [split, slide] = useState(50);
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);
  const [poster, setPoster] = useState(false), [rear, turn] = useState(false);
  const [solo, change] = useState(false);
  const [count, setCount] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const ref = useRef<HTMLCanvasElement>(null);
  const [monthAgo, setMonthAgo] = useState(false);
  const pastDate = new Date((history.form.current.day - 30) * 86400000).toISOString().slice(0,10);
  const before = useMemo(() => timeline(history.rows.slice(0, step),monthAgo ? pastDate : undefined).current, [history, step, pastDate, monthAgo]);
  const prior = history.rows.filter((r) => r.performedAt.slice(0,10) <= pastDate).length;
  const months = history.rows.map((w) => w.performedAt.slice(0, 7));
  const nextMonth = months.findIndex((m, i) => i >= step && i < months.length - 1 && months[i + 1] !== m);
  const title = monthAgo ? '30 DAYS AGO' : step ? 'SESSION ' + step : 'DAY 1';
  const today = history.current;
  useEffect(() => {
    if (!show || !ref.current) return;
    let active = true;
    const canvas = ref.current;
    drawCard(
      canvas,
      hero,
      before,
      today,
      title,
      count ? history.now.totals.sessions : null,
      solo,
      pose,
      scene, poster, rear
    );
    canvas.toBlob((blob) => {
      if (!active) return;
      if (!blob) setMessage('Could not make a PNG. Try again.');
      else setFile(new File([blob], 'repbound-journey.png', { type: 'image/png' }));
    });
    return () => {
      active = false;
    };
  }, [show, solo, poster, rear, pose, scene, count, hero, before, today, title, history]);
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
          {history.rows.length > 0 && (
            <div className="rb-choice compare-mode">
              <button aria-pressed={rear} onClick={()=>turn(!rear)}>{rear?'Front':'Rear'}</button>
              <button aria-pressed={!wipe} onClick={() => toggle(false)}>
                Side by side
              </button>
              <button aria-pressed={wipe} onClick={() => toggle(true)}>
                Slide to reveal
              </button>
            </div>
          )}
          {wipe ? (
            <div className="reveal-board">
              <Picture rear={rear} studio label="Today" look={hero.appearance} morph={today} motion={false} />
              <div style={{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }}>
                <Picture rear={rear} studio label={title} look={hero.appearance} morph={before} motion={false} />
              </div>
              <span className="wipe-line" style={{ left: split + '%' }} />
              <small>{title}</small>
              <small>TODAY</small>
              <input
                aria-label="Reveal starting appearance"
                type="range"
                min="0"
                max="100"
                value={split}
                onChange={(e) => slide(Number(e.target.value))}
              />
            </div>
          ) : (
            <div className="rb-compare">
              {[before, today].map((m, i) => (
                <div key={i}>
                  <Picture
                    studio rear={rear}
                    label={i ? 'Today' : title}
                    look={hero.appearance}
                    morph={m}
                    motion={false}
                  />
                  <b>{i ? 'TODAY' : title}</b>
                </div>
              ))}
            </div>
          )}
          {(history.moments.length > 1 || prior > 0) && (
            <div>
              <p>
                {monthAgo ? pastDate : step
                  ? 'Session ' + step + ' · ' + history.rows[step - 1].performedAt.slice(0, 10)
                  : 'Before my first workout'}
              </p>
              <div className="rb-choice">
                {prior > 0 && (
                  <button aria-pressed={monthAgo} onClick={() => { setStep(prior); setMonthAgo(true); }}>
                    30 days ago
                  </button>
                )}
                {(nextMonth >= 0 || step > 0) && (
                  <button onClick={() => { setStep(nextMonth + 1); setMonthAgo(false); }}>
                    {nextMonth >= 0 ? 'End of ' + months[nextMonth] : 'Reset comparison'}
                  </button>
                )}
              </div>
              <input
                type="range"
                aria-label="Earlier session"
                min={0}
                max={prior === history.rows.length ? prior : history.rows.length - 1}
                step={1}
                value={step}
                onChange={(e) => { setStep(Number(e.target.value)); setMonthAgo(false); }}
              />
            </div>
          )}
          <p>Same outfit and pose · Rebuilt with today’s rules</p>
          <button onClick={()=>{setShow(true);change(true);setPoster(true);setFile(null);}}>Pose studio</button>
          {history.rows.length ? (
            <button
              className="rb-main"
              onClick={() => {
                setShow(true);change(false);setPoster(false);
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
          <div className="rb-choice ar-format">
            {['Compare', 'Square','Portrait'].map((name, i) => (
              <button
                key={name}
                aria-pressed={i === (solo ? poster ? 2 : 1 : 0)}
                onClick={() => {
                  if (solo !== !!i || poster !== (i===2)) {setPoster(i===2);
                    setFile(null);
                    change(!!i);
                  }
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <canvas className="rb-card" style={poster?{height:"32dvh",objectFit:"contain",background:"none",border:"none"}:undefined} ref={ref} width={960} height={1080} aria-label="Journey card preview" />
          <div className="rb-choice">
            {solo && (
              <button
                onClick={() => {
                  setFile(null);
                  setPose((pose + 1) % poses.length);
                }}
              >
                Pose · {['Flex', 'Wave', 'Relax', 'Smile'][pose]}
              </button>
            )}
            <button
              onClick={() => {
                setFile(null);
                setScene(1 - scene);
              }}
            >
              Scene · {backgrounds[scene]}
            </button>
          {solo && <button onClick={()=>{turn(!rear);setFile(null)}}>View · {rear?'Rear':'Front'}</button>}

          </div>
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
            Back to Me
          </button>
        </>
      )}
    </div>
  );
}
