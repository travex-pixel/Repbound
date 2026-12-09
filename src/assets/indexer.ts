// Node only. The runtime asset index (D15): every manifest under public/assets inlined, plus PNG paths.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export interface AssetIndex {
  version: 1;
  /** Parsed JSON manifests keyed by URL path ('/assets/...json'). Unparseable files map to null. */
  json: Record<string, unknown>;
  /** URL paths of every PNG ('/assets/...png'). */
  png: string[];
}

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const p = join(/*turbopackIgnore: true*/ dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function buildAssetIndex(assetsDir: string): AssetIndex {
  const index: AssetIndex = { version: 1, json: {}, png: [] };
  for (const file of walk(assetsDir)) {
    const url = '/assets/' + relative(assetsDir, file).split(sep).join('/');
    if (url === '/assets/index.json') continue;
    if (url.endsWith('.json')) {
      try { index.json[url] = JSON.parse(readFileSync(file, 'utf8')); } catch { index.json[url] = null; }
    } else if (url.endsWith('.png')) index.png.push(url);
  }
  return index;
}
