import { useMemo, useState, useCallback } from 'react';
import type { HeroAppearance } from '../../core/types';
import { computeProgress } from '../../core/progression';
import { dayLabel, type History, type highlights } from './memories';
import { focus, sportOf } from './model';
import { Stage } from './Stage';
import { moves } from './director';
import { Insignia } from './Insignia';
import { montageOf } from './Reward';
import { Badge } from './Activities';
import { labels } from './Regions';
import type { Target } from '../../core/types';
import { play } from '../hooks';

export function Memories({
  initial,
  history,
  reel,
  look,
  motion,
  fixed,
  inspect,
}: {
  initial: number;
  history: History;
  reel: ReturnType<typeof highlights>;
  look: HeroAppearance;
  motion: boolean;
  fixed: boolean;
  inspect: () => void;
}) {
  const [position, choose] = useState(initial);
  const [take, replay] = useState(0);
  const [paused, pause] = useState(false);
  const finish = useCallback(() => pause(true), []);
  const pos = Math.min(position, reel.length - 1);
  const { workout: w, index, titles } = reel[pos];
  const morph = useMemo(
    () => computeProgress(history.rows.slice(0, fixed ? 0 : index + 1)).morphology,
    [history, fixed, index]
  );
  const montage = useMemo(() => montageOf(w), [w]);
  const sport = sportOf(w);
  const parts = focus(w).split(' + ').filter(Boolean) as Target[];
  function start(i: number) {
    choose(i);
    replay((n) => n + 1);
    pause(false);
    play('equip');
  }
  return (
    <div className="rb-stack reel">
      <div className="rb-choice rb-cycle">
        {reel.length > 1 && (
          <button disabled={pos === reel.length - 1} aria-label="Older memory" onClick={() => start(pos + 1)}>
            ‹
          </button>
        )}
        <div>
          <small>
            MEMORY {reel.length - pos} / {reel.length}
          </small>
          <h2>{dayLabel(w.performedAt)}</h2>
        </div>
        {reel.length > 1 && (
          <button disabled={pos === 0} aria-label="Newer memory" onClick={() => start(pos - 1)}>
            ›
          </button>
        )}
      </div>
      <div className="film">
        <Stage
          key={w.id + ':' + take}
          kind="reward"
          montage={montage}
          focus={focus(w)}
          move={moves[sport]}
          look={look}
          morph={morph}
          motion={motion && !paused}
          onEnd={finish}
        />
        <div className="film-caption" aria-live="polite">
          <Badge sport={sport} />
          <div>
            <small>
              {sport} · {w.durationMin} min
            </small>
            {titles.map((title, i) => (
              <h3 key={i}>{title}</h3>
            ))}
          </div>
        </div>
      </div>
      <div className="rb-caption">
        {parts.map((k) => labels[k]).join(' · ')}
        <details>
          <summary>About this replay</summary>Wearing your current outfit.{' '}
          {fixed
            ? 'Showing your starting build.'
            : 'Recreated up to this session using today’s training rules.'}
        </details>
      </div>
      <div className="rb-choice">
        {motion && (
          <button onClick={() => (paused ? start(pos) : pause(true))}>
            <Insignia name="Reel" />
            {paused ? 'Replay' : 'End replay'}
          </button>
        )}
        <button onClick={inspect}>View my athlete</button>
      </div>
    </div>
  );
}
