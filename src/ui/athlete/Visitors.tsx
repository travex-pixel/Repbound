import { useEffect, useRef, useState } from 'react';
import type { LakeVisits } from '../../core/types';
import { companions, giftReady } from '../../core/character/visits';
import { LakeArt } from './LakeArt';

const stories = [
  'Ember follows the glow of your campfire.',
  'Pip rides a lily pad across the lake.',
  'Mochi came to watch the sunset with you.',
  'Skye races your reflection across the lake.',
  'Bamboo brought snacks for a lazy afternoon.',
  'Luna lights the way home after dark.',
  'Sol saves the sunniest spot on the dock for you.',
];
type Pick = 'invite' | number | null;
export function Visitors({
  label,
  log,
  clock,
  choose,
}: {
  label: string;
  log?: LakeVisits;
  clock: () => string;
  choose: (pick: Pick) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [today, refresh] = useState(() => clock().slice(0, 10));
  useEffect(() => {
    const update = () => {
      if (!document.hidden) refresh(clock().slice(0, 10));
    };
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [clock]);
  const ready = giftReady(log, today);
  const count = log?.count ?? 0;
  const active = log?.active;
  const [preview, previewAt] = useState(0);
  const offer = ready && preview === count;
  const visitor = companions[preview];
  const commit = (choice: Pick) => {
    ref.current?.close();
    choose(choice);
  };
  return (
    <>
      <button
        className="lake-link"
        onClick={() => {
          const day = clock().slice(0, 10);
          refresh(day);
          previewAt(giftReady(log, day) ? count : (active ?? 0));
          ref.current?.showModal();
        }}
      >
        <LakeArt id={ready ? companions.length : (active ?? 0)} />
        <div>
          <small>{label}</small>
          <b>{ready ? 'Free gift' : 'Lake friends · ' + count + '/' + companions.length} ›</b>
        </div>
      </button>
      <dialog className="lake-album" aria-labelledby="lake-title" ref={ref}>
        <div className="lake-head">
          <h2 id="lake-title">Lake friends</h2>
          <button onClick={() => ref.current?.close()}>Close</button>
        </div>
        <div className="lake-scene">
          <small>{offer ? 'TODAY’S GIFT' : active === preview ? 'AT HOME' : 'YOUR COLLECTION'}</small>
          <LakeArt key={preview} id={preview} />
        </div>
        <div aria-live="polite">
          <h3>{visitor}</h3>
          <p>{stories[preview]}</p>
        </div>
        <div className="lake-shelf">
          {companions.map((name, i) => {
            const locked = i >= count && !(i === count && ready);
            return (
              <button
                key={name}
                aria-label={locked ? 'Friend ' + (i + 1) + ' locked' : name}
                aria-pressed={i === preview}
                disabled={locked}
                onClick={() => previewAt(i)}
              >
                {locked ? (
                  <svg aria-hidden viewBox="0 0 16 16">
                    <path fill="currentColor" d="M5 1h6v2h2v4h1v8H2V7h1V3h2zm0 6h6V3H5z" fillRule="evenodd" />
                  </svg>
                ) : (
                  <LakeArt id={i} />
                )}
              </button>
            );
          })}
        </div>
        <p>
          {count === companions.length
            ? 'All seven friends are here. Switch whenever you like.'
            : ready
              ? 'One free friend per visit day. Rest days count too.'
              : 'Another friend arrives tomorrow. Miss a day? They’ll wait.'}
        </p>
        <button
          className="rb-main"
          onClick={() => commit(offer ? 'invite' : active === preview ? null : preview)}
        >
          {offer
            ? 'Invite ' + visitor + ' home'
            : active === preview
              ? 'Go solo'
              : 'Bring ' + visitor + ' home'}
        </button>
      </dialog>
    </>
  );
}
