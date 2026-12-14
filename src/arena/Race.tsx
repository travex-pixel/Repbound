import { useEffect, useRef, useState } from 'react';
import { Track } from './Track';
import { length, marks, canJump, gates, takeoff, windowMs, type Lane, type Room } from './sprint';
import { play } from '../ui/hooks';
export function Race({
  room,
  motion,
  jump,
  rematch,
  share,
  quit,
}: {
  room: Room;
  motion: boolean;
  jump?: () => void;
  rematch?: () => void;
  share?: (l: Lane) => void;
  quit: () => void;
}) {
  const [offset] = useState(() => performance.now() - room.now + room.start);
  const [now, tick] = useState(-3000);
  const [steps, stepsTo] = useState<number[]>([]);
  const mine = room.lanes.find((l) => l.id === room.self);
  const spectator = room.spectator;
  const lanes = room.lanes.map((l) => (l === mine && !jump ? { ...l, jumps: steps } : l));
  const player = lanes.find((l) => l.id === room.self);
  const done = now >= length && (!jump || room.now >= room.start + length);
  const controller = player && jump && lanes.length > 2;
  const sorted = [...lanes].sort(
    (a, b) => marks(b.jumps, b.runner.edge, now).score - marks(a.jumps, a.runner.edge, now).score
  );
  const verdict = (l: Lane) => marks(l.jumps, l.runner.edge, now);
  const result = player ? verdict(player) : undefined;
  const recent = player?.jumps.at(-1);
  const next = gates.findIndex((t) => t > now);
  const remaining = takeoff(next) - now;
  const cue =
    now < 0
      ? 'Get set'
      : recent !== undefined && now - recent < 760
        ? 'Airborne'
        : next < 0
          ? 'Finish'
          : Math.abs(remaining) <= windowMs(next, player?.runner.edge ?? 0)
            ? 'Jump now'
            : remaining < 0
              ? 'Hold'
              : 'Get ready';
  const tone = useRef('');
  useEffect(() => {
    const id = setInterval(
      () => {
        if (!document.hidden) tick(Math.min(length, performance.now() - offset));
      },
      motion ? 30 : 50
    );
    return () => clearInterval(id);
  }, [offset, motion]);
  useEffect(() => {
    const signal = done ? 'finish' : now < 0 ? String(Math.ceil(-now / 1000)) : String(next) + 'gate';
    if (signal !== tone.current) {
      tone.current = signal;
      if (done) play('victory');
      else if (now < 0) play('ui_tap');
      else if (result?.last)
        play(result.last === 'Clipped' ? 'rim' : result.last === 'Perfect' ? 'net' : 'dink');
    }
  }, [now, next, done, result?.last]);
  const stored = useRef(false);
  const key = 'repbound:sprint:v1:' + room.mode;
  const [best] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    if (done && result && !stored.current && result.score > best) {
      stored.current = true;
      try {
        localStorage.setItem(key, String(result.score));
      } catch {}
    }
  }, [done, result, best, key]);
  function tap(stamp: number) {
    if (!player || done) return;
    const t = Math.round(stamp - offset);
    if (!canJump(player.jumps, t)) return;
    if (jump) jump();
    else stepsTo((xs) => (canJump(xs, t) ? [...xs, t] : xs));
    play('bounce');
  }
  const win = sorted[0] && verdict(sorted[0]).score;
  return (
    <div className="ar-race" data-tv={spectator}>
      <div className="ar-brow">
        {room.mode} · Heat {room.heat}
        <button onClick={quit}>Leave</button>
      </div>
      <Track
        lanes={controller ? [player] : lanes}
        time={Math.min(now, length)}
        motion={motion}
        me={room.self}
      />
      {done ? (
        <>
          <h2>
            {sorted.length === 1
              ? 'Run complete'
              : sorted.filter((l) => verdict(l).score === win).length > 1
                ? 'Dead heat!'
                : sorted[0]?.runner.alias + ' wins!'}
          </h2>
          <div className="ar-results">
            {sorted.map((l) => (
              <div className="ar-list" key={l.id}>
                <b>{l.runner.alias}</b>
                <span>{verdict(l).gold} perfect</span>
                <strong>{verdict(l).score} pts</strong>
              </div>
            ))}
          </div>
          {result && (
            <p>
              {result.score > best ? 'New device best!' : 'Best ' + best} · {result.clears} of {gates.length}{' '}
              cleared
            </p>
          )}
          {rematch ? (
            <button className="rb-main" onClick={rematch}>
              Rematch
            </button>
          ) : (
            <p>Waiting for the host to restart</p>
          )}
          {share && player && <button onClick={() => share(player)}>Challenge a mate</button>}
        </>
      ) : (
        <>
          <div className="ar-score" role="status" data-cue={cue}>
            {spectator
              ? sorted.length > 1 && verdict(sorted[0]).score === verdict(sorted[1]).score
                ? 'Level at the front'
                : sorted[0]?.runner.alias + ' leads'
              : cue}
            <b>{next < 0 ? 14 : next + 1} / 14</b>
          </div>
          {controller && (
            <p>
              {player.runner.alias} · {result?.score} pts · Leader {win} pts
            </p>
          )}
          {!spectator && (
            <button
              className="ar-jump"
              data-cue={cue}
              aria-label="Jump"
              data-sfx="none"
              onPointerDown={(e) => {
                if (e.isPrimary && e.button === 0) tap(e.timeStamp);
              }}
              onClick={(e) => {
                if (!e.detail) tap(e.timeStamp);
              }}
            >
              Jump
            </button>
          )}
          <p>Green +2 · Gold +3 · Keep going after a miss</p>
        </>
      )}
    </div>
  );
}
