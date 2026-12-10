// Pure UI helpers: formatting, effort mapping, time arithmetic, history grouping. No DOM, no React.
import type { ActivityCategory, AttributeId, FamilyId, RewardLine, Stage, Workout, WorkoutReward } from '../core/types';
import { MUSCLE_GROUPS, type MuscleGroup, type MuscleRecord } from '../core/types';

// ───────── effort ─────────
export type EffortId = 'easy' | 'moderate' | 'hard' | 'max';
export const EFFORTS: readonly { id: EffortId; label: string; rpe: number }[] = [
  { id: 'easy', label: 'Easy', rpe: 4 },
  { id: 'moderate', label: 'Moderate', rpe: 6 },
  { id: 'hard', label: 'Hard', rpe: 8 },
  { id: 'max', label: 'Max', rpe: 9 },
];

export function rpeForEffort(id: EffortId): number {
  return EFFORTS.find((e) => e.id === id)!.rpe;
}

/** The nearest effort chip for any 1..10 RPE (undefined RPE reads as Moderate, the engine's default of 6). */
export function effortForRpe(rpe: number | undefined): EffortId {
  const v = rpe ?? 6;
  let best = EFFORTS[1];
  for (const e of EFFORTS) if (Math.abs(e.rpe - v) < Math.abs(best.rpe - v)) best = e;
  return best.id;
}

// ───────── numbers ─────────
export function formatDuration(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${String(r).padStart(2, '0')}`;
}

export function formatKm(km: number): string {
  return `${Math.round(km * 10) / 10} km`;
}

export function formatXp(xp: number): string {
  return Math.round(xp).toLocaleString('en-AU');
}

/** A short name for the battle HUD: drops an epithet after a comma, keeps a tier in brackets ("Anvilheart (Dormant)"). */
export function hudName(name: string): string {
  const m = /^([^,(]+),[^(]*(\s\([^)]*\))?\s*$/.exec(name);
  return m ? `${m[1]!.trim()}${m[2] ?? ''}` : name;
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function pct(value: number, max: number): number {
  return max <= 0 ? 0 : clamp((value / max) * 100, 0, 100);
}

/** Signed delta text: +3.2, -1, +0 ('–' when nothing changed). */
export function formatDelta(d: number, digits = 1): string {
  const r = Math.round(d * 10 ** digits) / 10 ** digits;
  if (r === 0) return '–';
  return `${r > 0 ? '+' : '−'}${Math.abs(r)}`;
}

/** "Trial fights: won 7 of 8" from a win rate measured over `n` seeds. */
export function trialWords(winRate: number, n = 8): string {
  return `Trial fights: won ${Math.round(winRate * n)} of ${n}`;
}

/** A kind, one-word read of a forecast, never discouraging. */
export function trialMood(winRate: number): string {
  if (winRate >= 0.75) return 'You look ready.';
  if (winRate >= 0.4) return 'An even fight.';
  if (winRate > 0) return 'A hard road. Train, then return.';
  return 'Not yet. Train, then return.';
}

// ───────── local time arithmetic (wall clock, using the offset written in the ISO string) ─────────
const ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;
const p2 = (n: number) => String(n).padStart(2, '0');

function shiftWall(iso: string, minutes: number): string {
  const m = ISO.exec(iso);
  if (!m) return iso;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0) + minutes * 60_000;
  const d = new Date(wall);
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}${m[7] ?? ''}`;
}

export type When = 'now' | 'earlier' | 'yesterday';
export const WHEN_OPTIONS: readonly { id: When; label: string }[] = [
  { id: 'now', label: 'Just now' },
  { id: 'earlier', label: 'Earlier today' },
  { id: 'yesterday', label: 'Yesterday' },
];

/**
 * ISO time for a "when" chip. Earlier today is three hours back but never crosses midnight;
 * yesterday is the same wall-clock time one day back.
 */
export function whenToIso(nowIso: string, when: When): string {
  if (when === 'now') return nowIso;
  if (when === 'yesterday') return shiftWall(nowIso, -1440);
  const m = ISO.exec(nowIso);
  if (!m) return nowIso;
  const minutesIntoDay = +m[4] * 60 + +m[5];
  const back = Math.min(180, Math.max(0, minutesIntoDay - 1));
  return shiftWall(nowIso, -back);
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Today', 'Yesterday' or 'Mon 7 Dec' for a 'YYYY-MM-DD' key, judged against nowIso's own local date. */
export function dayLabel(dayKey: string, nowIso: string): string {
  const today = nowIso.slice(0, 10);
  if (dayKey === today) return 'Today';
  if (dayKey === shiftWall(`${today}T12:00:00`, -1440).slice(0, 10)) return 'Yesterday';
  const [y, mo, d] = dayKey.split('-').map(Number);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const label = `${DAYS[dow]} ${d} ${MONTHS[mo - 1]}`;
  return dayKey.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${y}`;
}

export function timeOfDay(iso: string): string {
  const h = +iso.slice(11, 13);
  const m = iso.slice(14, 16);
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** Identify a history entry in the wall time recorded by the player, including the year. */
export function workoutMoment(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-');
  const date = `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
  return iso.length === 10 ? date : `${date} · ${timeOfDay(iso)}`;
}

// ───────── history ─────────
export interface HistoryEntry {
  workout: Workout;
  xp: number;
  notes: string[]; // reward lines in plain words (limits, duplicates, bonuses)
}
export interface HistoryDay {
  dayKey: string;
  label: string;
  xp: number;
  entries: HistoryEntry[];
}

const LINE_WORDS: Partial<Record<RewardLine['kind'], string>> = {
  duplicate: 'Looks like a duplicate of another session, so it earned nothing.',
  'too-short': 'Too short to earn XP.',
  'personal-best': 'Personal best bonus.',
  'rest-bonus': 'Rest bonus: a good break before this one.',
  'rekindle-bonus': 'Welcome-back bonus.',
};

/** Share of a session's effort that a limit set aside, 0..100 (from the line's multiplier). */
function heldBackPct(line: RewardLine): number {
  const m = line.multiplier;
  return typeof m === 'number' ? Math.round((1 - m) * 100) : 0;
}

export function rewardLineWords(line: RewardLine): string | null {
  if (line.kind === 'base' || line.kind === 'intensity' || line.kind === 'consistency') return null;
  if (line.kind === 'daily-limit' || line.kind === 'weekly-limit') {
    // Only say something when credit was actually cut, and say how much.
    const cut = heldBackPct(line);
    if (cut <= 0) return null;
    const where = line.kind === 'daily-limit' ? "today's limit" : "this week's limit";
    if (cut >= 100) return `Rest is training too: ${where} was already reached, so this session added no XP.`;
    return `Rest is training too: ${cut}% of this session's effort was held back by ${where}.`;
  }
  return LINE_WORDS[line.kind] ?? line.label;
}

/** Group the ledger by local day (newest first), attaching what each session credited and why. */
export function groupHistoryByDay(workouts: readonly Workout[], rewards: readonly WorkoutReward[], nowIso: string): HistoryDay[] {
  const byId = new Map(rewards.map((r) => [r.workoutId, r]));
  const days = new Map<string, HistoryDay>();
  const sorted = [...workouts].sort((a, b) => (a.performedAt < b.performedAt ? 1 : a.performedAt > b.performedAt ? -1 : 0));
  for (const w of sorted) {
    const key = w.performedAt.slice(0, 10);
    let day = days.get(key);
    if (!day) {
      day = { dayKey: key, label: dayLabel(key, nowIso), xp: 0, entries: [] };
      days.set(key, day);
    }
    const r = byId.get(w.id);
    const notes = (r?.lines ?? []).map(rewardLineWords).filter((s): s is string => !!s);
    const xp = r?.xp ?? 0;
    day.xp += xp;
    day.entries.push({ workout: w, xp, notes });
  }
  return [...days.values()].sort((a, b) => (a.dayKey < b.dayKey ? 1 : -1));
}

// ───────── names and meanings ─────────
export const CATEGORY_LABEL: Record<ActivityCategory, string> = {
  strength: 'Strength', run: 'Run', walk: 'Walk', cycle: 'Cycle', swim: 'Swim',
  bodyweight: 'Bodyweight', racket: 'Racket', sport: 'Sport', mobility: 'Mobility',
};

export const ATTRIBUTE_INFO: Record<AttributeId, { label: string; meaning: string }> = {
  power: { label: 'Power', meaning: 'resistance training · heavy blows' },
  fortitude: { label: 'Fortitude', meaning: 'strength and recovery · toughness, blocks' },
  agility: { label: 'Agility', meaning: 'runs and sport · speed, dodges' },
  endurance: { label: 'Endurance', meaning: 'steady cardio · stamina, health' },
  dexterity: { label: 'Dexterity', meaning: 'skill and control · crits, counters' },
  mastery: { label: 'Mastery', meaning: 'showing up often · signature moves' },
};

export const FAMILY_LABEL: Record<FamilyId, string> = { iron: 'Iron', gale: 'Gale', flow: 'Flow' };
export const FAMILY_BLURB: Record<FamilyId, string> = {
  iron: 'Lifting and load', gale: 'Running and speed', flow: 'Skill and mobility',
};
export const FAMILY_TIER_NAMES = ['Untrained', 'Tier I', 'Tier II', 'Tier III'] as const;

export const SANCTUARY_NAMES = ['Camp', 'Hut', 'Training Hall', "Champion's Keep"] as const;

export const STAGE_LEVELS: readonly [number, number, number, number] = [1, 4, 12, 25];

/** The level a hero needs for the next stage, or null at the top. */
export function nextStageLevel(stage: Stage): number | null {
  return stage >= 3 ? null : STAGE_LEVELS[stage + 1];
}

export const VITALITY_WORD: Record<string, string> = {
  energised: 'Energised', rested: 'Rested', restless: 'Restless', dormant: 'Dormant', weary: 'Weary',
};

/** The HUD's vitality reading. A hero who has never trained is welcomed, not shown as dormant. */
export function vitalityView(state: string, message: string, sessions: number): { word: string; message: string; cls: string } {
  if (sessions === 0) {
    return { word: 'Ready', message: 'Your hero is ready. Log a first session to light the forge.', cls: 'rested' };
  }
  return { word: VITALITY_WORD[state] ?? state, message, cls: state };
}

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const;

export const STAT_LABEL: Record<string, string> = {
  hp: 'HP', atk: 'Attack', def: 'Defence', spd: 'Speed', crit: 'Crit', dodge: 'Dodge', stamina: 'Stamina',
};

/** Item stat bonus as text: hp 12 → "+12 HP", crit 0.02 → "+2% Crit". */
export function statText(stat: string, value: number): string {
  const pctStats = ['spd', 'crit', 'dodge'];
  const v = pctStats.includes(stat) ? `${Math.round(value * 1000) / 10}%` : `${Math.round(value * 10) / 10}`;
  return `+${v} ${STAT_LABEL[stat] ?? stat}`;
}

// ───────── hero look swatches (UI side of appearance indices; must match the renderer's palettes) ─────────
export const SKIN_TONES = ['#f3d2b3', '#e2b48a', '#c58c62', '#a56c46', '#7c4a2e', '#55321f'] as const;
export const HAIR_COLORS = ['#2b1a12', '#6a3b1e', '#b0762c', '#d6c28e', '#9a2f27'] as const;
export const HAIR_STYLES = ['Short', 'Long', 'Tied'] as const;

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  arms: 'Arms', forearms: 'Forearms', shoulders: 'Shoulders', chest: 'Chest', back: 'Back',
  core: 'Core', glutes: 'Glutes', thighs: 'Thighs', calves: 'Calves',
};

/** The muscle groups a session built, largest first (at most three), or [] when nothing visible changed. */
export function physiqueGains(delta: MuscleRecord, min = 0.002): MuscleGroup[] {
  return MUSCLE_GROUPS.filter((g) => delta[g] >= min)
    .sort((a, b) => delta[b] - delta[a] || MUSCLE_GROUPS.indexOf(a) - MUSCLE_GROUPS.indexOf(b))
    .slice(0, 3);
}
