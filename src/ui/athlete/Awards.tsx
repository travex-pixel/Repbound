import { useState, useEffect, useRef } from 'react';
import {
  eventInfo,
  events,
  personalAward,
  shelfLimit,
  validDay,
  type AwardAction,
} from '../../core/character/events';
import type { Keepsake } from '../../core/types';
import { Medal } from './Medal';

function dateLabel(day: string) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
function groupOf(a: Keepsake) {
  const info = eventInfo(a);
  return info.name + ' ' + info.distance + ' ' + info.location + ' ' + info.code;
}

function Photo({ save, back }: { save: (pixels: string) => void; back: () => void }) {
  const [image, load] = useState<HTMLImageElement>();
  const [error, warn] = useState('');
  const [file, setFile] = useState<File>();
  const [zoom, setZoom] = useState(1);
  const [x, pan] = useState(0.5);
  const [y, tilt] = useState(0.5);
  const tile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const photo = new Image();
    photo.onload = () => load(photo);
    photo.onerror = () => warn('Try a JPEG, PNG or WebP image.');
    photo.src = url;
    return () => {
      photo.onload = null;
      photo.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    if (!image) return;
    const g = tile.current!.getContext('2d')!;
    const w = image.naturalWidth,
      h = image.naturalHeight,
      size = Math.min(w, h) / zoom;
    g.fillStyle = '#10192e';
    g.fillRect(0, 0, 64, 64);
    g.imageSmoothingQuality = 'high';
    g.drawImage(image, (w - size) * x, (h - size) * y, size, size, 0, 0, 64, 64);
  }, [image, x, y, zoom]);
  function keep() {
    const data = tile.current!.getContext('2d')!.getImageData(0, 0, 64, 64).data;
    let bytes = '';
    for (let i = 0; i < data.length; i += 4) {
      const rgb = ((data[i] >> 3) << 11) | ((data[i + 1] >> 2) << 5) | (data[i + 2] >> 3);
      bytes += String.fromCharCode(rgb >> 8, rgb & 255);
    }
    save(btoa(bytes));
  }
  return (
    <div className="award-photo">
      <h3>Use your own award</h3>
      <p>
        Crop tightly around the medal or cup. Only a 64 × 64 pixel copy stays in your save and backups. Keep
        faces and personal details out of the crop.
      </p>
      <label className="award-upload">
        Choose a photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Choose a photo"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = '';
            load(undefined);
            setFile(undefined);
            warn('');
            pan(0.5);
            tilt(0.5);
            setZoom(1);
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 16000000)
              warn('Choose a JPEG, PNG or WebP up to 16 MB.');
            else setFile(f);
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {image && (
        <>
          <canvas ref={tile} width="64" height="64" aria-label="Pixel crop preview" />
          <label>
            Zoom
            <input
              type="range"
              min={1}
              max={6}
              step=".05"
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
            />
          </label>
          <label>
            Across
            <input type="range" min={0} max={1} step=".01" value={x} onChange={(e) => pan(+e.target.value)} />
          </label>
          <label>
            Down
            <input
              type="range"
              min={0}
              max={1}
              step=".01"
              value={y}
              onChange={(e) => tilt(+e.target.value)}
            />
          </label>
          <button className="rb-main" onClick={keep}>
            Save pixel art
          </button>
        </>
      )}
      <button onClick={back}>Cancel</button>
    </div>
  );
}

const all = events.map(([id]): Keepsake => ({ id }));
export function Awards({
  list,
  today,
  close,
  save,
  busy,
}: {
  list: Keepsake[];
  today: string;
  close: () => void;
  save?: (action: AwardAction, success: () => void) => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, change] = useState(list.length ? 'My shelf' : '2026 events');
  const [search, filter] = useState('');
  const [selected, select] = useState<Keepsake>();
  const [photo, crop] = useState(false);
  const [removing, remove] = useState(false);
  const [message, say] = useState('');
  const [name, rename] = useState('');
  const [day, when] = useState(today);
  const [cup, trophy] = useState(false);
  const gallery = tab === '2026 events';
  const own = personalAward(name, day, cup ? 'cup' : 'medal');
  const owned = list.find((a) => a.id === selected?.id);
  const current = owned ?? selected;
  const info = current && eventInfo(current);
  const shown = (gallery ? all : list).filter((a) =>
    groupOf(a).toLowerCase().includes(search.trim().toLowerCase())
  );
  const full = list.length >= shelfLimit;
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  function done(award?: Keepsake) {
    crop(false);
    remove(false);
    say('');
    select(award);
  }
  function act(action: AwardAction, note: string) {
    save?.(action, () => {
      if (action.kind === 'add' || action.kind === 'remove') {
        change('My shelf');
        filter('');
        rename('');
      }
      done(action.kind === 'add' ? action.award : action.kind === 'remove' ? undefined : owned);
      say(note);
    });
  }
  const canAdd = validDay(day) && day <= today && name.trim();
  const exists = list.some((a) => a.id === own.id);
  return (
    <dialog
      className="award-room"
      ref={ref}
      aria-label="Medals and trophies"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="award-top">
        {selected && (
          <button
            aria-label="Back to collection"
            onClick={() => (photo ? crop(false) : done())}
            disabled={busy}
          >
            ‹
          </button>
        )}
        <h2>Medals &amp; trophies</h2>
        <button disabled={busy} onClick={close}>
          Close
        </button>
      </div>
      <fieldset disabled={busy} className="award-content">
        {current && info ? (
          <div className="award-view" key={photo ? 'photo' : 'display'}>
            {photo ? (
              <Photo
                save={(pixels) => act({ kind: 'photo', id: current.id, pixels }, 'Your pixel art is saved.')}
                back={() => crop(false)}
              />
            ) : (
              <>
                <div className="award-plinth">
                  <Medal award={current} />
                </div>
                <h3>{info.name}</h3>
                <b>
                  {info.location} · {info.distance}
                </b>
                <p>{dateLabel(info.date)}</p>
                <p role="status">
                  {message || (owned ? (list[0] === owned ? 'On display in Me' : 'On your shelf') : '')}
                </p>
                {!owned && (
                  <>
                    <p>Only add this if you finished it. This keepsake adds no workout or training credit.</p>
                    {save && (
                      <button
                        className="rb-main"
                        disabled={full || info.date > today}
                        onClick={() =>
                          act({ kind: 'add', award: current }, 'Added to your shelf · On display in Me')
                        }
                      >
                        {full
                          ? 'Shelf full'
                          : info.date > today
                            ? 'Available on race day'
                            : 'I finished this event'}
                      </button>
                    )}
                  </>
                )}
                {owned &&
                  save &&
                  (removing ? (
                    <>
                      <p>Remove this keepsake and any saved crop? Your workouts stay.</p>
                      <button
                        onClick={() => act({ kind: 'remove', id: owned.id }, 'Removed from your shelf')}
                      >
                        Yes, remove
                      </button>
                      <button onClick={() => remove(false)}>Keep it</button>
                    </>
                  ) : (
                    <>
                      {list[0] !== owned && (
                        <button
                          className="rb-main"
                          onClick={() => act({ kind: 'pin', id: owned.id }, 'On display in Me')}
                        >
                          Display in Me
                        </button>
                      )}
                      <button
                        onClick={() => {
                          say('');
                          crop(true);
                        }}
                      >
                        {owned.pixels ? 'Change photo' : 'Use my own photo'}
                      </button>
                      {owned.pixels && (
                        <button
                          onClick={() => {
                            if (confirm('Delete the saved crop and restore the illustration?'))
                              act({ kind: 'photo', id: owned.id }, 'Illustration restored');
                          }}
                        >
                          Restore illustration
                        </button>
                      )}
                      <button className="award-remove" onClick={() => remove(true)}>
                        Remove from shelf
                      </button>
                    </>
                  ))}
                <small>
                  {current.pixels ? 'Personal photo · local pixel art' : 'Original Repbound art · unofficial'}
                  <br />
                  Self-reported · No results verification
                </small>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="rb-choice">
              {['My shelf', '2026 events', ...(save ? ['+ Personal'] : [])].map((label) => (
                <button
                  key={label}
                  aria-pressed={tab === label}
                  onClick={() => {
                    change(label);
                    filter('');
                    say('');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === '+ Personal' ? (
              <div className="award-view">
                <div className="award-plinth">
                  <Medal award={own} />
                </div>
                <div className="rb-choice">
                  <button onClick={() => trophy(false)} aria-pressed={!cup}>
                    Medal
                  </button>
                  <button onClick={() => trophy(true)} aria-pressed={cup}>
                    Trophy
                  </button>
                </div>
                <label>
                  Event or award
                  <input
                    placeholder="e.g. Club doubles final"
                    maxLength={48}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
                <label>
                  Date received
                  <input type="date" value={day} max={today} onChange={(e) => when(e.target.value)} />
                </label>
                <p>
                  {day > today
                    ? 'Choose a date up to today.'
                    : 'For an award you received. Add a photo after saving.'}
                </p>
                <button
                  className="rb-main"
                  disabled={!canAdd || full || exists}
                  onClick={() => act({ kind: 'add', award: own }, 'Added to your shelf · On display in Me')}
                >
                  {exists ? 'Already on shelf' : full ? 'Shelf full' : 'Add to shelf'}
                </button>
              </div>
            ) : (
              <>
                {(gallery || list.length > 4) && (
                  <input
                    type="search"
                    placeholder="Search by event or city"
                    aria-label="Find event"
                    value={search}
                    onChange={(e) => filter(e.target.value)}
                  />
                )}
                <small role="status">
                  {message ||
                    (gallery
                      ? 'Unofficial artwork · Select an event'
                      : list.length + ' collected · First shown in Me')}
                </small>
                <div className="award-grid" key={tab}>
                  {shown.map((a) => {
                    const item = eventInfo(a),
                      has = list.some((x) => x.id === a.id);
                    return (
                      <button
                        key={a.id}
                        aria-label={item.name + ' · ' + item.distance}
                        onClick={() => {
                          say('');
                          select(a);
                        }}
                      >
                        <Medal award={list.find((x) => x.id === a.id) ?? a} />
                        <b>{item.name}</b>
                        <span>{item.distance}</span>
                        {has && <em>{list[0].id === a.id ? 'Featured' : 'Saved'}</em>}
                      </button>
                    );
                  })}
                  {!shown.length && (
                    <div className="award-empty">
                      <p>{search ? 'No events match your search.' : 'Your first finish belongs here.'}</p>
                      <button
                        onClick={() => {
                          filter('');
                          change(gallery && save ? '+ Personal' : '2026 events');
                        }}
                      >
                        {gallery && save ? 'Add your own event' : 'Explore 2026 events'}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </fieldset>
    </dialog>
  );
}
