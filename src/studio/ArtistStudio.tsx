'use client';
// The Artist Studio (/artist-preview): see a registry item on the animated hero, with no code and no rebuild.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadRegistry, resetRegistry, type AssetRegistry } from '../assets/registry';
import { bodySpriteId } from '../assets/schema';
import { ITEMS } from '../core/items/catalog';
import { allItems, clearRegisteredItems, getItem, registerItems } from '../core/items/inventory';
import { EQUIP_SLOTS, type BodyFrame, type EquipSlot, type HeroDress, type ItemDef, type MuscleGroup, type Stage } from '../core/types';
import { CLIP_IDS, type ClipId } from '../render/rig/clips';
import { EYE_COLORS, HAIR_COLORS, SKIN_TONES } from '../render/rig/palettes';
import { HeroCanvas } from './HeroCanvas';
import {
  BACKGROUNDS, DRESSES, EXPRESSIONS, FRAMES, GROUP_LABELS, PHYSIQUE_PRESETS, PALETTES, REGIONS, ZOOMS,
  buildStudioLook, clonePhysique, physiquePreset, withGroup, cacheBustingLoader, explainProblem, pngSpriteIds, spriteSourceFromRegistry, withSlot,
  type Background, type ExpressionChoice, type PreloadedSprites, type StudioSettings, type Zoom,
} from './studioLogic';

const BTN = 'min-h-11 min-w-11 px-3 rounded-sm border text-sm font-display tracking-wide select-none';
const BTN_OFF = 'border-line bg-ink-3 text-parchment-dim';
const BTN_ON = 'border-gold bg-ink text-gold';
const SELECT = 'min-h-11 w-full rounded-sm border border-line bg-ink-3 px-2 text-parchment';

function Section({ title, children, testId }: { title: string; children: ReactNode; testId?: string }) {
  return (
    <section className="rounded-sm border border-line bg-ink-2 p-3" data-testid={testId}>
      <h2 className="font-display text-gold text-base mb-2">{title}</h2>
      {children}
    </section>
  );
}

function Segmented<T extends string | number>({ label, value, options, onChange, fmt }: {
  label: string; value: T; options: readonly T[]; onChange: (v: T) => void; fmt?: (v: T) => string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={String(o)} type="button" aria-pressed={o === value} className={`${BTN} ${o === value ? BTN_ON : BTN_OFF}`} onClick={() => onChange(o)}>
          {fmt ? fmt(o) : String(o)}
        </button>
      ))}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-parchment-dim mb-1 uppercase tracking-wider">{label}</span>
      {children}
    </label>
  );
}

/** Like Field but a plain div: a <label> around several buttons would rename the first one. */
function FieldGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <span className="block text-xs text-parchment-dim mb-1 uppercase tracking-wider">{label}</span>
      {children}
    </div>
  );
}

function ColourField({ label, colours, value, change }: { label: string; colours: readonly string[]; value: number; change(i: number): void }) {
  return <FieldGroup label={label}><div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
    {colours.map((colour, i) => <button key={colour} className={`${BTN} ${value === i ? BTN_ON : BTN_OFF}`}
      aria-label={`${label} ${i + 1}`} aria-pressed={value === i} onClick={() => change(i)}>
      <span className="block h-5 w-5 rounded-full border border-line" style={{ backgroundColor: colour }} />
    </button>)}
  </div></FieldGroup>;
}

function initialParams() {
  const q = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
  const clip = q.get('clip');
  const zoom = Number(q.get('zoom'));
  return {
    equip: (q.get('equip') ?? '').split(',').filter(Boolean),
    clip: (CLIP_IDS as readonly string[]).includes(clip ?? '') ? (clip as ClipId) : ('idle' as ClipId),
    zoom: ((ZOOMS as readonly number[]).includes(zoom) ? zoom : typeof window !== 'undefined' && window.innerWidth < 640 ? 2 : 4) as Zoom,
  };
}

export function ArtistStudio() {
  const [registry, setRegistry] = useState<AssetRegistry | null>(null);
  const [sprites, setSprites] = useState<PreloadedSprites | null>(null);
  const [spriteErrors, setSpriteErrors] = useState<string[]>([]);
  const [loadedSprites, setLoadedSprites] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [scanCount, setScanCount] = useState(0);

  const [params] = useState(initialParams);
  const [clip, setClip] = useState<ClipId>(params.clip);
  const [zoom, setZoom] = useState<Zoom>(params.zoom);
  const [bg, setBg] = useState<Background>('plain');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [expression, setExpression] = useState<ExpressionChoice>('auto');
  const [paused, setPaused] = useState(false);
  const [settings, setSettings] = useState<StudioSettings>({ palette: 'flow', stage: 1, morph: 'neutral', skinTone: 1, equipment: {}, frame: 'male', dress: 'gear', physique: clonePhysique(physiquePreset('balanced')) });
  const portrait = settings.portrait ?? { hairStyle: 0, hairColor: 0, eyeColor: 0, faceShape: 0 };
  const [preset, setPreset] = useState('balanced');
  const [pendingEquip, setPendingEquip] = useState<string[]>(params.equip);
  const [cmpArtist, setCmpArtist] = useState<string | null>(null);
  const [cmpBuiltin, setCmpBuiltin] = useState<string | null>(null);
  const [cmpSlot, setCmpSlot] = useState<EquipSlot | null>(null);

  const scan = useCallback(async (force: boolean) => {
    setScanning(true);
    if (force) resetRegistry();
    const reg = await loadRegistry();
    clearRegisteredItems();
    registerItems(reg.items());
    setRegistry(reg);
    setSprites(spriteSourceFromRegistry(reg, cacheBustingLoader(reg, Date.now())));
    setScanCount((n) => n + 1);
    setScanning(false);
  }, []);

  useEffect(() => {
    // Load once on open. The effect only starts an async fetch; state is set after it resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void scan(false);
  }, [scan]);

  const artistItems: ItemDef[] = useMemo(() => registry?.items() ?? [], [registry]);
  const artistIds = useMemo(() => new Set(artistItems.map((i) => i.id)), [artistItems]);
  // `scanCount` changes whenever the runtime catalogue was re-registered.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const catalogue = useMemo(() => allItems(), [scanCount]);

  // Items named in ?equip=a,b are equipped once they exist.
  useEffect(() => {
    if (!registry || pendingEquip.length === 0) return;
    const found = pendingEquip.map((id) => getItem(id)).filter((d): d is ItemDef => !!d);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSettings((s) => found.reduce((acc, d) => withSlot(acc, d.slot, d.id), s));
    setPendingEquip([]);
  }, [registry, pendingEquip]);

  const lookup = useCallback((id: string) => getItem(id), []);
  const look = useMemo(() => buildStudioLook(settings, lookup), [settings, lookup, scanCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Side-by-side: the artist item for a slot vs a built-in for the same slot.
  const equippedArtist = EQUIP_SLOTS.map((s) => settings.equipment[s]).find((id) => id && artistIds.has(id));
  const defaultSlot: EquipSlot = (equippedArtist ? getItem(equippedArtist)?.slot : artistItems[0]?.slot) ?? 'back';
  const slot = cmpSlot ?? defaultSlot;
  const artistForSlot = artistItems.filter((i) => i.slot === slot);
  const builtinForSlot = ITEMS.filter((i) => i.slot === slot && !artistIds.has(i.id));
  const artistId = cmpArtist && artistForSlot.some((i) => i.id === cmpArtist) ? cmpArtist : artistForSlot[0]?.id;
  const builtinId = cmpBuiltin && builtinForSlot.some((i) => i.id === cmpBuiltin) ? cmpBuiltin : builtinForSlot[0]?.id;
  const artistLook = useMemo(() => buildStudioLook(withSlot(settings, slot, artistId), lookup), [settings, slot, artistId, lookup, scanCount]); // eslint-disable-line react-hooks/exhaustive-deps
  const builtinLook = useMemo(() => buildStudioLook(withSlot(settings, slot, builtinId), lookup), [settings, slot, builtinId, lookup, scanCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // Preload every PNG the visible looks need before they are drawn.
  const bodyIds = registry ? Object.keys(registry.bodyOverrides()).map(bodySpriteId) : [];
  const neededKey = [...new Set([...pngSpriteIds(look), ...pngSpriteIds(artistLook), ...bodyIds])].sort().join('|');
  useEffect(() => {
    if (!sprites) return;
    let live = true;
    void sprites.preload(neededKey ? neededKey.split('|') : []).then((failed) => {
      if (!live) return;
      setSpriteErrors(failed);
      setLoadedSprites(sprites.loadedCount());
    });
    return () => { live = false; };
  }, [sprites, neededKey]);

  const problems = useMemo(() => [...(registry?.problems() ?? []), ...spriteErrors.map((e) => `Image failed to load: ${e}`)], [registry, spriteErrors]);
  const equip = (s: EquipSlot, id: string) => setSettings((cur) => withSlot(cur, s, id || undefined));
  const equippedNow = EQUIP_SLOTS.filter((s) => settings.equipment[s]).map((s) => settings.equipment[s]).join(',');
  const spriteKey = sprites ? scanCount : 0;
  const artistDef = artistId ? getItem(artistId) : undefined;

  return (
    <main className="min-h-dvh bg-ink text-parchment pb-16" data-testid="studio" data-ready={registry && !scanning ? 'true' : 'false'}
      data-equipped={equippedNow} data-sprites-loaded={loadedSprites} data-artist-items={artistItems.length} data-problems={problems.length}>
      <header className="px-3 pt-3 pb-2 flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-gold text-xl leading-tight">Artist Studio</h1>
          <p className="text-xs text-parchment-dim">Drop files in public/assets, press Rescan, see them on the hero.</p>
        </div>
        <button type="button" className={`${BTN} ${BTN_OFF}`} onClick={() => void scan(true)} disabled={scanning} data-testid="rescan">
          {scanning ? 'Scanning…' : 'Rescan'}
        </button>
      </header>

      <div className="px-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start">
        <div className="grid gap-3 lg:sticky lg:top-3">
          <div className="sticky top-0 z-10 -mx-3 px-3 py-2 bg-ink/95 lg:static lg:mx-0 lg:p-0 lg:bg-transparent">
            <HeroCanvas key={spriteKey} look={look} clip={clip} facing={facing} expression={expression} zoom={zoom} bg={bg} sprites={sprites} paused={paused} testId="preview" />
            <div className="mt-2 flex flex-wrap gap-2 items-center">
              <Segmented label="Zoom" value={zoom} options={ZOOMS} onChange={setZoom} fmt={(z) => `${z}×`} />
              <button type="button" aria-pressed={paused} className={`${BTN} ${paused ? BTN_ON : BTN_OFF}`} onClick={() => setPaused((p) => !p)}>{paused ? 'Play' : 'Pause'}</button>
            </div>
          </div>

          <Section title="Side by side" testId="compare">
            {artistItems.length === 0 ? (
              <p className="text-sm text-parchment-dim">No artist items yet. Add a folder under public/assets/equipment and press Rescan.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
                  <Field label="Slot">
                    <select className={SELECT} value={slot} onChange={(e) => setCmpSlot(e.target.value as EquipSlot)} data-testid="cmp-slot">
                      {EQUIP_SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </Field>
                  <Field label="Artist item">
                    <select className={SELECT} value={artistId ?? ''} onChange={(e) => setCmpArtist(e.target.value)} data-testid="cmp-artist">
                      {artistForSlot.length === 0 && <option value="">none for this slot</option>}
                      {artistForSlot.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Built-in item">
                    <select className={SELECT} value={builtinId ?? ''} onChange={(e) => setCmpBuiltin(e.target.value)} data-testid="cmp-builtin">
                      {builtinForSlot.length === 0 && <option value="">none for this slot</option>}
                      {builtinForSlot.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                    </select>
                  </Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <figure>
                    <HeroCanvas key={`a${spriteKey}`} look={artistLook} clip={clip} facing={facing} expression={expression} zoom={Math.min(zoom, 2) as Zoom} bg={bg} sprites={sprites} paused={paused} testId="cmp-artist-canvas" />
                    <figcaption className="text-xs text-parchment-dim mt-1">Artist: {artistDef?.name ?? 'none'}</figcaption>
                  </figure>
                  <figure>
                    <HeroCanvas key={`b${spriteKey}`} look={builtinLook} clip={clip} facing={facing} expression={expression} zoom={Math.min(zoom, 2) as Zoom} bg={bg} sprites={sprites} paused={paused} testId="cmp-builtin-canvas" />
                    <figcaption className="text-xs text-parchment-dim mt-1">Built-in: {builtinId ? getItem(builtinId)?.name : 'none'}</figcaption>
                  </figure>
                </div>
              </>
            )}
          </Section>
        </div>

        <div className="grid gap-3">
          <Section title="Hero">
            <div className="grid gap-3">
              <Field label="Clip">
                <select className={SELECT} value={clip} onChange={(e) => setClip(e.target.value as ClipId)} data-testid="clip">
                  {CLIP_IDS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Family palette">
                <select className={SELECT} value={settings.palette} onChange={(e) => setSettings({ ...settings, palette: e.target.value })} data-testid="palette">
                  {PALETTES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </Field>
              <FieldGroup label="Stage">
                <Segmented label="Stage" value={settings.stage} options={[0, 1, 2, 3] as const} onChange={(v) => setSettings({ ...settings, stage: v as Stage })} />
              </FieldGroup>
              <details className="rounded-sm border border-line p-2">
                <summary className="min-h-11 cursor-pointer content-center text-gold">Portrait</summary>
                <div className="grid gap-3 pt-2">
                  <ColourField label="Skin tone" colours={SKIN_TONES} value={settings.skinTone}
                    change={skinTone => setSettings({ ...settings, skinTone })} />
                  <ColourField label="Hair colour" colours={HAIR_COLORS} value={portrait.hairColor}
                    change={hairColor => setSettings({ ...settings, portrait: { ...portrait, hairColor } })} />
                  <ColourField label="Eye colour" colours={EYE_COLORS} value={portrait.eyeColor}
                    change={eyeColor => setSettings({ ...settings, portrait: { ...portrait, eyeColor } })} />
                  <Field label="Hairstyle">
                    <select className={SELECT} value={portrait.hairStyle}
                      onChange={e => setSettings({ ...settings, portrait: { ...portrait, hairStyle: Number(e.target.value) } })}>
                      {(settings.frame === 'female' ? ['Ponytail', 'Side braid', 'Bob', 'Long waves', 'Bun', 'Pixie']
                        : ['Messy crop', 'Swept back', 'Undercut', 'Top knot', 'Tied fringe', 'Braided ridge'])
                        .map((name, i) => <option key={name} value={i}>{name}</option>)}
                    </select>
                  </Field>
                  <Field label="Face shape">
                    <select className={SELECT} value={portrait.faceShape ?? 0}
                      onChange={e => setSettings({ ...settings, portrait: { ...portrait, faceShape: Number(e.target.value) } })}>
                      {(settings.frame === 'female' ? ['Heart', 'Oval', 'Round', 'Slender'] : ['Square', 'Broad', 'Long', 'Round'])
                        .map((name, i) => <option key={name} value={i}>{name}</option>)}
                    </select>
                  </Field>
                </div>
              </details>
              <FieldGroup label="Facing">
                <Segmented label="Facing" value={facing} options={[1, -1] as const} onChange={setFacing} fmt={(f) => (f === 1 ? 'Right' : 'Left')} />
              </FieldGroup>
              <FieldGroup label="Expression">
                <Segmented label="Expression" value={expression} options={EXPRESSIONS} onChange={setExpression} />
              </FieldGroup>
              <FieldGroup label="Background">
                <Segmented label="Background" value={bg} options={BACKGROUNDS} onChange={setBg} />
              </FieldGroup>
            </div>
          </Section>

          <Section title="Body" testId="body">
            <div className="grid gap-3">
              <FieldGroup label="Frame">
                <Segmented label="Frame" value={settings.frame ?? 'male'} options={FRAMES} onChange={(v: BodyFrame) => setSettings({ ...settings, frame: v })} fmt={(f) => (f === 'male' ? 'Male' : 'Female')} />
              </FieldGroup>
              <FieldGroup label="Dress">
                <Segmented label="Dress" value={settings.dress ?? 'gear'} options={DRESSES} onChange={(v: HeroDress) => setSettings({ ...settings, dress: v })} />
              </FieldGroup>
              <FieldGroup label="Physique preset">
                <Segmented label="Physique preset" value={preset} options={PHYSIQUE_PRESETS.map((p) => p.id)}
                  onChange={(id) => { setPreset(id); setSettings((s) => ({ ...s, physique: clonePhysique(physiquePreset(id)) })); }}
                  fmt={(id) => PHYSIQUE_PRESETS.find((p) => p.id === id)?.label ?? id} />
              </FieldGroup>
              {REGIONS.map((r) => (
                <fieldset key={r.id} className="grid gap-2 border-t border-line pt-2" data-testid={`region-${r.id}`}>
                  <legend className="text-xs text-parchment-dim uppercase tracking-wider pr-2">{r.label}</legend>
                  {r.groups.map((g) => (
                    <div key={g} className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                      {(['size', 'definition'] as const).map((kind) => {
                        const v = settings.physique?.[kind][g] ?? 0;
                        const label = `${GROUP_LABELS[g]} ${kind}`;
                        return (
                          <label key={kind} className="block">
                            <span className="flex justify-between text-sm"><span>{label}</span><output className="font-pixel text-parchment-dim">{Math.round(v * 100)}</output></span>
                            <input type="range" min={0} max={100} step={1} value={Math.round(v * 100)} aria-label={label} aria-valuetext={`${Math.round(v * 100)} percent`}
                              className="block w-full h-11 accent-gold" data-testid={`phys-${kind}-${g}`}
                              onChange={(e) => setSettings((s) => ({ ...s, physique: withGroup(s.physique ?? physiquePreset(preset), kind, g as MuscleGroup, Number(e.target.value) / 100) }))} />
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </fieldset>
              ))}
              <button type="button" className={`${BTN} ${BTN_OFF}`} data-testid="body-reset"
                onClick={() => { setPreset('novice'); setSettings((s) => ({ ...s, frame: 'male', dress: 'gear', physique: clonePhysique(physiquePreset('novice')) })); }}>Reset body</button>
            </div>
          </Section>

          <Section title="Equipment" testId="equipment">
            <div className="grid gap-2">
              {EQUIP_SLOTS.map((s) => {
                const list = catalogue.filter((i) => i.slot === s);
                const mine = list.filter((i) => artistIds.has(i.id));
                const builtin = list.filter((i) => !artistIds.has(i.id));
                return (
                  <Field key={s} label={s}>
                    <select className={SELECT} value={settings.equipment[s] ?? ''} onChange={(e) => equip(s, e.target.value)} data-testid={`equip-${s}`}>
                      <option value="">None</option>
                      {mine.length > 0 && <optgroup label="Artist">{mine.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>}
                      <optgroup label="Built-in">{builtin.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>
                    </select>
                  </Field>
                );
              })}
              <button type="button" className={`${BTN} ${BTN_OFF}`} onClick={() => setSettings((s) => ({ ...s, equipment: {} }))}>Unequip everything</button>
            </div>
          </Section>

          <Section title="Checks" testId="validation">
            <p className="text-sm mb-2" data-testid="validation-summary">
              {registry ? `${artistItems.length} artist item${artistItems.length === 1 ? '' : 's'} loaded, ${problems.length} problem${problems.length === 1 ? '' : 's'}.` : 'Scanning…'}
            </p>
            {registry && problems.length === 0 && <p className="text-sm text-ok">All good. Nothing to fix.</p>}
            <ul className="grid gap-2">
              {problems.map((p) => {
                const x = explainProblem(p);
                return (
                  <li key={p} className="rounded-sm border border-danger/60 bg-ink-3 p-2 text-sm" data-testid="problem">
                    <p className="text-danger">{x.what}</p>
                    <p className="text-parchment-dim mt-1"><span className="text-parchment">To fix: </span>{x.fix}</p>
                    <p className="font-pixel text-xs text-parchment-dim mt-1 break-words">{x.problem}</p>
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
      </div>
    </main>
  );
}
