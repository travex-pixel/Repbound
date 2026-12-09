import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SLOTS } from '../../src/assets/schema';
import { scaffold } from '../../scripts/new-item';
import { validateAssets } from '../../scripts/validate-assets';

describe('npm run new:item scaffold', () => {
  it('creates a folder that passes validation for every slot', async () => {
    const root = mkdtempSync(join(tmpdir(), 'rb-scaffold-'));
    const assets = join(root, 'public/assets');
    mkdirSync(assets, { recursive: true });
    try {
      for (const slot of SLOTS) scaffold(`test-${slot}`, slot, assets);
      const report = await validateAssets(assets, root);
      expect(report.errors).toEqual([]);
      expect(report.items).toBe(SLOTS.length);
      expect(JSON.parse(readFileSync(join(assets, 'equipment/test-weapon/item.json'), 'utf8')).weaponKind).toBe('sword');
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
  it('refuses bad ids, bad slots and existing folders', () => {
    const root = mkdtempSync(join(tmpdir(), 'rb-scaffold-'));
    try {
      expect(() => scaffold('Bad_Id', 'back', root)).toThrow(/lowercase/);
      expect(() => scaffold('ok-id', 'cloak', root)).toThrow(/not valid/);
      scaffold('ok-id', 'back', root);
      expect(() => scaffold('ok-id', 'back', root)).toThrow(/already exists/);
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
});
