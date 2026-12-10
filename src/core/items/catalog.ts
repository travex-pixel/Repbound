// Item and ability catalogue (data only). Sprite ids are 'proc:<slot>.<itemId>': the renderer paints
// one procedural sprite per item and draws it on every bone the item covers (the layer names the bone).
// Boss drops use bossId 'anvilheart:<tier>' (tier 1 Dormant, 2 Awakened, 3 Unbound).
import type { AbilityDef, BoneId, EquipSlot, ItemDef, ItemRarity, StatBonus } from '../types';

const BONES: Record<EquipSlot, BoneId[]> = {
  body: ['chest', 'pelvis'],
  arms: ['forearmF', 'forearmB'],
  legs: ['thighF', 'thighB', 'shinF', 'shinB'],
  feet: ['footF', 'footB'],
  head: ['head'],
  back: ['cape'],
  weapon: ['weapon'],
};

type Spec = Pick<ItemDef, 'id' | 'name' | 'slot' | 'rarity' | 'stats' | 'description' | 'unlock'> & {
  family?: ItemDef['family'];
  weaponKind?: ItemDef['weaponKind'];
  bones?: BoneId[]; // override the slot's default bones
};

function item(s: Spec): ItemDef {
  const bones = s.bones ?? BONES[s.slot];
  const weapon = s.slot === 'weapon';
  const behind = s.slot === 'back';
  const def: ItemDef = {
    id: s.id,
    name: s.name,
    slot: s.slot,
    rarity: s.rarity,
    stats: s.stats,
    description: s.description,
    unlock: s.unlock,
    layers: bones.map((bone) => ({
      bone,
      sprite: `proc:${s.slot}.${s.id}`,
      z: behind ? -1 : 1,
      morph: !weapon,
    })),
  };
  if (s.family) def.family = s.family;
  if (s.weaponKind) def.weaponKind = s.weaponKind;
  return def;
}

const r = (rarity: ItemRarity, stats: StatBonus) => ({ rarity, stats });

export const ITEMS: ItemDef[] = [
  // Starters
  item({ id: 'training-wraps', name: 'Training Wraps', slot: 'arms', ...r('common', { hp: 2 }), unlock: { kind: 'starter' },
    description: 'Cloth strips, frayed at the ends. Every legend wrapped their hands in something like this.' }),
  item({ id: 'patched-tunic', name: 'Patched Tunic', slot: 'body', ...r('common', { hp: 4 }), unlock: { kind: 'starter' },
    description: 'Mended twice, loved once. It smells faintly of woodsmoke.' }),
  item({ id: 'worn-trousers', name: 'Worn Trousers', slot: 'legs', ...r('common', { hp: 2 }), unlock: { kind: 'starter' },
    description: 'Soft at the knees from a hundred kneeling beside the fire.' }),
  item({ id: 'road-boots', name: 'Road Boots', slot: 'feet', ...r('common', { spd: 0.01 }), unlock: { kind: 'starter' },
    description: 'Resoled by a stranger who refused payment.' }),
  item({ id: 'oak-training-sword', name: 'Oak Training Sword', slot: 'weapon', ...r('common', { atk: 1 }), unlock: { kind: 'starter' },
    weaponKind: 'sword', description: 'Dull by design. It forgives mistakes, which is the point.' }),

  // Hero level
  item({ id: 'ember-wraps', name: 'Ember Wraps', slot: 'arms', ...r('common', { atk: 1, hp: 3 }), unlock: { kind: 'level', level: 2 },
    description: 'Dipped in forge-ash. They never quite stop feeling warm.' }),
  item({ id: 'hearthguard-vest', name: 'Hearthguard Vest', slot: 'body', ...r('uncommon', { hp: 8, def: 1 }), unlock: { kind: 'level', level: 4 },
    description: 'Quilted by the folk who keep the Hearth lit through winter.' }),
  item({ id: 'wayfarer-cap', name: "Wayfarer's Cap", slot: 'head', ...r('uncommon', { hp: 5, dodge: 0.005 }), unlock: { kind: 'level', level: 6 },
    description: 'A brim wide enough for rain and good for long roads.' }),
  item({ id: 'wanderers-cloak', name: "Wanderer's Cloak", slot: 'back', ...r('uncommon', { hp: 6, stamina: 3 }), unlock: { kind: 'level', level: 8 },
    description: 'Grey as the road at dusk. It remembers every mile.' }),
  item({ id: 'trailwarden-trousers', name: 'Trailwarden Trousers', slot: 'legs', ...r('rare', { hp: 12, def: 2, stamina: 4 }), unlock: { kind: 'level', level: 10 },
    description: 'Cut for climbing, stitched for the long haul.' }),

  // Iron family tiers
  item({ id: 'ember-cleaver', name: 'Ember Cleaver', slot: 'weapon', family: 'iron', ...r('uncommon', { atk: 4 }), unlock: { kind: 'familyTier', family: 'iron', tier: 1 },
    weaponKind: 'axe', description: 'Its edge glows faintly after a heavy swing.' }),
  item({ id: 'forgeplate', name: 'Forgeplate', slot: 'body', family: 'iron', ...r('rare', { hp: 18, def: 4, atk: 1 }), unlock: { kind: 'familyTier', family: 'iron', tier: 2 },
    description: 'Hammered one plate at a time, each dent a lesson.' }),
  item({ id: 'anvil-step-greaves', name: 'Anvil-Step Greaves', slot: 'feet', family: 'iron', ...r('epic', { hp: 14, def: 5 }), unlock: { kind: 'familyTier', family: 'iron', tier: 3 },
    description: 'Heavy enough that the ground learns your name.' }),

  // Gale family tiers
  item({ id: 'gale-hood', name: 'Gale Hood', slot: 'head', family: 'gale', ...r('uncommon', { dodge: 0.01, spd: 0.01 }), unlock: { kind: 'familyTier', family: 'gale', tier: 1 },
    description: 'The wind finds the hem before you do.' }),
  item({ id: 'stride-boots', name: 'Stride Boots', slot: 'feet', family: 'gale', ...r('uncommon', { spd: 0.02, stamina: 4 }), unlock: { kind: 'familyTier', family: 'gale', tier: 1 },
    description: 'Light soles that ask nothing of a hard road.' }),
  item({ id: 'windrunner-sash', name: 'Windrunner Sash', slot: 'body', family: 'gale', ...r('rare', { hp: 10, dodge: 0.015, spd: 0.02 }), unlock: { kind: 'familyTier', family: 'gale', tier: 2 },
    description: 'Knotted at the hip. It streams behind you like a promise.' }),
  item({ id: 'galesteel-twinblades', name: 'Galesteel Twinblades', slot: 'weapon', family: 'gale', ...r('epic', { atk: 6, crit: 0.02, spd: 0.03 }), unlock: { kind: 'familyTier', family: 'gale', tier: 3 },
    weaponKind: 'twinblades', bones: ['weapon', 'handB'], description: 'Two edges that sing in opposite keys.' }),

  // Flow family tiers
  item({ id: 'lotus-wraps', name: 'Lotus Wraps', slot: 'arms', family: 'flow', ...r('uncommon', { crit: 0.01, stamina: 3 }), unlock: { kind: 'familyTier', family: 'flow', tier: 1 },
    description: 'Pale cloth that holds its shape and your breath steady.' }),
  item({ id: 'ivory-band', name: 'Ivory Band', slot: 'head', family: 'flow', ...r('uncommon', { crit: 0.01, dodge: 0.01 }), unlock: { kind: 'familyTier', family: 'flow', tier: 1 },
    description: 'A plain band. Wearing it quiets the noise.' }),
  item({ id: 'disciples-gi', name: "Disciple's Gi", slot: 'body', family: 'flow', ...r('rare', { hp: 12, def: 2, dodge: 0.01, stamina: 5 }), unlock: { kind: 'familyTier', family: 'flow', tier: 2 },
    description: 'Loose where you need room, snug where you need focus.' }),
  item({ id: 'balance-staff', name: 'Balance Staff', slot: 'weapon', family: 'flow', ...r('epic', { atk: 5, def: 3, crit: 0.02 }), unlock: { kind: 'familyTier', family: 'flow', tier: 3 },
    weaponKind: 'staff', description: 'Straight, smooth, and exactly as patient as you are.' }),

  // Boss drops
  item({ id: 'emberheart-gauntlets', name: 'Emberheart Gauntlets', slot: 'arms', family: 'iron', ...r('rare', { hp: 10, atk: 3, def: 2 }), unlock: { kind: 'boss', bossId: 'anvilheart:1' },
    bones: ['forearmF', 'forearmB', 'handF', 'handB'], description: 'Pulled from a still-burning core. They hum when you make a fist.' }),
  item({ id: 'anvilbreaker', name: 'Anvilbreaker', slot: 'weapon', family: 'iron', ...r('epic', { atk: 8, hp: 10 }), unlock: { kind: 'boss', bossId: 'anvilheart:2' },
    weaponKind: 'hammer', description: 'The Guardian’s own hammer, taken from its slack grip.' }),
  item({ id: 'keepbanner', name: 'Keepbanner', slot: 'back', ...r('legendary', { hp: 25, def: 6, atk: 2 }), unlock: { kind: 'boss', bossId: 'anvilheart:3' },
    description: 'A champion’s banner, worn as a cape. The Keep stands behind you.' }),
];

export const ABILITIES: AbilityDef[] = [
  { id: 'forge-strike', name: 'Forge Strike', family: 'core', tier: 0, kind: 'signature',
    description: 'Gather the forge-heat into one charged, heavy blow.' },
  { id: 'ember-cleave', name: 'Ember Cleave', family: 'iron', tier: 1, kind: 'active',
    description: 'A heavy cut that cracks armour.' },
  { id: 'bulwark', name: 'Bulwark', family: 'iron', tier: 2, kind: 'passive',
    description: 'Blocked blows restore stamina.' },
  { id: 'forgefall', name: 'Forgefall', family: 'iron', tier: 3, kind: 'signature',
    description: 'Leap high and slam down with the weight of the anvil.' },
  { id: 'gale-step', name: 'Gale Step', family: 'gale', tier: 1, kind: 'active',
    description: 'Slip a blow, then answer with a quick strike.' },
  { id: 'second-wind', name: 'Second Wind', family: 'gale', tier: 2, kind: 'passive',
    description: 'At 30% stamina, a surge of breath brings you back.' },
  { id: 'tempest-rush', name: 'Tempest Rush', family: 'gale', tier: 3, kind: 'signature',
    description: 'A five-hit dash that leaves only wind behind.' },
  { id: 'riposte', name: 'Riposte', family: 'flow', tier: 1, kind: 'active',
    description: 'Take a counter stance and punish the first mistake.' },
  { id: 'centred-mind', name: 'Centred Mind', family: 'flow', tier: 2, kind: 'passive',
    description: 'After a dodge, your next strike lands true.' },
  { id: 'lotus-cascade', name: 'Lotus Cascade', family: 'flow', tier: 3, kind: 'signature',
    description: 'A precise flurry, petal after petal.' },
];
