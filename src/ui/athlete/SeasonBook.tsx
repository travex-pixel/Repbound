import { useState } from 'react';
import { edition } from '../../render/athlete/seasons';
import { collected, offerFor, pieces, stamps, type LakeAction, type Piece } from '../../core/character/book';
import { companions } from '../../core/character/visits';
import { appearanceOf } from '../../core/character/appearance';
import type { Hero, Morphology } from '../../core/types';
import { LakeArt } from './LakeArt';
import { Garland } from './Garland';
import { Picture } from './Picture';

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
export const names = { lights: 'Camp lights', lakeBand: 'Headband', lakeKit: 'Race kit', coat: 'Rare coat' };
const apply = {
  lights: 'Hang lights',
  lakeBand: 'Wear headband',
  lakeKit: 'Wear race kit',
  coat: 'Use rare coat',
};
const acquire = {
  lights: 'Collect & hang lights',
  lakeBand: 'Collect & wear headband',
  lakeKit: 'Collect & wear race kit',
  coat: 'Collect & use rare coat',
};
const remove = {
  lights: 'Take lights down',
  lakeBand: 'Remove headband',
  lakeKit: 'Remove race kit',
  coat: 'Use original colours',
};

function Stamp({ month, piece, friend }: { month: number; piece: Piece; friend: number }) {
  const t = edition(month);
  if (piece === 'coat') return <LakeArt id={friend} coat={month} />;
  return (
    <svg aria-hidden="true" viewBox="0 0 20 18" shapeRendering="crispEdges">
      {piece === 'lights' ? (
        <>
          <path fill="#090e23" d="M0 0h2v2h3v2h10V2h3V0h2v4h-3v2h-6v2H9V6H3V4H0z" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={'translate(' + (1 + i * 7) + ' ' + (i === 1 ? 8 : 4) + ')'}>
              <path fill={t.main} d="M1 0h3v2h1v5H4v1H1V7H0V2h1z" />
              <path fill={i === 1 ? t.trim : t.light} d="M1 2h3v4H1zM2 8h1v2H2z" />
            </g>
          ))}
        </>
      ) : piece === 'lakeBand' ? (
        <>
          <path fill={t.shadow} d="M1 5h13l5-3v4l-2 2 3 5h-4l-3-3-12 2z" />
          <path fill={t.main} d="M1 6h13l4-2-2 4 2 4-5-4v2H1z" />
          <path fill={t.light} d="M1 6h13v1H1z" />
          <path fill={t.trim} d="M6 5h2v6H6zM4 7h6v2H4zM2 10h10v1H2z" />
        </>
      ) : (
        <>
          <path fill={t.shadow} d="M5 2h3v2h4V2h3l5 6-3 3-2-2v8H5V9l-2 2-3-3z" />
          <path fill={t.main} d="M5 2h2l3 3 3-3h2l4 5-3 2-2-3v9H6V6L3 9 1 7z" />
          <path fill={t.light} d="M5 2h2l3 3-4-1-4 3zM13 2h2l-5 3z" />
          <path fill="#131832" d="M6 6l4 3 4-3v4l-4 3-4-3z" />
          <path fill={t.trim} d="M6 7l4 3 4-3v1l-4 3-4-3zM6 14h8v1H6z" />
        </>
      )}
    </svg>
  );
}

export function SeasonBook({
  hero,
  morph,
  today,
  commit,
}: {
  hero: Hero;
  morph: Morphology;
  today: string;
  commit: (choice: LakeAction) => void;
}) {
  const log = hero.lake;
  const offer = offerFor(log, today);
  const pages = [...new Set([offer.month, ...(log?.book ?? []).map((p) => p.month).reverse()])];
  const [chosen, show] = useState(offer.month);
  const month = pages.includes(chosen) ? chosen : offer.month;
  const [selected, select] = useState<Piece>(
    offer.ready && offer.next ? offer.next : pieces[Math.max(0, stamps(log, month) - 1)]
  );
  const pos = pages.indexOf(month);
  const flip = (step: number) => {
    const m = pages[(pos + step + pages.length) % pages.length];
    show(m);
    select(pieces[Math.max(0, stamps(log, m) - 1)]);
  };
  const friend = log?.active ?? 0;
  const a = appearanceOf(hero.appearance);
  const worn = selected === 'lights' || selected === 'coat' ? log?.[selected] : a.wear[selected];
  const owned = collected(log, month, selected);
  const next = offer.month === month && offer.next === selected;
  const canClaim = next && offer.ready;
  const equipped = worn === month;
  const theme = edition(month);
  const visit = pieces.indexOf(selected) + 1;
  const preview =
    selected === 'lakeKit' || selected === 'lakeBand' ? { ...a, wear: { ...a.wear, [selected]: month } } : a;
  const note = {
    lights: 'A little light above your training dock.',
    lakeBand: 'A knotted band with a woven star.',
    lakeKit: 'Team colours with a star stitched into your kit.',
    coat: 'A special colour for all seven friends.',
  };
  return (
    <>
      <div className="edition-row">
        {pages.length > 1 && (
          <button aria-label="Previous edition" onClick={() => flip(1)}>
            ‹
          </button>
        )}
        <div>
          <small>
            {months[month - 1]} · {stamps(log, month)}/4
          </small>
          <h3>{theme.name}</h3>
        </div>
        {pages.length > 1 && (
          <button aria-label="Next edition" onClick={() => flip(-1)}>
            ›
          </button>
        )}
      </div>
      <div className="lake-scene edition-scene" data-piece={selected}>
        {selected === 'lights' ? (
          <>
            <Garland month={month} />
            <LakeArt look={log?.styles?.[friend]} id={friend} coat={log?.coat} />
          </>
        ) : selected === 'coat' ? (
          <LakeArt id={friend} coat={month} />
        ) : (
          <Picture label={names[selected] + ' preview'} studio look={preview} morph={morph} motion={false} />
        )}
      </div>
      <div className="stamp-tray">
        {pieces.map((piece, i) => (
          <button
            key={piece}
            aria-label={names[piece]}
            aria-pressed={selected === piece}
            onClick={() => select(piece)}
          >
            <Stamp month={month} piece={piece} friend={friend} />
            <b>{names[piece]}</b>
            <small>
              {collected(log, month, piece)
                ? '✓ Yours'
                : offer.ready && offer.month === month && offer.next === piece
                  ? 'Ready'
                  : 'Visit ' + (i + 1)}
            </small>
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {owned
          ? note[selected]
          : canClaim
            ? offer.invite
              ? 'Includes ' +
                companions[log?.count ?? 0] +
                ' and today’s ' +
                names[selected].toLowerCase() +
                '.'
              : note[selected]
            : 'Collect on ' + visit + ' different days. Rest days count. No resets.'}
      </p>
      <button
        className="rb-main"
        disabled={!owned && !canClaim}
        onClick={() => commit({ piece: selected, month, claim: canClaim })}
      >
        {canClaim
          ? acquire[selected]
          : owned
            ? equipped
              ? remove[selected]
              : apply[selected]
            : next
              ? 'Next visit · ' + names[selected]
              : 'Unlocks on visit ' + visit}
      </button>
    </>
  );
}
