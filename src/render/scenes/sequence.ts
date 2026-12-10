// Pure sequencing for the two signature presentation moments. No canvas here: these turn game data
// into timed beats that the scenes play, so pacing is testable headless.

import type { AttributeId, BattleEvent, BattleResult, FamilyId } from '../../core/types';
import { ATTRIBUTES, SIM_TICK_HZ } from '../../core/types';
import type { RewardEvent } from '../../state/store';

// ───────────────────────────── Forge (workout reward) ─────────────────────────────

/** Backdating or removing a session can change rewards for later workouts too. */
export function forgeSessionNotes(event: RewardEvent) {
  if (!event.workout || !event.diff.reward) return [];
  const id = event.workout.id;
  return event.after.rewards.find((reward) => reward.workoutId === id)?.lines ?? [];
}

export type ForgeBeat =
  | { kind: 'gather'; at: number; dur: number; family: FamilyId } // embers gather around the hero
  | { kind: 'xp'; at: number; dur: number; amount: number }
  | { kind: 'attribute'; at: number; dur: number; id: AttributeId; delta: number }
  | { kind: 'level'; at: number; dur: number; level: number }
  | { kind: 'evolve'; at: number; dur: number; stage: number } // the big reveal: transform clip, look swaps mid-way
  | { kind: 'item'; at: number; dur: number; itemId: string }
  | { kind: 'note'; at: number; dur: number; text: string } // e.g. daily limit, duplicate (kind words)
  | { kind: 'settle'; at: number; dur: number }; // hero cheers / returns to idle

export interface ForgePlan {
  beats: ForgeBeat[];
  total: number; // seconds
  /** When the hero's look should switch from lookBefore to lookAfter. */
  lookSwapAt: number;
  milestone: boolean;
}

const ATTR_FAMILY: Record<AttributeId, FamilyId> = {
  power: 'iron', fortitude: 'iron', agility: 'gale', endurance: 'gale', dexterity: 'flow', mastery: 'flow',
};

/** Ordinary workouts ≤ ~4 s; level-ups +2 s; stage evolution +6 s (docs/GAME_DESIGN.md, Loop). */
export function planForge(r: RewardEvent, opts: { reducedMotion?: boolean; skipLong?: boolean } = {}): ForgePlan {
  const beats: ForgeBeat[] = [];
  const fast = opts.reducedMotion || opts.skipLong;
  let t = 0;
  const fam = dominantFamily(r);
  const xp = r.diff.xpGained;
  const notes = forgeSessionNotes(r);

  if (xp <= 0 || r.kind === 'deleted') {
    const lines = notes.filter((l) => l.kind !== 'base').map((l) => l.label);
    const text = r.kind === 'deleted' ? 'Workout removed. Rewards recalculated.'
      : lines[0] ?? 'Logged. No forge gain this time.';
    beats.push({ kind: 'note', at: 0, dur: 2.2, text });
    if (xp < 0) beats.push({ kind: 'xp', at: 0.2, dur: 1.2, amount: xp });
    return { beats, total: 2.4, lookSwapAt: 0, milestone: false };
  }

  beats.push({ kind: 'gather', at: t, dur: fast ? 0.5 : 1.1, family: fam });
  t += fast ? 0.5 : 1.0;
  beats.push({ kind: 'xp', at: t, dur: 0.9, amount: xp });
  t += 0.5;
  const deltas = ATTRIBUTES
    .map((id) => ({ id, delta: round1(r.diff.ratingDeltas[id]) }))
    .filter((d) => d.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 4);
  for (const d of deltas) {
    beats.push({ kind: 'attribute', at: t, dur: 0.8, id: d.id, delta: d.delta });
    t += fast ? 0.18 : 0.32;
  }
  for (const line of notes) {
    if (line.kind === 'personal-best' || line.kind === 'rest-bonus' || line.kind === 'rekindle-bonus' || line.kind === 'daily-limit' || line.kind === 'weekly-limit') {
      beats.push({ kind: 'note', at: t, dur: 1.4, text: line.label });
      t += 0.5;
      break; // one note at most: no walls of text
    }
  }
  t += 0.4;
  let lookSwapAt = t;
  const milestone = r.diff.levelsGained > 0 || r.diff.stageChanged || r.newItemIds.length > 0;
  if (r.diff.levelsGained > 0) {
    beats.push({ kind: 'level', at: t, dur: fast ? 1.0 : 1.8, level: r.diff.newLevel });
    t += fast ? 0.9 : 1.8;
  }
  if (r.diff.stageChanged && r.diff.newStage > r.before.stage) {
    const dur = fast ? 1.6 : 5.5;
    beats.push({ kind: 'evolve', at: t, dur, stage: r.diff.newStage });
    lookSwapAt = t + dur * 0.55;
    t += dur;
  } else {
    lookSwapAt = t; // morphology growth swaps quietly at the end of the gains
  }
  for (const itemId of r.newItemIds) {
    beats.push({ kind: 'item', at: t, dur: fast ? 1.0 : 1.6, itemId });
    t += fast ? 0.8 : 1.4;
  }
  beats.push({ kind: 'settle', at: t, dur: 0.8 });
  t += 0.8;
  return { beats, total: round1(t), lookSwapAt: round1(lookSwapAt), milestone };
}

function dominantFamily(r: RewardEvent): FamilyId {
  const f = r.diff.familyDeltas;
  if (f.iron + f.gale + f.flow <= 0) {
    // fall back to the attribute with the largest gain
    let best: AttributeId = 'power';
    for (const id of ATTRIBUTES) if (r.diff.ratingDeltas[id] > r.diff.ratingDeltas[best]) best = id;
    return ATTR_FAMILY[best];
  }
  return f.iron >= f.gale && f.iron >= f.flow ? 'iron' : f.gale >= f.flow ? 'gale' : 'flow';
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// ───────────────────────────── Battle playback ─────────────────────────────

/** Walks a battle's events against a presentation clock (seconds of sim time). */
export class EventCursor {
  private i = 0;
  constructor(private readonly events: readonly BattleEvent[]) {}
  /** Events whose time is ≤ t that have not been returned yet, in order. */
  advance(t: number): BattleEvent[] {
    const out: BattleEvent[] = [];
    while (this.i < this.events.length && this.events[this.i].t / SIM_TICK_HZ <= t) out.push(this.events[this.i++]);
    return out;
  }
  get done() { return this.i >= this.events.length; }
  /** Everything not yet played (used by Skip). */
  rest(): BattleEvent[] { const r = this.events.slice(this.i); this.i = this.events.length; return r; }
}

/** HUD values after the last event at or before time t. */
export function hudAt(result: BattleResult, t: number, maxHpA: number, maxHpB: number) {
  let hpA = maxHpA, hpB = maxHpB, staA = 0, staB = 0, phase = 1;
  for (const e of result.events) {
    if (e.t / SIM_TICK_HZ > t) break;
    if (e.hpA !== undefined) hpA = e.hpA;
    if (e.hpB !== undefined) hpB = e.hpB;
    if (e.staA !== undefined) staA = e.staA;
    if (e.staB !== undefined) staB = e.staB;
    if (e.type === 'phase' && e.phase) phase = e.phase;
  }
  return { hpA, hpB, staA, staB, phase };
}

/** Presentation callout for an event, or null. Short words only. */
export function calloutFor(e: BattleEvent, names: { a: string; b: string }): string | null {
  switch (e.type) {
    case 'counter': return 'COUNTER';
    case 'dodge': return null; // shown as a small word over the dodger, not a banner
    case 'phase': return e.phase === 2 ? 'THE CORE IS EXPOSED' : e.phase === 3 ? 'ANVILHEART RAGES' : null;
    case 'signature': return (e.move ?? '').replace(/^signature\./, '').replace(/-/g, ' ').toUpperCase();
    case 'ko': return `${(e.target === 'a' ? names.a : names.b).toUpperCase()} WINS`;
    default: return null;
  }
}
