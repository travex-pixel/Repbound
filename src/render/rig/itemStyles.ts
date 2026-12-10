import type { EquipSlot, FamilyId } from '../../core/types';
import { mix } from '../engine/math';
import type { Pal } from './palettes';

export type ItemShape =
  | 'helm' | 'hood' | 'band'
  | 'plate' | 'vest' | 'coat' | 'gi'
  | 'bracers' | 'gauntlets' | 'wraps'
  | 'greaves' | 'trousers'
  | 'boots'
  | 'cape' | 'banner'
  | 'sword' | 'hammer' | 'axe' | 'twinblades' | 'staff' | 'fists';

export interface ItemColors {
  main: string;
  shade: string;
  trim: string;
  accent?: string;
}
export interface ItemStyle {
  shape: ItemShape;
  colors: ItemColors;
}

const C = (main: string, trim: string, accent?: string): ItemColors => ({ main, shade: mix(main, '#1b1030', 0.32), trim, accent });

/**
 * itemId -> look. Extend freely: an id that is not listed still draws (see resolveStyle). The Artist Studio
 * replaces these procedural placeholders with PNG layers, so this table is a placeholder art direction only.
 */
export const ITEM_STYLES: Record<string, ItemStyle> = {
  'iron-plate': { shape: 'plate', colors: C('#7c8696', '#e8b75a') },
  'iron-vest': { shape: 'vest', colors: C('#8a5a36', '#e8b75a') },
  'gale-coat': { shape: 'coat', colors: C('#3fb8b0', '#c9d3d8') },
  'flow-gi': { shape: 'gi', colors: C('#efe6cf', '#d9a945', '#8e6fc4') },
  'iron-helm': { shape: 'helm', colors: C('#7c8696', '#b8743a') },
  'gale-hood': { shape: 'hood', colors: C('#2f9a96', '#c9d3d8') },
  'flow-band': { shape: 'band', colors: C('#d9a945', '#efe6cf') },
  'iron-gauntlets': { shape: 'gauntlets', colors: C('#7c8696', '#b8743a') },
  'leather-bracers': { shape: 'bracers', colors: C('#7a5638', '#e8b75a') },
  'cloth-wraps': { shape: 'wraps', colors: C('#e6dcc4', '#9a8d6c') },
  'iron-greaves': { shape: 'greaves', colors: C('#7c8696', '#b8743a') },
  'wind-trousers': { shape: 'trousers', colors: C('#2c3b5c', '#c9d3d8') },
  'traveller-boots': { shape: 'boots', colors: C('#7a5638', '#563a24') },
  'ember-cape': { shape: 'cape', colors: C('#a23a2a', '#e8b75a') },
  'guild-banner': { shape: 'banner', colors: C('#6a3fa0', '#d9a945') },
  'forge-sword': { shape: 'sword', colors: C('#cfd6dc', '#b8743a') },
  'forge-hammer': { shape: 'hammer', colors: C('#7c8696', '#b8743a') },
  'galesteel-twinblades': { shape: 'twinblades', colors: C('#c9d3d8', '#3fb8b0') },
  'storm-twinblades': { shape: 'twinblades', colors: C('#e8f7ff', '#3fb8b0') },
  'lotus-staff': { shape: 'staff', colors: C('#a77f2c', '#8e6fc4', '#c9a8ff') },
};

const SHAPES: Record<EquipSlot, ItemShape[]> = {
  head: ['helm', 'hood', 'band'],
  body: ['plate', 'vest', 'coat', 'gi'],
  arms: ['bracers', 'gauntlets', 'wraps'],
  legs: ['greaves', 'trousers'],
  feet: ['boots'],
  back: ['cape', 'banner'],
  weapon: ['sword', 'hammer', 'axe', 'twinblades', 'staff', 'fists'],
};

function hashId(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const FAMILY_HINTS: [RegExp, FamilyId][] = [[/iron|forge|anvil|ember|titan|steel|plate/, 'iron'], [/gale|wind|storm|tempest|zephyr|runner/, 'gale'], [/flow|lotus|sage|monk|mist|jade/, 'flow']];
const FAMILY_COLORS: Record<FamilyId, ItemColors> = {
  iron: C('#7c8696', '#b8743a'),
  gale: C('#3fb8b0', '#c9d3d8'),
  flow: C('#efe6cf', '#d9a945', '#8e6fc4'),
};

/**
 * Style for an item id: the table entry; otherwise a family guess from keywords in the id (iron/gale/flow),
 * else the hero's own palette. The shape is hashed from the id among those that fit the slot (weapons use the
 * look's weaponKind). `tint` (PartLayer.tint) overrides the main colour. Legendary-sounding ids get gold trim.
 */
export function resolveStyle(itemId: string, slot: EquipSlot, pal: Pal, tint?: string, weaponKind?: ItemShape): ItemStyle {
  const listed = ITEM_STYLES[itemId];
  let shape: ItemShape;
  let colors: ItemColors;
  if (listed && SHAPES[slot].includes(listed.shape)) {
    shape = listed.shape;
    colors = listed.colors;
  } else {
    const opts = SHAPES[slot];
    shape = slot === 'weapon' && weaponKind ? weaponKind : opts[hashId(itemId) % opts.length];
    const hint = FAMILY_HINTS.find(([re]) => re.test(itemId));
    colors = hint ? FAMILY_COLORS[hint[1]] : C(pal.family === 'balanced' ? pal.p : pal.s, pal.p, pal.a);
    if (/legend|ascend|mythic|crown|royal/.test(itemId)) colors = { ...colors, trim: '#f2c55c' };
  }
  if (slot === 'weapon' && weaponKind) shape = weaponKind;
  if (tint) colors = { ...colors, main: tint, shade: mix(tint, '#1b1030', 0.32) };
  return { shape, colors };
}
