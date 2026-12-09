// Write public/assets/index.json (D15).  Usage: tsx scripts/asset-index.ts [assetsDir]
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildAssetIndex } from '../src/assets/indexer';

const dir = resolve(process.argv[2] ?? 'public/assets');
const index = buildAssetIndex(dir);
writeFileSync(join(dir, 'index.json'), JSON.stringify(index) + '\n');
console.log(`asset index: ${Object.keys(index.json).length} manifests, ${index.png.length} PNGs -> ${join(dir, 'index.json')}`);
