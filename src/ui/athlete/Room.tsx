import { useRef, useState, useEffect, useMemo, type ReactNode } from 'react';
import {
  lakeside,
  zones,
  furniture,
  loungeActions,
  type Zone,
  type Retreat,
} from '../../core/character/retreat';
import type { Hero, Morphology, TrainingWear } from '../../core/types';
import { appearanceOf } from '../../core/character/appearance';
import { catalogue, fullKit } from '../../core/character/style';
import { atmosphere, corner, decking, showcase, shelter } from '../../render/athlete/retreat';
import { landscape, paintTools } from '../../render/athlete/landscape';
import { Badge } from './Activities';
import { Picture } from './Picture';
import { Stage } from './Stage';
import type { Route } from './director';
import { play } from '../hooks';

export function Sheet({
  name,
  close,
  children,
  busy = false,
}: {
  name: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="den-sheet"
      aria-label={name}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="den-head">
        <h2>{name}</h2>
        <button disabled={busy} onClick={close}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
const games = [
  ['basket', 'Basketball', 'Three shots', 'Aim for gold'],
  ['dink', 'Pickleball', 'Dink wall', 'Return the bounce'],
  ['run', 'Run', 'Hurdles', 'Jump on green'],
  ['shuttle', 'Badminton', 'Shuttle flight', 'Tap to lift'],
] as const;
export function Games({
  sprint,
  close,
  select,
}: {
  close: () => void;
  sprint?: () => void;
  select: (game: (typeof games)[number][0]) => void;
}) {
  return (
    <Sheet name="Lakeside games" close={close}>
      {sprint && (
        <button className="ar-launch" onClick={sprint}>
          <Badge sport="Run" />
          <span>
            Sunset Sprint<small>Race a mate · Hurdles</small>
          </span>
          ›
        </button>
      )}
      <div className="games-list">
        {games.map(([id, sport, name, cue]) => (
          <button key={id} aria-label={'Play ' + name} onClick={() => select(id)}>
            <Badge sport={sport} />
            <strong>{name}</strong>
            {cue}
          </button>
        ))}
      </div>
      <p>Just for fun · No workout credit</p>
    </Sheet>
  );
}
const labels = {
  canvas: 'Take a nap under canvas',
  cedar: 'Warm up in a timber lodge',
  maple: 'Unwind beneath tiled eaves',
  villa:'Rest beneath the bougainvillea',
  fir:'Wave to light up the star',
  chaise:'Curl up with a book by lamplight',
  berry: 'Sip a brew with Mochi',
  reef: 'Wave to the koi',
  book: 'Settle in and turn a page',
  tea: 'Sip a fresh brew',
  keys: 'Play a little melody',
  embers: 'Rest in the firelight',
  case: 'Tap the case to visit your medal shelf',
  pennant: 'Revisit your favourite moments',
  bonsai: 'Give your tree a drink',
  stars: 'Watch the fireflies',
  bloom: 'Petals drift across the lake',
  polar: 'Northern lights above the water',
  pier: 'Sunlit timber',
  slate: 'Cool blue stone',
  tatami: 'A quiet place to stretch',
};
function Sample({ room, zone, awards }: { room: Retreat; zone: Zone; awards: Hero['awards'] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext('2d')!;
    const [x, y, w, h] = {
      Stay: [5, 72, 96, 73],
      Lounge: [155, 84, 88, 73],
      Display: [172, 72, 71, 52],
      Deck: [50, 133, 120, 38],
      Sky: [0, 0, 120, 65],
    }[zone];
    canvas.width = w;
    canvas.height = h;
    g.translate(-x, -y);
    landscape(g, 0, true);
    const { rect: r, poly: p } = paintTools(g);
    if (zone === 'Stay') shelter(g, room.Stay, 7);
    if (zone === 'Lounge') {
      if (room.Lounge === 'embers') {
        r('#181635', 182, 140, 36, 6);
        for (let j = 0; j < 3; j++) {
          const x = 188 + j * 11;
          p('#fc6846', x - 9, 140, x, 111 - (j % 2) * 14, x + 9, 140);
          p('#ffd367', x - 6, 140, x + 2, 119, x + 5, 140);
        }
      } else corner(g, room.Lounge, 4);
    }
    if (zone === 'Display') {
      if (room.Display === 'pennant') {
        r('#211b31', 190, 78, 3, 54);
        p('#db5941', 193, 79, 229, 79, 215, 90, 229, 105, 193, 105);
        r('#ffd36a', 201, 86, 8, 9);
      } else showcase(g, room.Display, awards ?? [], 0);
    }
    if (zone === 'Deck') decking(g, room.Deck);
    if (zone === 'Sky') atmosphere(g, room.Sky, 13, 65);
  }, [room, zone, awards]);
  return <canvas ref={ref} aria-hidden />;
}
type Controls = { hero: Hero; morph: Morphology; motion: boolean; busy: boolean; close: () => void };
export function Decorate({
  hero,
  morph,
  motion,
  busy,
  close,
  save,
}: { save: (r: Retreat) => void } & Controls) {
  const initial = hero.locker?.retreat ?? lakeside;
  const [room, change] = useState(initial);
  const [zone, select] = useState<Zone>('Stay');
  const [replay, again] = useState(0);
  const route = useMemo<Route>(() => {
    const move =
      zone === 'Lounge'
        ? loungeActions[room.Lounge]
        : zone === 'Stay'
          ? 'sleep'
          : zone === 'Deck'
            ? 'tree'
            : zone === 'Display'
              ? room.Display === 'reef'||room.Display==='fir'
                ? 'wave'
                : room.Display === 'bonsai'
                  ? 'tend'
                  : 'proud'
              : 'smile';
    const to =
      zone === 'Lounge'
        ? room.Lounge === 'embers'
          ? 47
          : 74
        : zone === 'Stay'
          ? -72
          : zone === 'Display'
            ? 44
            : 0;
    return { from: 0, to, move };
  }, [room, zone]);
  const [acting, act] = useState(false);
  const idle = useMemo<Route>(() => ({ from: 0, to: 0, move: 'idle', hold: true }), []);
  function choose(next: Retreat) {
    change(next);
    act(false);
    play('equip');
  }
  const item = room[zone];
  return (
    <Sheet name="My Hearth" busy={busy} close={close}>
      <div className="den-preview">
        <Stage
          key={replay}
          kind="camp"
          move={acting ? route.move : 'idle'}
          room={room}
          awards={hero.awards}
          look={hero.appearance}
          morph={morph}
          night={new Date().getHours() < 6 || new Date().getHours() >= 20}
          motion={motion}
          route={acting ? route : idle}
        />
      </div>
      <div className="den-tools">
        <b>{labels[item]}</b>
        <button
          onClick={() => {
            act(true);
            again((i) => i + 1);
          }}
        >
          {acting ? 'Replay' : 'Try it'}
        </button>
      </div>
      <div className="den-zones">
        {zones.map((k) => (
          <button
            key={k}
            onClick={() => {
              select(k);
              act(false);
            }}
            aria-pressed={zone === k}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="den-items">
        {Object.entries(furniture[zone]).map(([id, title]) => {
          const next = { ...room, [zone]: id };
          return (
            <button key={id} aria-pressed={id === item} onClick={() => choose(next)}>
              <Sample room={next} zone={zone} awards={hero.awards} />
              {title}
            </button>
          );
        })}
      </div>
      <div className="den-save">
        <button disabled={busy || room === initial} onClick={() => choose(initial)}>
          Reset
        </button>
        <button disabled={busy} className="rb-main" onClick={() => save(room)}>
          Save Hearth
        </button>
      </div>
    </Sheet>
  );
}

export function Inventory({
  hero,
  morph,
  motion,
  close,
  busy,
  edit,
  furnish,
  medals,
  wear,
}: Controls & {
  edit: () => void;
  furnish: () => void;
  medals: () => void;
  wear: (w: TrainingWear) => void;
}) {
  const a = appearanceOf(hero.appearance);
  const room = hero.locker?.retreat ?? lakeside;
  const looks = [
    ...(hero.locker?.looks ?? []).flatMap((wear, i) => (wear ? [{ name: 'Look ' + (i + 1), wear }] : [])),
    ...(hero.locker?.owned ?? []).map((k) => ({ name: catalogue[k].name, wear: fullKit(a.wear, k) })),
  ];
  return (
    <Sheet name="Inventory" close={close} busy={busy}>
      <div className="my-stuff">
        <button aria-label="Wardrobe" onClick={edit}>
          <Picture studio look={a} morph={morph} label="Current look" motion={motion} />
          Wardrobe ›
        </button>
        <button aria-label="My Hearth" onClick={furnish}>
          <Sample room={room} zone="Stay" awards={hero.awards} />
          My Hearth ›
        </button>
        <button onClick={medals}>
          <Sample room={{ ...room, Display: 'case' }} zone="Display" awards={hero.awards} />
          Medals · {hero.awards?.length ?? 0} ›
        </button>
      </div>
      <h3>Kits & saved looks</h3>
      {looks.length ? (
        <>
          <p>Tap a look to wear it</p>
          <div className="my-stuff">
            {looks.map(({ name, wear: w }) => (
              <button key={name} disabled={busy} onClick={() => wear(w)}>
                <Picture
                  studio
                  label={name + ' preview'}
                  look={{ ...a, wear: w }}
                  morph={morph}
                  motion={false}
                />
                {name}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>Claim a free kit or save your favourite outfit in Shop to wear it here.</p>
      )}
      <button className="den-relay" disabled={!hero.locker?.relay} onClick={edit}>
        {hero.locker?.relay ? 'Relay shoes · In wardrobe ›' : 'Relay shoes · Clear three hurdles in one run'}
      </button>
    </Sheet>
  );
}
