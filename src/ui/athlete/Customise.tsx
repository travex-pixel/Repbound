import { lines, descriptions } from './outfits';
import { illustration } from './illustration';
import { GROWTH_STYLES } from '../../core/types';
import { useMemo } from 'react';
import { bottoms } from '../../render/athlete/track';
import { catalogue } from '../../core/character/style';
import { edition } from '../../render/athlete/seasons';
import { Skylight } from './Skylight';
import { useRef, useEffect, useState } from 'react';
import { appearanceOf } from '../../core/character/appearance';
import type { Hero, Morphology } from '../../core/types';
import { hair, kits, skin, portrait } from '../../render/athlete/portrait';
import { Picture } from './Picture';

export const sample: Hero['appearance'] = {
  skinTone: 2,
  hairColor: 0,
  hairStyle: 1,
  eyeColor: 0,
  build: 0.5,
  faceShape: 1,
  mark: 1,
  frame: 'male',
  wear: { top: 'singlet', cut: 'pace', bottom: 'shorts', hem: 'liner', halfTights: true, color: 0 },
};

export const partner: Hero['appearance'] = {
  ...sample,
  frame: 'female',
  hairStyle: 4,
  hairColor: 1,
  skinTone: 1,
  wear: lines.Yoga.Rosewater,
};

type Look = ReturnType<typeof appearanceOf>;
type Wear = Look['wear'];
type Item = [string, Partial<Wear>, boolean, number, number, number];
function matches(wear: Wear, kit: Wear) {
  return Object.keys({ ...wear, ...kit }).every((k) => wear[k as keyof Wear] === kit[k as keyof Wear]);
}
export function Tile({
  look,
  morph,
  crop,
  full = false,
}: {
  full?: boolean;
  look: Look;
  morph: Morphology;
  crop: number[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [x, y, w] = crop;
  useEffect(() => {
    const g = ref.current!.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const k = 100 / w;
    if (full) g.setTransform(2, 0, 0, 2, 0, 0);
    else g.setTransform(k, 0, 0, k, 50 - k * x, 38 - k * y);
    portrait(g, look, morph, 'idle', 0, false, false, 2);
  }, [look, morph, x, y, w, full]);
  return <canvas aria-hidden="true" ref={ref} width={full ? 160 : 100} height={full ? 224 : 76} />;
}
function Swatches({
  palette,
  name,
  index,
  select,
}: {
  palette: string[][];
  name: string;
  index: number;
  select(i: number): void;
}) {
  return (
    <div className="rb-field">
      <div className="rb-swatches">
        {palette.map((colors, i) => (
          <button
            type="button"
            key={i}
            aria-label={name + ' ' + (i + 1)}
            aria-pressed={index % palette.length === i}
            onClick={() => select(i)}
          >
            <span style={{ background: colors[1] }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Customise({
  initial = sample,
  fixed = false,
  hero,
  morph,
  motion,
  shop,
  submit,
}: {
  fixed?: boolean;
  initial?: Hero['appearance'];
  hero: Hero | undefined;
  morph: Morphology;
  motion: boolean;
  shop?: (look: Look, apply: (wear: Wear) => void) => React.ReactNode;
  submit(name: string, look: Hero['appearance'], keepDiary: boolean): void;
}) {
  const [name, setName] = useState(hero?.name ?? '');
  const [a, set] = useState(() => appearanceOf(hero?.appearance ?? initial));
  const [group, tab] = useState('Body');
  const [line, chooseLine] = useState(
    () =>
      Object.keys(lines).find((key) => Object.values(lines[key]).some((kit) => matches(a.wear, kit))) ??
      (a.frame === 'female' ? 'Coast' : 'Club')
  );
  const [rear, turn] = useState(false);
  const [featured, showFeatured] = useState(false);
  const [demo, showDemo] = useState(false);
  const preview = useMemo(
    () => (group === 'Growth' && demo ? illustration('Hybrid') : morph),
    [demo, group, morph]
  );
  const [tone, colour] = useState('');
  const [undo, remember] = useState<Look[]>([]);
  const [page, pageTo] = useState(0);
  const [changed, react] = useState(0);
  useEffect(() => {
    if (!changed) return;
    const id = setTimeout(() => react(0), 560);
    return () => clearTimeout(id);
  }, [changed]);
  const f = a.frame === 'female',
    wear = a.wear;
  function update(changes: Partial<typeof a>) {
    remember((items) => [...items.slice(-19), a]);
    set({ ...a, ...changes });
    react((n) => n + 1);
  }
  const haircuts = f
    ? ['Long', 'Braid', 'Bun', 'Bob', 'Pony', 'Band']
    : ['Sweep', 'Spikes', 'Curls', 'Crop', 'Tail', 'Band'];
  function options(items: string[], value: number, change: (n: number) => void) {
    return (
      <div className="rb-choice">
        {items.map((label, i) => (
          <button type="button" key={label} onClick={() => change(i)} aria-pressed={i === value}>
            {label}
          </button>
        ))}
      </div>
    );
  }
  const colours = {
    Skin: (
      <Swatches
        palette={skin}
        name="Skin tone"
        index={a.skinTone}
        select={(skinTone) => update({ skinTone })}
      />
    ),
    Locks: (
      <Swatches
        palette={hair}
        name="Hair colour"
        index={a.hairColor}
        select={(hairColor) => update({ hairColor })}
      />
    ),
    Pants: (
      <Swatches
        palette={bottoms}
        name="Bottoms colour"
        index={wear.trouserColor ?? 0}
        select={(trouserColor) => update({ wear: { ...wear, trouserColor, shorts: undefined } })}
      />
    ),
    Fabric: (
      <Swatches
        palette={kits}
        name="Kit colour"
        index={wear.color}
        select={(color) => update({ wear: { ...wear, color, jersey: undefined, lakeKit: undefined } })}
      />
    ),
    Shoes: (
      <Swatches
        palette={kits}
        name="Shoe colour"
        index={wear.shoes ?? wear.color}
        select={(shoes) => update({ wear: { ...wear, trainers: undefined, shoes } })}
      />
    ),
  };
  function shuffle() {
    const pick = (n: number) => Math.floor(Math.random() * n);
    update({
      hairStyle: pick(6),
      hairColor: pick(8),
      eyeColor: pick(6),
      faceShape: pick(3),
      wear: { ...wear, color: pick(6), shoes: pick(6), band: pick(3) },
    });
  }

  const extras: Item[] = [
    ['Sun shield', { shield: true, glacier: undefined, shades: undefined }, !!wear.shield, 40, 16, 22],
    ['Silk scarf', { headwear: 'scarf' }, wear.headwear === 'scarf', 40, 13, 32],
    ['Star charm', { pendant: true, pearls: undefined, chain: undefined }, !!wear.pendant, 40, 32, 21],
    ['Snapback', { headwear: 'reverse' }, wear.headwear === 'reverse', 40, 12, 29],
    ['Sling bag', { sling: true, bag: undefined }, !!wear.sling, 40, 42, 40],
    ['Arm sleeve', { gauntlet: true }, !!wear.gauntlet, 55, 50, 25],
  ];
  const jewels: Item[] = [
    ['Glacier', { glacier: true, shield: undefined, shades: undefined }, !!wear.glacier, 40, 15, 25],
    ['Pearls', { pearls: true, chain: undefined, pendant: undefined }, !!wear.pearls, 40, 32, 21],
  ];
  const allItems: Record<string, Item[]> = {
    Tops: [
      ['Singlet', { top: 'singlet', jacket: false }, wear.top === 'singlet' && !wear.jacket, 40, 42, 43],
      ['T-shirt', { top: 'tee', jacket: false }, wear.top === 'tee' && !wear.jacket, 40, 42, 49],
      [
        'Crop top',
        { top: 'sports-top', jacket: false },
        wear.top === 'sports-top' && !wear.jacket,
        40,
        42,
        43,
      ],
      ['Jacket', { top: 'tee', jacket: true }, !!wear.jacket, 40, 42, 49],
      ['Quarter zip', { top: 'tee', cut: 'zip', jacket: false }, wear.cut === 'zip', 40, 40, 49],
      [
        'One shoulder',
        { top: 'sports-top', cut: 'asymmetric', jacket: false },
        wear.cut === 'asymmetric',
        40,
        39,
        43,
      ],
      ['Hoodie', { top: 'tee', cut: 'hood', jacket: false }, wear.cut === 'hood', 40, 39, 50],
      ['Oversized', { top: 'tee', cut: 'loose', jacket: false }, wear.cut === 'loose', 40, 42, 52],
      [
        'Compression',
        { top: 'tee', cut: 'compression', jacket: false },
        wear.cut === 'compression',
        40,
        40,
        48,
      ],
      ['Wrap', { top: 'sports-top', cut: 'wrap', jacket: false }, wear.cut === 'wrap', 40, 39, 42],
      ['Ribbed bra', { top: 'sports-top', cut: 'rib', jacket: false }, wear.cut === 'rib', 40, 39, 42],
      ['Shrug', { top: 'sports-top', cut: 'shrug', jacket: false }, wear.cut === 'shrug', 40, 39, 48],
      ['Race vest', { top: 'singlet', cut: 'pace', jacket: false }, wear.cut === 'pace', 40, 42, 44],
      ['Polo', { top: 'tee', cut: 'club', jacket: false }, wear.cut === 'club', 40, 42, 48],
      ['Box tee', { top: 'tee', cut: 'drop', jacket: false }, wear.cut === 'drop', 40, 43, 52],
      ['Halter', { top: 'sports-top', cut: 'halo', jacket: false }, wear.cut === 'halo', 40, 38, 39],
      ['Surf zip', { top: 'sports-top', cut: 'surf', jacket: false }, wear.cut === 'surf', 40, 42, 49],
      ['Varsity', { top: 'singlet', cut: 'varsity', jacket: false }, wear.cut === 'varsity', 40, 44, 45],
      ['Feather', { top: 'tee', cut: 'flight', jacket: false }, wear.cut === 'flight', 40, 43, 46],
      ['Racer', { top: 'sports-top', cut: 'racer', jacket: false }, wear.cut === 'racer', 40, 38, 40],
      ['Sash', { top: 'singlet', cut: 'sash', jacket: false }, wear.cut === 'sash', 40, 42, 44],
      ['Tank', { top: 'singlet', cut: 'tank', jacket: false }, wear.cut === 'tank', 40, 42, 45],
      ['Studio crop', { top: 'sports-top', cut: 'studio', jacket: false }, wear.cut === 'studio', 40, 39, 42],
      ['Contour zip', { top: 'tee', cut: 'contour', jacket: false }, wear.cut === 'contour', 40, 41, 47],
      ['Speed vest', { top: 'singlet', cut: 'speed', jacket: false }, wear.cut === 'speed', 40, 41, 45],
      ['Court 02', { top: 'singlet', cut: 'courtline', jacket: false }, wear.cut === 'courtline', 40, 42, 45],
    ],
    Bottoms: [
      ['Shorts', { bottom: 'shorts' }, wear.bottom === 'shorts', 40, 70, 51],
      ['Leggings', { bottom: 'leggings' }, wear.bottom === 'leggings', 40, 76, 61],
      ['Joggers', { bottom: 'trousers' }, wear.bottom === 'trousers', 40, 76, 62],
      ['Half tights', { bottom: 'shorts', halfTights: true }, !!wear.halfTights, 40, 67, 43],
      ['High waist', { bottom: 'leggings', hem: 'high' }, wear.hem === 'high', 40, 62, 45],
      ['Flares', { bottom: 'leggings', hem: 'flare' }, wear.hem === 'flare', 40, 77, 69],
      ['Court skirt', { bottom: 'shorts', hem: 'pleats' }, wear.hem === 'pleats', 40, 64, 46],
      ['2-in-1', { bottom: 'shorts', hem: 'liner', halfTights: true }, wear.hem === 'liner', 40, 66, 47],
      ['Wrap skirt', { bottom: 'shorts', hem: 'wrap' }, wear.hem === 'wrap', 40, 62, 45],
      ['Hoop shorts', { bottom: 'shorts', hem: 'mesh' }, wear.hem === 'mesh', 40, 65, 45],
      ['Split shorts', { bottom: 'shorts', hem: 'split' }, wear.hem === 'split', 40, 63, 45],
      ['Track pants', { bottom: 'trousers', hem: 'track' }, wear.hem === 'track', 40, 77, 69],
    ],
    Shoes: ['Running', 'Court', 'Lifting', 'Comet', 'Prism', 'Relay'].map((label, i) => [
      label,
      { shoeStyle: i as Wear['shoeStyle'] },
      (wear.shoeStyle ?? 0) === i,
      52,
      99,
      21,
    ]),
    Accessories: [
      ['Headphones', { headset: true }, !!wear.headset, 40, 14, 31],
      ['Cap', { headwear: 'cap' }, wear.headwear === 'cap', 40, 11, 30],
      ...jewels,
      ['Watch', { watch: true }, !!wear.watch, 55, 57, 24],
      ['Headband', { headwear: 'band' }, wear.headwear === 'band', 40, 13, 32],
      ['Stud', { stud: true }, !!wear.stud || wear.band === 2, 46, 18, 13],
      ['Shades', { shades: true, glacier: undefined, shield: undefined }, !!wear.shades, 40, 15, 23],
      ['Belt', { belt: true }, !!wear.belt, 40, 51, 36],
      ['Wraps', { band: 1 }, wear.band === 1, 25, 57, 22],
      ['Sleeves', { sleeves: true }, !!wear.sleeves, 40, 79, 42],
      ['Socks', { socks: true }, !!wear.socks, 51, 96, 27],
      ['Necklace', { chain: true, pearls: undefined, pendant: undefined }, !!wear.chain, 40, 32, 24],
      ['Towel', { towel: true }, !!wear.towel, 40, 37, 43],
      ['Gym bag', { bag: true, sling: undefined }, !!wear.bag, 29, 56, 58],
      ['Visor', { headwear: 'visor' }, wear.headwear === 'visor', 40, 12, 33],
      ['Hoops', { hoops: true }, !!wear.hoops, 48, 20, 13],
      ['Bow', { tie: true }, !!wear.tie, 33, 10, 23],
      ['Warmers', { warmers: true }, !!wear.warmers, 51, 94, 26],
    ],
  };
  for (const [, change] of allItems.Tops) {
    if (wear.lakeKit) change.lakeKit = undefined;
  }
  for (const [, change] of [...allItems.Accessories, ...extras]) {
    if (change.headwear && wear.lakeBand) change.lakeBand = undefined;
  }
  for (const { month, stamps } of hero?.lake?.book ?? []) {
    const name = edition(month).name;
    if (stamps >= 2)
      allItems.Accessories.splice(4, 0, [name, { lakeBand: month }, wear.lakeBand === month, 40, 12, 39]);
    if (stamps >= 3)
      allItems.Tops.splice(4, 0, [name, { lakeKit: month }, wear.lakeKit === month, 40, 42, 49]);
  }
  for (const item of allItems.Tops) {
    if (!item[1].lakeKit && !item[1].cut) item[1].cut = undefined;
    if ((wear.cut || wear.lakeKit) && !item[1].cut && !item[1].lakeKit) item[2] = false;
    if (wear.lakeKit && item[1].cut) item[2] = false;
    item[1].jersey = undefined;
    if (wear.jersey) item[2] = false;
  }
  for (const item of allItems.Bottoms) {
    if (!item[1].hem) {
      item[1].hem = undefined;
      if (wear.hem) item[2] = false;
    }
    if (!item[1].halfTights) {
      item[1].halfTights = undefined;
      if (wear.halfTights) item[2] = false;
    }
    item[1].shorts = undefined;
    if (wear.shorts) item[2] = false;
  }
  for (const item of allItems.Shoes) {
    item[1].trainers = undefined;
    if (wear.trainers) item[2] = false;
  }
  for (const id of hero?.locker?.owned ?? []) {
    const { name, top } = catalogue[id];
    allItems.Tops.push([top, { jersey: id, lakeKit: undefined }, wear.jersey === id, 40, 42, 43]);
    allItems.Bottoms.push([name, { shorts: id }, wear.shorts === id, 40, 70, 51]);
    allItems.Shoes.push([name, { trainers: id, shoeStyle: undefined }, wear.trainers === id, 50, 99, 25]);
  }
  const selected = group === 'Accessories' && featured ? extras : allItems[group];
  const pages = selected && selected.length > 6 ? Math.ceil(selected.length / 5) : 1;
  const palette =
    group === 'Body'
      ? 'Skin'
      : group === 'Hair'
        ? 'Locks'
        : group === 'Shoes'
          ? 'Shoes'
          : group === 'Bottoms'
            ? 'Pants'
            : group === 'Tops'
              ? 'Fabric'
              : '';
  function equip(changes: Partial<Wear>, on: boolean) {
    const updated = { ...wear };
    if ((group === 'Accessories' || changes.lakeKit) && on) {
      for (const k of Object.keys(changes) as (keyof Wear)[]) delete updated[k];
      if (changes.stud && wear.band === 2) delete updated.band;
    } else {
      if (changes.band === 1 && wear.band === 2) updated.stud = true;
      Object.assign(updated, changes);
    }
    update({ wear: updated });
  }
  return (
    <form
      className="closet"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) submit(name.trim(), a, new FormData(e.currentTarget).has('diary'));
      }}
    >
      <div className="fitting">
        <Skylight />
        <Picture
          studio
          rear={rear}
          label="Your athlete preview"
          look={a}
          morph={preview}
          motion={motion}
          action={motion && changed ? 'smile' : 'idle'}
        />
        {shop?.(a, (wear) => update({ wear }))}
        {group === 'Growth' && demo && <span className="growth-badge">Demo · 100 workouts</span>}
        <div className="try-actions">
          <button type="button" onClick={shuffle}>
            Shuffle
          </button>
          <button
            type="button"
            onClick={() => update(appearanceOf(hero?.appearance ?? (f ? partner : sample)))}
          >
            Reset
          </button>
          <button
            type="button"
            disabled={!undo.length}
            onClick={() => {
              set(undo.at(-1)!);
              remember(undo.slice(0, -1));
            }}
          >
            ↶ Undo
          </button>
        </div>
        {group === 'Outfits' && (
          <button type="button" className="palette" onClick={() => turn(!rear)}>
            {rear ? 'Front' : 'Back view'}
          </button>
        )}
        {group === 'Accessories' && (
          <button
            type="button"
            className="palette"
            aria-pressed={featured}
            onClick={() => {
              showFeatured(!featured);
              pageTo(0);
            }}
          >
            {featured ? 'Classics' : 'New gear'}
          </button>
        )}
        {palette && (
          <button
            type="button"
            className="palette"
            aria-pressed={!!tone}
            onClick={() => colour(tone ? '' : palette)}
          >
            {tone ? 'Back' : group === 'Body' ? 'Skin tone' : 'Colour'}
          </button>
        )}
      </div>
      <div className="closet-cats">
        {['Body', 'Face', 'Hair', 'Tops', 'Bottoms', 'Shoes', 'Accessories', 'Outfits'].map((x) => (
          <button
            key={x}
            type="button"
            aria-pressed={group === x || (group === 'Growth' && x === 'Body')}
            onClick={() => {
              tab(x);
              turn(false);
              showFeatured(false);
              colour('');
              pageTo(0);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="rack">
        {tone ? (
          colours[tone as keyof typeof colours]
        ) : group === 'Outfits' ? (
          <>
            <div className="rb-choice lines">
              {Object.keys(lines).map((key) => (
                <button type="button" key={key} aria-pressed={line === key} onClick={() => chooseLine(key)}>
                  {key}
                </button>
              ))}
            </div>
            <div
              data-count={Object.keys(lines[line]).length}
              className="closet-grid full-looks"
              data-line={line}
            >
              {Object.entries(lines[line]).map(([title, kit]) => (
                <button
                  type="button"
                  key={title}
                  aria-label={title}
                  data-sfx="equip"
                  aria-pressed={matches(wear, kit)}
                  onClick={() => update({ wear: kit })}
                >
                  <Tile full crop={[0, 0, 80]} look={{ ...a, wear: kit }} morph={morph} />
                  {title}
                </button>
              ))}
            </div>
          </>
        ) : group === 'Growth' ? (
          <>
            <div className="growth-options">
              {GROWTH_STYLES.map((growthStyle) => (
                <button
                  key={growthStyle}
                  type="button"
                  aria-pressed={a.growthStyle === growthStyle}
                  onClick={() => update({ growthStyle })}
                >
                  {growthStyle}
                </button>
              ))}
              <button type="button" onClick={() => showDemo(!demo)}>
                {demo ? 'My athlete' : 'Try demo'}
              </button>
            </div>
            <span className="growth-copy" aria-live="polite">
              {fixed ? 'Extra detail in Progress only. ' : ''}
              {descriptions[a.growthStyle]}
            </span>
          </>
        ) : group === 'Body' ? (
          <>
            <div className="body-row">
              <input
                required
                value={name}
                aria-label="Athlete name"
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                maxLength={24}
                autoComplete="off"
              />
              {options(['Male', 'Female'], +f, (i) => {
                if (!!i !== f) {
                  chooseLine(i ? 'Coast' : 'Club');
                  update({
                    frame: i ? 'female' : 'male',
                    facialHair: 0,
                    hairStyle: i ? 4 : 1,
                    ...(!hero && wear === (f ? partner : sample).wear
                      ? { wear: (i ? partner : sample).wear! }
                      : {}),
                  });
                }
              })}
            </div>
            {options(['Slim', 'Balanced', 'Broad'], [0, 0.5, 1].indexOf(a.build), (i) =>
              update({ build: i / 2 })
            )}
            <div className="build-style">
              <input
                aria-label="Starting build"
                type="range"
                min="0"
                max="1"
                step=".05"
                value={a.build}
                onChange={(e) => update({ build: Number(e.target.value) })}
              />
              <button
                type="button"
                onClick={() => {
                  tab('Growth');
                  showDemo(true);
                }}
              >
                Growth · {a.growthStyle} ›
              </button>
            </div>
          </>
        ) : group === 'Face' ? (
          <>
            {' '}
            {options(['Tapered', 'Soft', 'Wide'], a.faceShape, (i) => update({ faceShape: i }))}
            {options(['Brown', 'Teal', 'Blue', 'Olive'], a.eyeColor, (i) => update({ eyeColor: i }))}
            <div className="rb-choice">
              <button
                type="button"
                aria-pressed={a.mark === 2}
                onClick={() => update({ mark: a.mark === 2 ? 1 : 2 })}
              >
                Freckles
              </button>
              {!f && (
                <button
                  type="button"
                  aria-pressed={!!a.facialHair}
                  onClick={() => update({ facialHair: a.facialHair ? 0 : 1 })}
                >
                  Beard
                </button>
              )}
            </div>
          </>
        ) : group === 'Hair' ? (
          <div className="closet-grid">
            {haircuts.map((label, i) => (
              <button
                aria-label={label}
                type="button"
                data-sfx="equip"
                key={label}
                aria-pressed={i === a.hairStyle}
                onClick={() => update({ hairStyle: i })}
              >
                <Tile
                  look={{
                    ...a,
                    hairStyle: i,
                    wear: { ...wear, headwear: undefined, lakeBand: undefined, headset: false },
                  }}
                  morph={morph}
                  crop={[40, 14, 29]}
                />
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="closet-grid">
            {selected.slice(page * 5, pages === 1 ? 6 : page * 5 + 5).map(([label, change, on, x, y, w]) => (
              <button
                aria-label={
                  label === 'Relay' && !hero?.locker?.relay
                    ? 'Relay locked. Clear 3 hurdles in one run or practice'
                    : label
                }
                disabled={label === 'Relay' && !hero?.locker?.relay}
                type="button"
                key={label}
                data-sfx="equip"
                aria-pressed={on && !(change.headwear && wear.lakeBand) && !(change.top && wear.lakeKit)}
                onClick={() => equip(change, on && !(change.headwear && wear.lakeBand))}
              >
                <Tile look={{ ...a, wear: { ...wear, ...change } }} morph={morph} crop={[x, y, w]} />
                {label === 'Relay' && !hero?.locker?.relay ? '3 hurdles' : label}
              </button>
            ))}
            {pages > 1 && (
              <button type="button" onClick={() => pageTo((page + 1) % pages)}>
                {page === 0
                  ? 'More ›'
                  : pages === 2
                    ? '‹ Previous'
                    : page + 1 === pages
                      ? 'First'
                      : page + 1 + '/' + pages + ' ›'}
              </button>
            )}
          </div>
        )}
      </div>
      {!hero && (
        <label className="rb-check">
          <input type="checkbox" name="diary" />
          Keep a private diary of app and shop actions (optional)
        </label>
      )}
      <button className="rb-main" disabled={!name.trim()}>
        {!name.trim() && group !== 'Body'
          ? 'Add your name in Body'
          : hero
            ? 'Save changes'
            : 'Create athlete'}
      </button>
    </form>
  );
}
