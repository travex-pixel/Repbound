import { useRef, useState, useEffect, type CSSProperties } from 'react';
import { appearanceOf, type FullAppearance } from '../../core/character/appearance';
import {
  catalogue,
  fullKit,
  kitIds,
  slots,
  stylePiece,
  wearing,
  type StyleAction,
} from '../../core/character/style';
import type { Hero, KitId, Morphology, TrainingWear } from '../../core/types';
import { Tile } from './Customise';
import { Picture } from './Picture';
import { play } from '../hooks';
import type { EventName } from './model';

export function ShopButton({ open }: { open: () => void }) {
  return (
    <button type="button" className="open-shop" onClick={open}>
      <svg viewBox="0 0 20 20" width="21" height="21" aria-hidden="true" shapeRendering="crispEdges">
        <path fill="#ffe6a0" d="M6 8V3h2V1h5v2h2v5h-2V4H8v4Z" />
        <path fill="#b75832" d="M3 6H17V9H18V18H2V9H3Z" />
        <path fill="#ffb743" d="M4 6H15V9H16V17H3V9H4Z" />
        <path fill="#fff3c3" d="M4 6H15V7H4ZM6 12H8V10H10V8H12V11H14V13H12V15H10V16H8V14H6Z" />
      </svg>
      Shop
    </button>
  );
}

export type Fitting = { draft?: FullAppearance; apply?: (w: TrainingWear) => void };
const reactions = {
  lagoon: 'wave',
  solstice: 'proud',
  noel: 'smile',
  sakura: 'wave',
  varsity: 'proud',
  founders: 'wave',
  midnight: 'proud',
  race: 'smile',
  court: 'proud',
} as const;
const scene = {
  lagoon: ['#0c3762', '#28d6d8', '#115376'],
  solstice: ['#972965', '#ff9941', '#772c43'],
  noel: ['#13153b', '#558da3', '#163643'],
  sakura: ['#352352', '#fe96a3', '#663d68'],
  varsity: ['#113252', '#3fbca8', '#164c49'],
  founders: ['#274565', '#da7652', '#412e42'],
  midnight: ['#171837', '#5243a1', '#251a45'],
  race: ['#123852', '#48aba1', '#153657'],
  court: ['#321251', '#be4581', '#41235b'],
};

export function Shop({
  hero,
  morph,
  baseline,
  motion,
  fitting,
  furnish,
  close,
  save,
  busy,
  diary,
  challenge,
  start,
}: {
  hero: Hero;
  morph: Morphology;
  baseline?: Morphology;
  motion: boolean;
  fitting: Fitting;
  furnish?: () => void;
  close: () => void;
  save: (action: StyleAction, success: () => void) => void;
  busy: boolean;
  diary: (event: EventName) => void;
  challenge: React.ReactNode;
  start?: KitId;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [game, launch] = useState(false);
  const [id, select] = useState<KitId>(start ?? 'founders');
  const [view, change] = useState<'Kits' | 'Pieces' | 'Looks'>('Kits');
  const [flash, say] = useState('');
  const [last, undo] = useState<TrainingWear>();
  const [draft, tryOn] = useState(fitting.draft);
  const [compare, compareToStart] = useState(false);
  const [rear, turn] = useState(false);
  const [reaction, pose] = useState(0);
  const init = useRef(diary);
  useEffect(() => {
    const d = modal.current!;
    d.showModal();
    init.current('shop_open');
    init.current(('preview_' + (start ?? 'founders')) as EventName);
    return () => d.close();
  }, [start]);
  useEffect(() => {
    if (!reaction) return;
    const t = setTimeout(() => pose(0), 880);
    return () => clearTimeout(t);
  }, [reaction]);
  const look = draft ?? appearanceOf(hero.appearance),
    base = look.wear;
  const owned = hero.locker?.owned.includes(id);
  const worn = slots.every((s) => wearing(base, id, s));
  const preview = view === 'Kits' || (view === 'Pieces' && !owned) ? fullKit(base, id) : base;
  const c = catalogue[id];
  const pieces = [
    c.top,
    id === 'midnight' || id === 'sakura' || id === 'noel' ? 'Tights' : 'Shorts',
    'Shoes',
    c.accessory,
  ];
  const [sky, sun, ground] = scene[id];
  function celebrate(text: string) {
    say(text);
    pose((n) => n + 1);
    play('item_unlock');
  }
  function put(w: TrainingWear, text: string, back = false) {
    const done = () => {
      compareToStart(false);
      undo(back ? undefined : base);
      say(text);
      pose((n) => n + 1);
      play('equip');
      if (!fitting.apply) diary(w.jersey ? (('wear_' + w.jersey) as EventName) : 'wear_mix');
      if (back) change('Pieces');
    };
    if (fitting.apply) {
      tryOn({ ...look, wear: w });
      fitting.apply(w);
      done();
    } else save({ kind: 'wear', wear: w }, done);
  }
  function pick(k: KitId) {
    select(k);
    say('');
    diary(('preview_' + k) as EventName);
    play('ui_confirm');
  }
  const label = (k: KitId) =>
    slots.every((s) => wearing(base, k, s))
      ? 'Equipped'
      : hero.locker?.owned.includes(k)
        ? 'Owned'
        : catalogue[k].play
          ? 'Play'
          : 'Free';
  const looks = Array.from({ length: 3 }, (_, i) => hero.locker?.looks?.[i]);
  return (
    <dialog
      aria-label="Season Zero shop"
      className="kit-shop"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      style={{ '--thread': c.trim, '--skyline': sky, '--horizon': sun, '--ground': ground } as CSSProperties}
    >
      <div className="kit-shell">
        <div className="kit-title">
          <strong>Shop</strong>
          {furnish && !game ? (
            <button disabled={busy} onClick={furnish}>
              Furniture · Free
            </button>
          ) : (
            <span>Free · Season Zero</span>
          )}
          <button disabled={busy} onClick={close}>
            Close
          </button>
        </div>
        {game ? (
          <div className="kit-game">
            <h2>Court Legends</h2>
            <p>Take three shots. Every score counts.</p>
            <div className="lake-frame">{challenge}</div>
            <button
              disabled={busy}
              className="rb-main"
              onClick={() => {
                launch(false);
                if (owned) celebrate('Court Legends unlocked');
              }}
            >
              {owned ? 'Try on Court Legends' : 'Back to Shop'}
            </button>
          </div>
        ) : (
          <>
            <div className="kit-stage" data-pop={motion && !!reaction}>
              <svg
                className="kit-bg"
                viewBox="0 0 200 200"
                preserveAspectRatio="xMidYMax slice"
                aria-hidden="true"
                shapeRendering="crispEdges"
              >
                <defs>
                  <pattern id="scan" width="1" height="4" patternUnits="userSpaceOnUse">
                    <rect width="1" height="3" fill="var(--thread)" />
                  </pattern>
                </defs>
                <circle cx="100" cy="101" r="64" fill="url(#scan)" opacity=".54" />
                {Array.from({ length: 32 }, (_, i) => (
                  <rect key={i} x={(i * 41) % 200} y={(i * 61) % 113} width="1" height="1" fill="#fff4cd" />
                ))}
                {[1, -1].map((s) => (
                  <g key={s} transform={'translate(100 0) scale(' + s + ' 1)'}>
                    <path fill="var(--ground)" d="M0 156L18 129H26L43 106H49L54 90H68L82 102H100V200H0Z" />
                    {Array.from({ length: 10 }, (_, i) => (
                      <g
                        key={i}
                        transform={'translate(' + i * 11 + ' ' + (128 - i * 4 - ((i * 13) % 29)) + ')'}
                      >
                        <path fill="#10192f" d="M0 4H2V0H9V4H11V70H0Z" />
                        <path fill="var(--thread)" d="M2 6H4V7H2ZM6 9H8V10H6ZM6 15H8V16H6ZM2 18H4V19H2Z" />
                      </g>
                    ))}
                    <path fill="#0c172b" d="M0 149H100V200H0Z" />
                    <path
                      fill="none"
                      stroke="var(--horizon)"
                      opacity=".6"
                      d="M0 149H100M0 154H100M0 162H100M0 176H100M0 196H100M14 149L49 200M29 149L97 200M46 149L100 174"
                    />
                  </g>
                ))}
                <ellipse
                  cx="100"
                  cy="171"
                  rx="57"
                  ry="10"
                  fill="#091329"
                  stroke="var(--thread)"
                  strokeWidth="2"
                />
                <ellipse cx="100" cy="169" rx="47" ry="7" fill="var(--ground)" stroke="var(--horizon)" />
              </svg>
              <Picture
                studio
                label={view === 'Kits' ? c.name + ' preview' : 'Current look'}
                look={{ ...look, wear: preview }}
                morph={compare && baseline ? baseline : morph}
                motion={motion}
                rear={rear}
                action={motion && reaction ? reactions[id] : 'idle'}
              />
              <button onClick={() => turn(!rear)}>{rear ? 'Front' : 'Rear'}</button>
              {last && (
                <button disabled={busy} onClick={() => put(last, 'Change undone', true)}>
                  Undo
                </button>
              )}
              {baseline && (
                <button className="fit-check" aria-pressed={compare} onClick={() => compareToStart(!compare)}>
                  {compare ? 'View today' : 'View start'}
                </button>
              )}
              <b>
                {compare && baseline ? 'Start · ' : ''}
                {view === 'Kits' ? c.name : 'Your outfit'}
              </b>
            </div>
            <div className="kit-tabs">
              {(['Kits', 'Pieces', 'Looks'] as const).map((t) => (
                <button
                  key={t}
                  aria-pressed={view === t}
                  onClick={() => {
                    change(t);
                    say('');
                  }}
                >
                  {t === 'Looks' ? 'Saved looks' : t}
                </button>
              ))}
            </div>
            <div className="kit-grid" hidden={view === 'Looks'}>
              {kitIds.map((k) => (
                <button
                  key={k}
                  aria-label={(k === 'court' ? 'Court' : catalogue[k].name) + ' ' + label(k)}
                  aria-pressed={id === k}
                  onClick={() => pick(k)}
                  style={{ '--edge': catalogue[k].trim } as CSSProperties}
                >
                  <Tile look={{ ...look, wear: fullKit(base, k) }} morph={morph} crop={[40, 42, 47]} />
                  <strong>{k === 'court' ? 'Court' : catalogue[k].name}</strong>
                  <span>{label(k)}</span>
                </button>
              ))}
            </div>
            <div className="kit-info" role="status">
              {flash ||
                (view === 'Looks'
                  ? 'Save your current outfit or tap a look to wear it.'
                  : !owned && c.play
                    ? 'Take 3 shots. Misses count. Untimed aim available.'
                    : view === 'Pieces' && owned
                      ? 'Tap a piece to put it on or take it off.'
                      : pieces.join(' · '))}
            </div>
            {view === 'Looks' ? (
              <div className="kit-saved">
                {looks.map((w, i) => (
                  <div key={i}>
                    {w ? (
                      <>
                        <button
                          disabled={busy}
                          aria-label={'Wear look ' + (i + 1)}
                          onClick={() => put(w, 'Look ' + (i + 1) + ' on')}
                        >
                          <Tile look={{ ...look, wear: w }} morph={morph} crop={[40, 55, 125]} />
                          Wear {i + 1}
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            save({ kind: 'pin', index: i, wear: null }, () => say('Slot cleared'))
                          }
                          aria-label={'Clear look ' + (i + 1)}
                        >
                          Clear
                        </button>
                      </>
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() =>
                          save({ kind: 'pin', index: i, wear: base }, () =>
                            celebrate('Saved look ' + (i + 1))
                          )
                        }
                      >
                        + Save {i + 1}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : view === 'Pieces' && owned ? (
              <div className="kit-parts">
                {slots.map((slot, i) => {
                  const on = wearing(base, id, slot);
                  return (
                    <button
                      key={slot}
                      disabled={busy}
                      aria-pressed={on}
                      onClick={() => put(stylePiece(base, id, slot, on), pieces[i] + (on ? ' off' : ' on'))}
                      aria-label={pieces[i]}
                    >
                      {pieces[i]}
                      <br />
                      {on ? '✓ On' : '+ Add'}
                    </button>
                  );
                })}
              </div>
            ) : (
              <button
                className="rb-main"
                disabled={busy || worn}
                onClick={() => {
                  if (owned) put(fullKit(base, id), c.name + ' on');
                  else if (c.play) launch(true);
                  else
                    save({ kind: 'claim', id }, () => {
                      diary(('claim_' + id) as EventName);
                      celebrate(c.name + ' is yours!');
                    });
                }}
              >
                {worn ? 'Equipped' : owned ? 'Wear outfit' : c.play ? 'Play hoops' : 'Claim free'}
              </button>
            )}
            <small>
              {fitting.apply
                ? 'Preview changes · Save in wardrobe'
                : 'Style only · Real workouts shape your athlete'}
            </small>
          </>
        )}
      </div>
    </dialog>
  );
}
