// Scaffold a valid equipment folder.  Usage: npm run new:item -- <id> <slot> [assetsDir]
// Writes public/assets/equipment/<id>/item.json plus a blank, correctly sized transparent PNG per layer.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { writePng } from './png';
import { RARITIES, SLOTS } from '../src/assets/schema';
import type { BoneId, EquipSlot } from '../src/core/types';

interface Part { file: string; bone: BoneId; size: [number, number]; pivot: [number, number]; z: number; morph: boolean }

/** Starting size and pivot per slot, in game pixels. Pivot is the point that sits on the bone. */
export const TEMPLATES: Record<EquipSlot, Part[]> = {
  head: [{ file: 'head.png', bone: 'head', size: [24, 24], pivot: [12, 14], z: 1, morph: false }],
  body: [{ file: 'torso.png', bone: 'chest', size: [16, 18], pivot: [8, 2], z: 1, morph: true }],
  arms: [
    { file: 'forearm.png', bone: 'forearmF', size: [8, 10], pivot: [4, 0], z: 1, morph: true },
    { file: 'hand.png', bone: 'handF', size: [6, 6], pivot: [3, 1], z: 1, morph: true },
  ],
  legs: [{ file: 'thigh.png', bone: 'thighF', size: [8, 10], pivot: [4, 0], z: 1, morph: true }],
  feet: [{ file: 'foot.png', bone: 'footF', size: [10, 6], pivot: [3, 3], z: 1, morph: true }],
  back: [{ file: 'cape.png', bone: 'cape', size: [14, 22], pivot: [13, 1], z: -1, morph: false }],
  weapon: [{ file: 'weapon.png', bone: 'weapon', size: [8, 28], pivot: [4, 3], z: 1, morph: false }],
};

export function scaffold(id: string, slot: string, assetsDir: string): { dir: string; files: string[] } {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error(`id "${id}" must be lowercase letters, digits and single hyphens, like "dusk-mantle"`);
  if (!(SLOTS as readonly string[]).includes(slot)) throw new Error(`slot "${slot}" is not valid; use one of: ${SLOTS.join(', ')}`);
  const dir = join(assetsDir, 'equipment', id);
  if (existsSync(dir)) throw new Error(`${dir} already exists; pick another id or delete the folder first`);
  const parts = TEMPLATES[slot as EquipSlot];
  mkdirSync(dir, { recursive: true });
  const name = id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const item = {
    id, name, slot, rarity: RARITIES[0], stats: {}, description: 'Write one or two lines of flavour here.',
    unlock: { kind: 'level', level: 1 },
    ...(slot === 'weapon' ? { weaponKind: 'sword' } : {}),
    sprites: Object.fromEntries(parts.map((p) => [p.file, { pivot: p.pivot, size: p.size }])),
    layers: parts.map((p) => ({ bone: p.bone, sprite: `png:equipment/${id}/${p.file}`, z: p.z, ...(p.morph ? { morph: true } : {}) })),
  };
  const files = ['item.json'];
  writeFileSync(join(dir, 'item.json'), JSON.stringify(item, null, 2) + '\n');
  for (const p of parts) {
    writeFileSync(join(dir, p.file), writePng(p.size[0], p.size[1], new Uint8Array(p.size[0] * p.size[1] * 4)));
    files.push(p.file);
  }
  return { dir, files };
}

if (!process.env.VITEST && process.argv[1]?.endsWith('new-item.ts')) {
  const [id, slot, dir] = process.argv.slice(2);
  if (!id || !slot) {
    console.log(`Usage: npm run new:item -- <id> <slot>\nSlots: ${SLOTS.join(', ')}`);
    process.exit(1);
  }
  try {
    const r = scaffold(id, slot, resolve(dir ?? 'public/assets'));
    console.log(`Created ${r.dir}\n  ${r.files.join('\n  ')}\nNext: draw in the PNGs, edit item.json, then run npm run validate:assets and open /artist-preview.`);
  } catch (e) {
    console.log(`ERROR ${(e as Error).message}`);
    process.exit(1);
  }
}
