// Pure validation of artist asset manifests. No I/O, no DOM, never throws on bad input.
import type { BoneId, EquipSlot, ItemDef, ItemRarity, PartLayer } from '../core/types';

export const BONES: readonly BoneId[] = [
  'root', 'pelvis', 'chest', 'neck', 'head',
  'upperArmF', 'forearmF', 'handF', 'upperArmB', 'forearmB', 'handB',
  'thighF', 'shinF', 'footF', 'thighB', 'shinB', 'footB',
  'weapon', 'cape',
];
/** Body parts the hero rig paints and an artist may replace with a PNG via characters/hero/parts.json. */
export const BODY_PART_IDS: readonly BoneId[] = [
  'head', 'chest', 'pelvis', 'cape',
  'upperArmF', 'forearmF', 'handF', 'upperArmB', 'forearmB', 'handB',
  'thighF', 'shinF', 'footF', 'thighB', 'shinB', 'footB',
];
/** Frames a body part may be drawn for separately: `<bone>@<frame>` in parts.json. */
export const PART_FRAMES = ['male', 'female'] as const;
/** Splits `chest@female` into its bone and frame (frame is null for a generic part). */
export function splitPartId(id: string): { bone: string; frame: string | null } {
  const i = id.indexOf('@');
  return i < 0 ? { bone: id, frame: null } : { bone: id.slice(0, i), frame: id.slice(i + 1) };
}
/** Sprite id of a body-part override: `body:<part>` (generic) or `body:<bone>@<frame>`. */
export const bodySpriteId = (part: string): string => `body:${part}`;
export const SLOTS: readonly EquipSlot[] = ['weapon', 'head', 'body', 'arms', 'legs', 'feet', 'back'];
export const RARITIES: readonly ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const FAMILY_IDS = ['iron', 'gale', 'flow'] as const;
export const WEAPON_KINDS = ['sword', 'hammer', 'axe', 'twinblades', 'staff', 'fists'] as const;
export const STAT_MAX: Record<string, number> = { hp: 60, atk: 15, def: 12, crit: 0.08, dodge: 0.08, spd: 0.08, stamina: 30 };

/** Bones each slot may attach layers to. A slot must have at least one layer, and all layers must be in this set. */
export const SLOT_BONES: Record<EquipSlot, readonly BoneId[]> = {
  weapon: ['weapon', 'handF', 'handB'],
  head: ['head', 'neck'],
  body: ['chest', 'pelvis', 'neck', 'upperArmF', 'upperArmB'],
  arms: ['upperArmF', 'forearmF', 'handF', 'upperArmB', 'forearmB', 'handB'],
  legs: ['pelvis', 'thighF', 'shinF', 'thighB', 'shinB'],
  feet: ['footF', 'footB', 'shinF', 'shinB'],
  back: ['cape', 'chest'],
};
/** The bone a slot is expected to be centred on (at least one layer must use it). */
export const SLOT_PRIMARY_BONE: Record<EquipSlot, readonly BoneId[]> = {
  weapon: ['weapon'], head: ['head'], body: ['chest'], arms: ['upperArmF', 'forearmF', 'handF'],
  legs: ['thighF', 'thighB', 'pelvis'], feet: ['footF', 'footB'], back: ['cape'],
};

export interface SpriteMeta { pivot: [number, number]; size: [number, number] }
export interface ItemManifest extends Omit<ItemDef, 'layers'> {
  layers: PartLayer[];
  sprites: Record<string, SpriteMeta>;
}
export type ValidationResult<T> = { ok: true; value: T; errors: [] } | { ok: false; errors: string[] };

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PNG_REF = /^png:equipment\/([^/]+)\/([^/]+\.png)$/;
const PROC_REF = /^proc:[A-Za-z0-9_.-]+$/;

function lev(a: string, b: string): number {
  const d: number[][] = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** ` — did you mean "x"?` when a close candidate exists, else the list of valid values. */
export function suggest(value: string, options: readonly string[]): string {
  const v = value.toLowerCase();
  let best = '', bestD = Infinity;
  for (const o of options) { const dist = lev(v, o.toLowerCase()); if (dist < bestD) { bestD = dist; best = o; } }
  if (best && bestD <= Math.max(2, Math.floor(best.length / 3))) return ` — did you mean "${best}"?`;
  return ` — valid: ${options.join(', ')}`;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function pair(v: unknown): [number, number] | null {
  return Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]) ? [v[0], v[1]] : null;
}

/** Validate one `{pivot,size}` entry; pushes errors using `where` as the description. */
function checkSpriteMeta(v: unknown, where: string, errs: string[]): SpriteMeta | null {
  if (!isObj(v)) { errs.push(`${where} must be an object { "pivot": [x, y], "size": [w, h] }`); return null; }
  const size = pair(v.size), pivot = pair(v.pivot);
  if (!size || size[0] < 1 || size[1] < 1 || !Number.isInteger(size[0]) || !Number.isInteger(size[1])) {
    errs.push(`${where}: "size" must be [w, h] positive whole numbers`); return null;
  }
  if (!pivot) { errs.push(`${where}: "pivot" must be [x, y] numbers`); return null; }
  if (pivot[0] < 0 || pivot[1] < 0 || pivot[0] > size[0] || pivot[1] > size[1]) {
    errs.push(`${where}: pivot [${pivot}] is outside the ${size[0]}x${size[1]} image`); return null;
  }
  return { pivot, size };
}

/**
 * Validate `assets/equipment/<folder>/item.json`. `folder` is the directory name the file was found in.
 * Errors are human-readable and prefixed with the file path.
 */
export function validateItemManifest(raw: unknown, folder: string): ValidationResult<ItemManifest> {
  const P = `assets/equipment/${folder}/item.json`;
  const errs: string[] = [];
  const err = (m: string) => errs.push(`${P}: ${m}`);
  if (!isObj(raw)) return { ok: false, errors: [`${P}: top level must be a JSON object`] };

  if (typeof raw.id !== 'string' || !raw.id) err('"id" is required (a string)');
  else {
    if (!KEBAB.test(raw.id)) err(`id "${raw.id}" must be kebab-case (lowercase letters, digits, single hyphens)`);
    if (raw.id !== folder) err(`id "${raw.id}" must match the folder name "${folder}"`);
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) err('"name" is required (a non-empty string)');
  if (typeof raw.description !== 'string') err('"description" is required (a string, one or two lines of flavour)');

  let slot: EquipSlot | null = null;
  if (typeof raw.slot !== 'string') err('"slot" is required');
  else if (!(SLOTS as readonly string[]).includes(raw.slot)) err(`slot "${raw.slot}" is not valid${suggest(raw.slot, SLOTS)}`);
  else slot = raw.slot as EquipSlot;

  if (typeof raw.rarity !== 'string') err('"rarity" is required');
  else if (!(RARITIES as readonly string[]).includes(raw.rarity)) err(`rarity "${raw.rarity}" is not valid${suggest(raw.rarity, RARITIES)}`);

  if (raw.family !== undefined && !(FAMILY_IDS as readonly string[]).includes(raw.family as string))
    err(`family "${String(raw.family)}" is not valid${suggest(String(raw.family), FAMILY_IDS)}`);

  // stats
  if (!isObj(raw.stats)) err('"stats" is required (an object such as { "atk": 3 }; use {} for none)');
  else for (const [k, v] of Object.entries(raw.stats)) {
    if (!(k in STAT_MAX)) err(`stat "${k}" is not valid${suggest(k, Object.keys(STAT_MAX))}`);
    else if (!isNum(v)) err(`stat "${k}" must be a number`);
    else if (v < 0) err(`stat "${k}" must not be negative (got ${v})`);
    else if (v > STAT_MAX[k]) err(`stat "${k}" is ${v}, above the allowed maximum of ${STAT_MAX[k]}`);
  }

  // weaponKind
  if (raw.weaponKind !== undefined) {
    if (raw.slot !== 'weapon') err(`"weaponKind" is only allowed on weapons (slot is "${String(raw.slot)}")`);
    else if (!(WEAPON_KINDS as readonly string[]).includes(raw.weaponKind as string))
      err(`weaponKind "${String(raw.weaponKind)}" is not valid${suggest(String(raw.weaponKind), WEAPON_KINDS)}`);
  }

  // unlock
  const u = raw.unlock;
  if (!isObj(u) || typeof u.kind !== 'string') err('"unlock" is required, e.g. { "kind": "starter" } or { "kind": "level", "level": 5 }');
  else switch (u.kind) {
    case 'starter': break;
    case 'level':
      if (!isNum(u.level) || !Number.isInteger(u.level) || u.level < 1) err('unlock "level" needs a whole number "level" ≥ 1');
      break;
    case 'familyTier':
      if (!(FAMILY_IDS as readonly string[]).includes(u.family as string)) err(`unlock "family" "${String(u.family)}" is not valid${suggest(String(u.family), FAMILY_IDS)}`);
      if (!isNum(u.tier) || !Number.isInteger(u.tier) || u.tier < 1 || u.tier > 3) err('unlock "familyTier" needs a whole number "tier" from 1 to 3');
      break;
    case 'boss':
      if (typeof u.bossId !== 'string' || !u.bossId) err('unlock "boss" needs a "bossId" string');
      break;
    case 'milestone':
      if (typeof u.id !== 'string' || !u.id) err('unlock "milestone" needs an "id" string');
      break;
    default: err(`unlock kind "${u.kind}" is not valid${suggest(u.kind, ['starter', 'level', 'familyTier', 'boss', 'milestone'])}`);
  }

  // sprites
  const sprites: Record<string, SpriteMeta> = {};
  if (!isObj(raw.sprites)) err('"sprites" is required: { "<file>.png": { "pivot": [x, y], "size": [w, h] } }');
  else for (const [file, meta] of Object.entries(raw.sprites)) {
    if (!/^[^/\\]+\.png$/.test(file)) { err(`sprites key "${file}" must be a plain file name ending in .png`); continue; }
    const local: string[] = [];
    const m2 = checkSpriteMeta(meta, `sprite "${file}"`, local);
    for (const e of local) err(e);
    if (m2) sprites[file] = m2;
  }

  // layers
  const layers: PartLayer[] = [];
  if (!Array.isArray(raw.layers) || raw.layers.length === 0) err('"layers" must be a non-empty array');
  else {
    const used: BoneId[] = [];
    raw.layers.forEach((l: unknown, i: number) => {
      const n = i + 1;
      if (!isObj(l)) { err(`layer ${n} must be an object`); return; }
      let bad = false;
      if (typeof l.bone !== 'string') { err(`layer ${n} needs a "bone"`); bad = true; }
      else if (!(BONES as readonly string[]).includes(l.bone)) { err(`layer ${n} uses bone "${l.bone}"${suggest(l.bone, BONES)}`); bad = true; }
      else {
        used.push(l.bone as BoneId);
        if (slot && !SLOT_BONES[slot].includes(l.bone as BoneId))
          { err(`layer ${n} uses bone "${l.bone}", which a ${slot} item cannot use (allowed: ${SLOT_BONES[slot].join(', ')})`); bad = true; }
      }
      if (!isNum(l.z) || l.z < -3 || l.z > 3) { err(`layer ${n} "z" must be a number from -3 to 3`); bad = true; }
      if (l.morph !== undefined && typeof l.morph !== 'boolean') { err(`layer ${n} "morph" must be true or false`); bad = true; }
      if (l.tint !== undefined && (typeof l.tint !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(l.tint))) { err(`layer ${n} "tint" must be a hex colour like "#aa3322"`); bad = true; }
      if (typeof l.sprite !== 'string') { err(`layer ${n} needs a "sprite" ("png:equipment/${folder}/<file>.png" or "proc:<painterId>")`); bad = true; }
      else if (l.sprite.startsWith('png:')) {
        const m = PNG_REF.exec(l.sprite);
        if (!m) { err(`layer ${n} sprite "${l.sprite}" must look like "png:equipment/${folder}/<file>.png"`); bad = true; }
        else if (m[1] !== folder) { err(`layer ${n} sprite "${l.sprite}" points at another item's folder; use "png:equipment/${folder}/${m[2]}"`); bad = true; }
        else if (!(m[2] in sprites)) {
          err(`layer ${n} references "${m[2]}" but it is not listed in "sprites"${suggest(m[2], Object.keys(sprites)).replace(' — valid: ', ' — listed: ')}`); bad = true;
        }
      } else if (!PROC_REF.test(l.sprite)) { err(`layer ${n} sprite "${l.sprite}" must start with "png:" or "proc:"`); bad = true; }
      if (!bad) layers.push({ bone: l.bone as BoneId, sprite: l.sprite as string, z: l.z as number, ...(l.morph !== undefined ? { morph: l.morph as boolean } : {}), ...(l.tint !== undefined ? { tint: l.tint as string } : {}) });
    });
    if (slot && !used.some((b) => SLOT_PRIMARY_BONE[slot!].includes(b)) && used.length > 0 && errs.length === 0)
      err(`a ${slot} item needs at least one layer on ${SLOT_PRIMARY_BONE[slot].map((b) => `"${b}"`).join(' or ')}`);
  }

  if (errs.length) return { ok: false, errors: errs };
  const item: ItemManifest = {
    id: raw.id as string, name: raw.name as string, slot: slot as EquipSlot, rarity: raw.rarity as ItemRarity,
    ...(raw.family !== undefined ? { family: raw.family as ItemDef['family'] } : {}),
    stats: { ...(raw.stats as object) }, description: raw.description as string, layers,
    unlock: raw.unlock as ItemDef['unlock'],
    ...(raw.weaponKind !== undefined ? { weaponKind: raw.weaponKind as ItemDef['weaponKind'] } : {}),
    sprites,
  };
  return { ok: true, value: item, errors: [] };
}

export interface PartOverride extends SpriteMeta { file: string }
export type PartsManifest = Record<string, PartOverride>;

/**
 * Validate `assets/characters/hero/parts.json`: `{ "parts": { "<bodyPart>": { "file", "pivot", "size" } } }`, where
 * bodyPart is one of BODY_PART_IDS. The pivot is the joint the part hangs from; +y runs down the bone, +x to the hero's front.
 * (A bare top-level map of painter id → entry is also accepted.) Files are relative to characters/hero/.
 */
export function validatePartsManifest(raw: unknown): ValidationResult<PartsManifest> {
  const P = 'assets/characters/hero/parts.json';
  const errs: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: [`${P}: top level must be a JSON object`] };
  const map = raw.parts !== undefined ? raw.parts : raw;
  if (!isObj(map)) return { ok: false, errors: [`${P}: "parts" must be an object`] };
  const out: PartsManifest = {};
  for (const [id, e] of Object.entries(map)) {
    const { bone, frame } = splitPartId(id);
    if (frame !== null && !(PART_FRAMES as readonly string[]).includes(frame)) { errs.push(`${P}: "${id}" names the frame "${frame}"${suggest(frame, PART_FRAMES)} (allowed: ${PART_FRAMES.map((f) => `${bone}@${f}`).join(', ')})`); continue; }
    if (!(BODY_PART_IDS as readonly string[]).includes(bone)) { errs.push(`${P}: "${id}" is not a body part${suggest(bone, BODY_PART_IDS)} (allowed: ${BODY_PART_IDS.join(', ')}, each also as <part>@male or <part>@female)`); continue; }
    if (!isObj(e)) { errs.push(`${P}: part "${id}" must be an object { "file", "pivot", "size" }`); continue; }
    if (typeof e.file !== 'string' || !/^[^/\\]+\.png$/.test(e.file)) { errs.push(`${P}: part "${id}" needs "file" (a plain .png file name)`); continue; }
    const local: string[] = [];
    const m = checkSpriteMeta(e, `part "${id}"`, local);
    for (const x of local) errs.push(`${P}: ${x}`);
    if (m) out[id] = { file: e.file, ...m };
  }
  return errs.length ? { ok: false, errors: errs } : { ok: true, value: out, errors: [] };
}
