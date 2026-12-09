// Runtime asset registry (browser). Invalid manifests are skipped and reported, never thrown.
// Assets live in public/assets and are described by a generated index (D15).
import type { ItemDef } from '../core/types';
import { bodySpriteId, validateItemManifest, validatePartsManifest, type SpriteMeta } from './schema';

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
      else {
        overrides[pid] = { url, pivot: p.pivot, size: p.size };
        sprites.set(bodySpriteId(pid), overrides[pid]!);
      }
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

/** Shape of public/assets/index.json, written by scripts/asset-index.ts. */
export interface AssetIndexFile { version: 1; json: Record<string, unknown>; png: string[] }

/** Build a registry from an asset index. PNG paths are served as-is from public/. */
export function registryFromIndex(index: AssetIndexFile, loader?: (url: string) => Promise<HTMLImageElement>): AssetRegistry {
  const png: Record<string, string> = {};
  for (const url of index.png) png[url] = url;
  return createRegistry(index.json, png, loader);
}

const EMPTY: AssetIndexFile = { version: 1, json: {}, png: [] };
let shared: Promise<AssetRegistry> | null = null;

/**
 * The game's registry, fetched once. In development the index is rebuilt on every load by the
 * dev route, so a new item folder shows up after a refresh with no build step. A missing index
 * yields an empty registry (built-in items still work) and a reported problem.
 */
export function loadRegistry(fetcher: typeof fetch = fetch): Promise<AssetRegistry> {
  if (!shared) {
    shared = (async () => {
      const urls = process.env.NODE_ENV === 'development' ? ['/api/dev/assets-index', '/assets/index.json'] : ['/assets/index.json'];
      for (const url of urls) {
        try {
          const res = await fetcher(url, { cache: 'no-store' });
          if (res.ok) return registryFromIndex((await res.json()) as AssetIndexFile);
        } catch { /* try the next source */ }
      }
      const reg = registryFromIndex(EMPTY);
      return { ...reg, problems: () => ['asset index could not be loaded; only built-in items are available'] };
    })();
  }
  return shared;
}

/** Forget the cached registry (Artist Studio "rescan"). */
export function resetRegistry(): void { shared = null; }
