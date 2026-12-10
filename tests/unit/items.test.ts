import { afterEach, describe, expect, it } from 'vitest';
import { ABILITIES, ITEMS } from '../../src/core/items/catalog';
import {
  availableAbilities, clearRegisteredItems, equipItem, equippedItemDefs, getItem, grantItem, itemUnlocksFor,
  registerItems, syncProgressionItems, unequipItem, validateLoadout,
} from '../../src/core/items/inventory';
import { newSave } from '../../src/core/save/schema';
import { EQUIP_SLOTS } from '../../src/core/types';
import type { BoneId, FamilyRecord, ItemDef } from '../../src/core/types';

const NOW = '2026-12-09T07:30:00+10:00';
const hero = { name: 'Test', appearance: { skinTone: 0, hairColor: 0, hairStyle: 0, build: 0.5, eyeColor: 0 }, createdAt: NOW };
const tiers = (iron = 0, gale = 0, flow = 0): FamilyRecord => ({ iron, gale, flow });
const prog = (level: number, t: FamilyRecord = tiers()) => ({ level, familyTier: t });

const BONES: BoneId[] = ['root', 'pelvis', 'chest', 'neck', 'head', 'upperArmF', 'forearmF', 'handF', 'upperArmB', 'forearmB', 'handB',
  'thighF', 'shinF', 'footF', 'thighB', 'shinB', 'footB', 'weapon', 'cape'];

afterEach(() => clearRegisteredItems());

describe('catalogue integrity', () => {
  it('has unique item ids and about 20 items', () => {
    const ids = ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(20);
  });
  it('the five visible base slots have a starter (head and back start empty)', () => {
    for (const slot of ['weapon', 'body', 'arms', 'legs', 'feet'] as const) {
      expect(ITEMS.some((i) => i.slot === slot && i.unlock.kind === 'starter'), slot).toBe(true);
    }
  });
  it('layers use valid bones and proc:<slot>.<id> sprite ids', () => {
    for (const it of ITEMS) {
      expect(it.layers.length, it.id).toBeGreaterThan(0);
      for (const l of it.layers) {
        expect(BONES).toContain(l.bone);
        expect(l.sprite).toBe(`proc:${it.slot}.${it.id}`);
        expect(l.z).toBe(it.slot === 'back' ? -1 : 1);
        expect(l.morph).toBe(it.slot !== 'weapon');
      }
      expect(new Set(it.layers.map((l) => l.bone)).size).toBe(it.layers.length);
    }
  });
  it('weapons have weaponKind, others do not; stats stay modest', () => {
    for (const it of ITEMS) {
      expect(!!it.weaponKind, it.id).toBe(it.slot === 'weapon');
      expect(EQUIP_SLOTS).toContain(it.slot);
      expect(it.stats.hp ?? 0).toBeLessThanOrEqual(25);
      expect(it.stats.atk ?? 0).toBeLessThanOrEqual(8);
      expect(it.stats.def ?? 0).toBeLessThanOrEqual(6);
      expect(it.description.length).toBeLessThan(120);
    }
  });
  it('attaches Galesteel Twinblades to the weapon grip and the other hand', () => {
    expect(getItem('galesteel-twinblades')?.layers.map(layer => layer.bone)).toEqual(['weapon', 'handB']);
  });
  it('has exactly the specified abilities', () => {
    expect(ABILITIES.map((a) => a.id).sort()).toEqual(
      ['bulwark', 'centred-mind', 'ember-cleave', 'forge-strike', 'forgefall', 'gale-step', 'lotus-cascade', 'riposte', 'second-wind', 'tempest-rush'].sort());
    for (const id of ['forge-strike', 'forgefall', 'tempest-rush', 'lotus-cascade']) {
      expect(ABILITIES.find((a) => a.id === id)!.kind).toBe('signature');
    }
  });
});

describe('inventory', () => {
  it('unlocks by level and family tier', () => {
    expect(itemUnlocksFor(prog(1))).toEqual([]);
    expect(itemUnlocksFor(prog(2))).toEqual(['ember-wraps']);
    expect(itemUnlocksFor(prog(8, tiers(1)))).toContain('ember-cleaver');
    expect(itemUnlocksFor(prog(1, tiers(0, 3)))).toEqual(expect.arrayContaining(['gale-hood', 'galesteel-twinblades']));
  });
  it('sync is idempotent and uids are deterministic', () => {
    const s0 = newSave('player', hero, NOW);
    const s1 = syncProgressionItems(s0, prog(4), NOW);
    const s2 = syncProgressionItems(s1, prog(4), '2026-12-10T00:00:00+10:00');
    expect(s2).toEqual(s1);
    expect(s1.inventory.map((o) => o.uid)).toEqual(expect.arrayContaining(['ember-wraps#1', 'hearthguard-vest#1']));
  });
  it('removes progression items no longer earned, falls back to the starter, keeps boss items', () => {
    let s = syncProgressionItems(newSave('player', hero, NOW), prog(4), NOW);
    s = grantItem(s, 'emberheart-gauntlets', 'boss', NOW);
    s = equipItem(s, 'ember-wraps#1');
    s = equipItem(s, 'hearthguard-vest#1');
    const back = syncProgressionItems(s, prog(1), NOW);
    expect(back.inventory.some((o) => o.itemId === 'ember-wraps')).toBe(false);
    expect(back.inventory.some((o) => o.itemId === 'emberheart-gauntlets')).toBe(true);
    expect(back.inventory.filter((o) => o.source === 'starter')).toHaveLength(5);
    expect(back.equipped.arms).toBe('training-wraps#1');
    expect(back.equipped.body).toBe('patched-tunic#1');
  });
  it('does not duplicate or grant unknown items', () => {
    const s = newSave('player', hero, NOW);
    expect(grantItem(s, 'road-boots', 'progression', NOW)).toBe(s);
    expect(grantItem(s, 'no-such-item', 'boss', NOW)).toBe(s);
  });
  it('validates equip and unequip', () => {
    const s = syncProgressionItems(newSave('player', hero, NOW), prog(2), NOW);
    expect(equipItem(s, 'ghost#1')).toBe(s);
    const e = equipItem(s, 'ember-wraps#1');
    expect(e.equipped.arms).toBe('ember-wraps#1');
    expect(s.equipped.arms).toBe('training-wraps#1'); // input not mutated
    expect(equippedItemDefs(e).map((d) => d.id)).toContain('ember-wraps');
    expect(unequipItem(e, 'arms').equipped.arms).toBeUndefined();
  });
  it('registers manifest items at runtime', () => {
    const def: ItemDef = { id: 'test-hat', name: 'Test Hat', slot: 'head', rarity: 'common', stats: {}, description: 'x',
      layers: [{ bone: 'head', sprite: 'png:equipment/test-hat.png', z: 1 }], unlock: { kind: 'milestone', id: 'm' } };
    expect(getItem('test-hat')).toBeUndefined();
    expect(registerItems([def, { ...def, id: '' }])).toEqual(['test-hat']);
    const s = grantItem(newSave('player', hero, NOW), 'test-hat', 'pipeline-demo', NOW);
    expect(equippedItemDefs(equipItem(s, 'test-hat#1')).map((d) => d.id)).toContain('test-hat');
  });
});

describe('abilities and loadout', () => {
  it('unlocks by family tier', () => {
    expect(availableAbilities(prog(1)).map((a) => a.id)).toEqual(['forge-strike']);
    const ids = availableAbilities(prog(1, tiers(2, 0, 3))).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['ember-cleave', 'bulwark', 'riposte', 'lotus-cascade']));
    expect(ids).not.toContain('forgefall');
  });
  it('clamps loadouts', () => {
    const p = prog(1, tiers(3, 1, 0));
    const v = validateLoadout({ abilities: ['ember-cleave', 'gale-step', 'bulwark', 'riposte', 'ember-cleave'], signature: 'forgefall', tactic: 'aggressive' }, p);
    expect(v).toEqual({ abilities: ['ember-cleave', 'gale-step'], signature: 'forgefall', tactic: 'aggressive' });
    const locked = validateLoadout({ abilities: ['lotus-cascade'], signature: 'tempest-rush', tactic: 'bogus' as never }, p);
    expect(locked).toEqual({ abilities: [], signature: 'forge-strike', tactic: 'measured' });
  });
});
