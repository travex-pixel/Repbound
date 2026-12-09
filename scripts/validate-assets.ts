// Validate everything under public/assets/.  Usage: tsx scripts/validate-assets.ts [assetsDir]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPngInfo } from './png';
import { validateItemManifest, validatePartsManifest } from '../src/assets/schema';

export interface AssetReport { errors: string[]; notes: string[]; items: number; pngs: number }

const dirs = (p: string) => (existsSync(p) ? readdirSync(p).filter((n) => statSync(join(p, n)).isDirectory()).sort() : []);

function checkPng(file: string, rel: string, size: [number, number], errors: string[]): boolean {
  if (!existsSync(file)) { errors.push(`${rel}: file is missing`); return false; }
  try {
    const info = readPngInfo(readFileSync(file));
    if (!info.hasAlpha) { errors.push(`${rel}: PNG has no transparency (colour type ${info.colorType}); export as RGBA with a transparent background`); return false; }
    if (info.width !== size[0] || info.height !== size[1]) {
      errors.push(`${rel}: image is ${info.width}x${info.height} but the manifest says size [${size[0]}, ${size[1]}]`); return false;
    }
  } catch (e) { errors.push(`${rel}: not a valid PNG (${(e as Error).message})`); return false; }
  return true;
}

/** Find built-in item ids by importing src/core/items/catalog.ts, if it exists. */
async function builtinIds(repoRoot: string, notes: string[]): Promise<Set<string> | null> {
  const p = join(repoRoot, 'src/core/items/catalog.ts');
  if (!existsSync(p)) { notes.push('built-in item catalog not found (src/core/items/catalog.ts); duplicate check against built-ins skipped'); return null; }
  try {
    const mod = (await import(pathToFileURL(p).href)) as Record<string, unknown>;
    const ids = new Set<string>();
    const collect = (v: unknown) => {
      const list = Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [];
      for (const x of list) if (x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string' && 'slot' in x) ids.add((x as { id: string }).id);
    };
    for (const v of Object.values(mod)) collect(v);
    return ids;
  } catch (e) { notes.push(`could not load the built-in catalog (${(e as Error).message}); duplicate check against built-ins skipped`); return null; }
}

export async function validateAssets(assetsDir: string, repoRoot = resolve(assetsDir, '../..')): Promise<AssetReport> {
  const errors: string[] = [], notes: string[] = [];
  let items = 0, pngs = 0;
  const builtins = await builtinIds(repoRoot, notes);
  const seen = new Map<string, string>();

  for (const folder of dirs(join(assetsDir, 'equipment'))) {
    const manifest = join(assetsDir, 'equipment', folder, 'item.json');
    const rel = `assets/equipment/${folder}/item.json`;
    if (!existsSync(manifest)) { errors.push(`${rel}: missing (every folder under equipment/ needs an item.json)`); continue; }
    let raw: unknown;
    try { raw = JSON.parse(readFileSync(manifest, 'utf8')); } catch (e) { errors.push(`${rel}: not valid JSON (${(e as Error).message})`); continue; }
    const r = validateItemManifest(raw, folder);
    if (!r.ok) { errors.push(...r.errors); continue; }
    items++;
    const id = r.value.id;
    if (seen.has(id)) errors.push(`${rel}: duplicate item id "${id}" (also in ${seen.get(id)})`);
    else seen.set(id, rel);
    if (builtins?.has(id)) errors.push(`${rel}: item id "${id}" is already a built-in item`);
    for (const [file, meta] of Object.entries(r.value.sprites)) {
      pngs++;
      checkPng(join(assetsDir, 'equipment', folder, file), `assets/equipment/${folder}/${file}`, meta.size, errors);
    }
  }

  const parts = join(assetsDir, 'characters/hero/parts.json');
  if (existsSync(parts)) {
    try {
      const r = validatePartsManifest(JSON.parse(readFileSync(parts, 'utf8')));
      if (!r.ok) errors.push(...r.errors);
      else for (const [id, p] of Object.entries(r.value)) {
        pngs++;
        checkPng(join(assetsDir, 'characters/hero', p.file), `assets/characters/hero/${p.file} (part "${id}")`, p.size, errors);
      }
    } catch (e) { errors.push(`assets/characters/hero/parts.json: not valid JSON (${(e as Error).message})`); }
  }
  return { errors, notes, items, pngs };
}

if (!process.env.VITEST) {
  const dir = resolve(process.argv[2] ?? 'public/assets');
  const report = await validateAssets(dir);
  for (const n of report.notes) console.log(`note: ${n}`);
  for (const e of report.errors) console.log(`ERROR ${e}`);
  const summary = `${report.items} items, ${report.pngs} PNGs checked, ${report.errors.length} errors`;
  console.log(report.errors.length ? `FAIL: ${summary}` : `PASS: ${summary}`);
  process.exit(report.errors.length ? 1 : 0);
}
