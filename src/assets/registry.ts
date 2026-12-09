/// <reference types="vite/client" />
// Runtime asset registry (browser / Vite). Invalid manifests are skipped and reported, never thrown.
import type { ItemDef } from '../core/types';
import { validateItemManifest, validatePartsManifest, type SpriteMeta } from './schema';

export interface SpriteInfo extends SpriteMeta { url: string }

export interface AssetRegistry {
  /** Validated items from assets/equipment/*, in folder-name order. */
  items(): ItemDef[];
  /** Metadata for a `png:equipment/<id>/<file>.png` sprite id, or null if unknown. */
  spriteMeta(spriteId: string): SpriteInfo | null;
  /** Load (and cache) the image for a sprite id. Rejects if unknown or the image fails to load. */
  loadImage(spriteId: string): Promise<HTMLImageElement>;
  /** Optional PNG overrides for body painters, from assets/characters/hero/parts.json. */
  bodyOverrides(): Record<string, SpriteInfo>;
  /** Human-readable problems found while loading (skipped manifests, missing PNGs). */
  problems(): string[];
}

const unwrap = (m: unknown): unknown =>
  typeof m === 'object' && m !== null && 'default' in m ? (m as { default: unknown }).default : m;

/** Pure factory: `jsonModules` keyed by '/assets/...json', `pngUrls` keyed by '/assets/...png'. */
export function createRegistry(
  jsonModules: Record<string, unknown>,
  pngUrls: Record<string, string>,
  loader: (url: string) => Promise<HTMLImageElement> = defaultLoader,
): AssetRegistry {
  const problems: string[] = [];
  const items: ItemDef[] = [];
  const sprites = new Map<string, SpriteInfo>();
  const seen = new Set<string>();

  const itemPaths = Object.keys(jsonModules)
    .map((k) => ({ key: k, m: /^\/?assets\/equipment\/([^/]+)\/item\.json$/.exec(k) }))
    .filter((x): x is { key: string; m: RegExpExecArray } => x.m !== null)
    .sort((a, b) => (a.m[1] < b.m[1] ? -1 : 1));

  for (const { key, m } of itemPaths) {
    const folder = m[1];
    const r = validateItemManifest(unwrap(jsonModules[key]), folder);
    if (!r.ok) { problems.push(...r.errors); continue; }
    const { sprites: meta, ...item } = r.value;
    if (seen.has(item.id)) { problems.push(`assets/equipment/${folder}/item.json: duplicate item id "${item.id}"; skipped`); continue; }
    const infos: [string, SpriteInfo][] = [];
    let missing = false;
    for (const [file, sm] of Object.entries(meta)) {
      const url = pngUrls[`/assets/equipment/${folder}/${file}`] ?? pngUrls[`assets/equipment/${folder}/${file}`];
      if (!url) { problems.push(`assets/equipment/${folder}/item.json: sprite file "${file}" was not found; item skipped`); missing = true; break; }
      infos.push([`png:equipment/${folder}/${file}`, { ...sm, url }]);
    }
    if (missing) continue;
    seen.add(item.id);
    items.push(item);
    for (const [id, info] of infos) sprites.set(id, info);
  }

  const overrides: Record<string, SpriteInfo> = {};
  const partsKey = Object.keys(jsonModules).find((k) => /^\/?assets\/characters\/hero\/parts\.json$/.test(k));
  if (partsKey) {
    const r = validatePartsManifest(unwrap(jsonModules[partsKey]));
    if (!r.ok) problems.push(...r.errors);
    else for (const [pid, p] of Object.entries(r.value)) {
      const url = pngUrls[`/assets/characters/hero/${p.file}`] ?? pngUrls[`assets/characters/hero/${p.file}`];
      if (!url) problems.push(`assets/characters/hero/parts.json: part "${pid}" file "${p.file}" was not found; ignored`);
      else overrides[pid] = { url, pivot: p.pivot, size: p.size };
    }
  }

  const cache = new Map<string, Promise<HTMLImageElement>>();
  return {
    items: () => items.map((i) => ({ ...i })),
    spriteMeta: (id) => sprites.get(id) ?? null,
    loadImage(id) {
      const info = sprites.get(id);
      if (!info) return Promise.reject(new Error(`Unknown sprite "${id}"`));
      let p = cache.get(id);
      if (!p) { p = loader(info.url); p.catch(() => cache.delete(id)); cache.set(id, p); }
      return p;
    },
    bodyOverrides: () => ({ ...overrides }),
    problems: () => [...problems],
  };
}

function defaultLoader(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image ${url}`));
    img.src = url;
  });
}

let shared: AssetRegistry | null = null;
/** The game's registry, built once from the Vite globs. Browser/Vite only. */
export function getRegistry(): AssetRegistry {
  if (!shared) {
    const json = import.meta.glob('/assets/**/*.json', { eager: true }) as Record<string, unknown>;
    const png = import.meta.glob('/assets/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
    shared = createRegistry(json, png);
  }
  return shared;
}
