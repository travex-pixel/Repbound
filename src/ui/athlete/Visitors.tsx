import { offerFor, pieces, type LakeAction } from '../../core/character/book';
import { SeasonBook, names } from './SeasonBook';
import { useEffect, useRef, useState } from 'react';
import type { Hero, Morphology, PetLook } from '../../core/types';
import { play } from '../hooks';
import { companions, petPieces } from '../../core/character/visits';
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

export function Visitors({
  label,
  hero,
  morph,
  clock,
  choose,
}: {
  label: string;
  hero: Hero;
  morph: Morphology;
  clock: () => string;
  choose: (pick: LakeAction) => void;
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
  const log = hero.lake;
  const { ready, invite, next, month } = offerFor(log, today);
  const [book, openBook] = useState(false);
  const count = log?.count ?? 0;
  const recent = log?.book?.find((page) => page.month === month);
  const latest =
    recent && log?.lastDay === today && recent.stamps > 1 ? names[pieces[recent.stamps - 1]] : null;
  const active = log?.active;
  const [preview, previewAt] = useState(0);
  const [outfit, tryOn] = useState<PetLook>();
  const offer = ready && invite && preview === count;
  const visitor = companions[preview];
  const commit = (choice: LakeAction) => {
    ref.current?.close();
    choose(choice);
  };
  return (
    <>
      <button
        className="lake-link"
        onClick={() => {
          tryOn(undefined);
          const day = clock().slice(0, 10);
          refresh(day);
          const gift = offerFor(log, day);
          previewAt(gift.ready && gift.invite ? count : (active ?? 0));
          openBook(gift.ready && !gift.invite);
          ref.current?.showModal();
        }}
      >
        <LakeArt
          look={ready ? undefined : log?.styles?.[active ?? 0]}
          id={ready ? companions.length : (active ?? 0)}
          coat={ready ? undefined : log?.coat}
        />
        <div>
          <small>{label}</small>
          <b>{ready ? 'Free gift' : 'Lake friends · ' + count + '/' + companions.length} ›</b>
        </div>
      </button>
      <dialog className="lake-album" aria-label="Lakeside collection" ref={ref}>
        <div className="lake-head">
          <div className="rb-tabs">
            <button
              aria-pressed={!book}
              onClick={() => {
                tryOn(undefined);
                openBook(false);
              }}
            >
              Friends
            </button>
            <button
              aria-pressed={book}
              onClick={() => {
                tryOn(undefined);
                openBook(true);
              }}
            >
              Monthly book
            </button>
          </div>
          <button onClick={() => ref.current?.close()}>Close</button>
        </div>
        {book ? (
          <SeasonBook hero={hero} morph={morph} today={today} commit={commit} />
        ) : (
          <>
            <div className="lake-scene">
              <small>
                {outfit
                  ? visitor.toUpperCase() + ' · DRESS UP'
                  : offer
                    ? 'TODAY’S GIFT'
                    : active === preview
                      ? 'AT HOME'
                      : 'YOUR COLLECTION'}
              </small>
              <LakeArt look={outfit ?? log?.styles?.[preview]} key={preview} id={preview} coat={log?.coat} />
            </div>
            {outfit ? (
              <>
                <div className="pet-styles">
                  {(['head', 'neck'] as const).flatMap((slot) =>
                    Object.entries(petPieces[slot]).map(([id, name]) => {
                      const on = outfit[slot] === id;
                      return (
                        <button
                          key={id}
                          aria-label={name}
                          aria-pressed={on}
                          onClick={() => {
                            const next = { ...outfit };
                            if (on) delete next[slot];
                            tryOn(on ? next : { ...next, [slot]: id });
                            play('equip');
                          }}
                        >
                          <LakeArt id={preview} coat={log?.coat} look={{ [slot]: id }} />
                          <span>{name}</span>
                        </button>
                      );
                    })
                  )}
                </div>
                <p>Tap again to remove</p>
                <button className="rb-main" onClick={() => commit({ dress: preview, look: outfit })}>
                  Save outfit
                </button>
              </>
            ) : (
              <>
                <div aria-live="polite">
                  <h3>{visitor}</h3>
                  <p>
                    {offer && !count
                      ? 'One free friend each visit day. Rest days count too.'
                      : stories[preview]}
                  </p>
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
                            <path
                              fill="currentColor"
                              d="M5 1h6v2h2v4h1v8H2V7h1V3h2zm0 6h6V3H5z"
                              fillRule="evenodd"
                            />
                          </svg>
                        ) : (
                          <LakeArt look={log?.styles?.[i]} id={i} coat={log?.coat} />
                        )}
                      </button>
                    );
                  })}
                </div>
                <button className="edition-link" onClick={() => openBook(true)}>
                  {ready && next
                    ? 'Also today · ' + names[next]
                    : latest
                      ? latest + ' · View in book'
                      : next
                        ? 'Next visit · ' + names[next]
                        : 'View monthly collection'}{' '}
                  ›
                </button>
                <div className="pet-actions">
                  {preview < count && (
                    <button className="rb-main" onClick={() => tryOn(log?.styles?.[preview] ?? {})}>
                      Dress {visitor}
                    </button>
                  )}
                  <button
                    className={offer ? 'rb-main' : ''}
                    onClick={() => commit(offer ? 'collect' : active === preview ? null : preview)}
                  >
                    {offer
                      ? 'Invite ' + visitor + ' home'
                      : active === preview
                        ? 'Go solo'
                        : 'Bring ' + visitor + ' home'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
