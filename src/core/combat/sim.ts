// Deterministic 20 Hz duel simulation on a 1-D line. Same BattleSetup -> same BattleResult.
//
// Spatial contract (the renderer animates events literally):
//  - every position change is a 'move' event {x, x2, dur}; fighters never teleport;
//  - 'start' carries x = left fighter's start, x2 = right fighter's start;
//  - attacks only start in range; dodges hop back; heavy hits knock back;
//  - fighters stay inside the arena and never cross (moves are limited by the other fighter's committed extent);
//  - every 'strike' is preceded by a 'windup' of the same actor (multi-hit moves emit one windup per hit);
//  - 'ko' actor is the fighter that falls, target the winner; 'end' actor is the winner (or 'a' on a draw).
//  - summary.damageA etc. count what side A dealt / did (dodges are dodges made by that side).
import { Rng } from '../rng';
import { SIM_TICK_HZ } from '../types';
import type { BattleEvent, BattleResult, BattleSetup, CombatStats, CombatantSpec } from '../types';
import { COMBAT_RULES as R } from './rules';
import { computeDamage } from './damage';
import { bossPhaseForHp, chooseBossAction } from './boss';
import type { Plan } from './plan';

type Side = 'a' | 'b';
const other = (s: Side): Side => (s === 'a' ? 'b' : 'a');
const r2 = (n: number) => Math.round(n * 100) / 100;

interface Act {
  plan: Plan;
  idx: number;
  startAt: number;
  strikeAt: number;
  started: boolean;
}

interface Fighter {
  side: Side;
  spec: CombatantSpec;
  st: CombatStats;
  dir: 1 | -1;
  boss: boolean;
  hp: number;
  maxHp: number;
  sta: number;
  sig: number;
  winded: boolean;
  ab: Set<string>;
  // movement
  x0: number;
  x1: number;
  t0: number;
  dur: number;
  busyUntil: number;
  act: Act | null;
  staggerUntil: number;
  nextCrit: boolean;
  windUsed: boolean;
  phase: 1 | 2 | 3;
  runeReadyAt: number;
  dmg: number;
  crits: number;
  dodges: number;
  counters: number;
  sigs: number;
}

const ACTIVE_ATTACKS = new Set(['forge-strike', 'ember-cleave']);
const SIGNATURES = new Set(['forge-strike', 'forgefall', 'tempest-rush', 'lotus-cascade']);

function mkPlan(p: Partial<Plan> & Pick<Plan, 'move' | 'kind' | 'hits' | 'windup'>): Plan {
  return {
    hitWindupTicks: 4, recover: R.recover, stamina: 0, heavy: false, ignoreDef: 0,
    unblockable: false, noDodge: false, noCounter: false,
    reach: R.meleeRange, hitReach: R.meleeRange + R.hitReachSlack, knock: 0, ...p,
  };
}

function lightPlan(): Plan {
  return mkPlan({ move: 'light', kind: 'light', hits: [R.light.power], windup: R.light.windup, recover: R.light.recover, stamina: R.light.stamina });
}
function heavyPlan(): Plan {
  return mkPlan({ move: 'heavy', kind: 'heavy', hits: [R.heavy.power], windup: R.heavy.windup, recover: R.heavy.recover, stamina: R.heavy.stamina, heavy: true, knock: R.heavy.knock });
}
function abilityPlan(id: string): Plan | null {
  const A = R.abilities;
  if (id === 'forge-strike') {
    const a = A['forge-strike'];
    return mkPlan({ move: 'ability.forge-strike', kind: 'ability', abilityId: id, hits: [a.power], windup: a.windup, recover: a.recover, stamina: a.stamina, heavy: true, knock: R.heavy.knock + 2 });
  }
  if (id === 'ember-cleave') {
    const a = A['ember-cleave'];
    return mkPlan({ move: 'ability.ember-cleave', kind: 'ability', abilityId: id, hits: [a.power], windup: a.windup, recover: a.recover, stamina: a.stamina, heavy: true, ignoreDef: a.ignoreDef, knock: R.heavy.knock });
  }
  return null;
}
function signaturePlan(id: string): Plan | null {
  const A = R.abilities;
  const gap = R.meleeRange - R.approachSlack;
  switch (id) {
    case 'forge-strike': {
      const a = A['forge-strike'];
      return mkPlan({ move: 'signature.forge-strike', kind: 'signature', abilityId: id, hits: [a.sigPower], windup: a.sigWindup, recover: a.sigRecover, heavy: true, knock: R.heavy.knock + 4 });
    }
    case 'forgefall': {
      const a = A.forgefall;
      return mkPlan({ move: 'signature.forgefall', kind: 'signature', abilityId: id, hits: [a.power], windup: a.windup, recover: a.recover, heavy: true, knock: a.knock, reach: a.reach, hitReach: R.meleeRange + 8, lungeGap: gap });
    }
    case 'tempest-rush': {
      const a = A['tempest-rush'];
      return mkPlan({ move: 'signature.tempest-rush', kind: 'signature', abilityId: id, hits: Array(a.hits).fill(a.power), windup: a.windup, hitWindupTicks: a.hitWindupTicks, recover: a.recover, reach: a.reach, hitReach: R.meleeRange + 8, lungeGap: gap });
    }
    case 'lotus-cascade': {
      const a = A['lotus-cascade'];
      return mkPlan({ move: 'signature.lotus-cascade', kind: 'signature', abilityId: id, hits: Array(a.hits).fill(a.power), windup: a.windup, hitWindupTicks: a.hitWindupTicks, recover: a.recover, noDodge: true, reach: a.reach, hitReach: R.meleeRange + 8, lungeGap: gap });
    }
  }
  return null;
}

export function runBattle(setup: BattleSetup): BattleResult {
  const rng = new Rng(setup.seed);
  const events: BattleEvent[] = [];
  const mk = (side: Side, spec: CombatantSpec, x: number): Fighter => ({
    side, spec, st: spec.stats, dir: side === 'a' ? 1 : -1, boss: spec.kind === 'boss',
    hp: Math.max(1, Math.round(spec.stats.hp)), maxHp: Math.max(1, Math.round(spec.stats.hp)),
    sta: spec.stats.stamina, sig: 0, winded: false,
    ab: new Set(spec.loadout.abilities),
    x0: x, x1: x, t0: 0, dur: 0, busyUntil: 0, act: null, staggerUntil: 0,
    nextCrit: false, windUsed: false, phase: 1, runeReadyAt: 0,
    dmg: 0, crits: 0, dodges: 0, counters: 0, sigs: 0,
  });
  const F: Record<Side, Fighter> = { a: mk('a', setup.a, R.arena.startA), b: mk('b', setup.b, R.arena.startB) };
  const sigPlan: Record<Side, Plan | null> = {
    a: F.a.boss ? null : signaturePlan(setup.a.loadout.signature ?? 'forge-strike'),
    b: F.b.boss ? null : signaturePlan(setup.b.loadout.signature ?? 'forge-strike'),
  };
  for (const s of ['a', 'b'] as Side[]) if (setup[s].loadout.signature && !SIGNATURES.has(setup[s].loadout.signature!)) sigPlan[s] = null;

  let ended = false;

  const pos = (f: Fighter, t: number): number => {
    if (f.dur > 0 && t < f.t0 + f.dur) return f.x0 + ((f.x1 - f.x0) * (t - f.t0)) / f.dur;
    return f.x1;
  };
  const speedOf = (f: Fighter): number =>
    f.st.spd * (f.winded ? R.winded.slow : 1) * (f.boss && f.phase >= 2 ? R.boss.phase2Speed : 1);
  const ticksFor = (f: Fighter, sec: number): number => Math.max(1, Math.round((sec * SIM_TICK_HZ) / speedOf(f)));
  const dist = (t: number): number => Math.abs(pos(F.b, t) - pos(F.a, t));

  const emit = (t: number, type: BattleEvent['type'], actor: Side, extra: Partial<BattleEvent> = {}): void => {
    events.push({
      t, type, actor, ...extra,
      hpA: F.a.hp, hpB: F.b.hp, staA: Math.round(F.a.sta), staB: Math.round(F.b.sta),
    });
  };

  /** Start a move to destX over dur ticks. Always emits when it changes anything visible. */
  const startMove = (f: Fighter, destX: number, dur: number, t: number): boolean => {
    const dest = r2(Math.min(R.arena.max, Math.max(R.arena.min, destX)));
    const cur = r2(pos(f, t));
    const moving = f.dur > 0 && t < f.t0 + f.dur;
    if (!moving && Math.abs(dest - cur) < 0.5) return false;
    f.x0 = cur; f.x1 = dest; f.t0 = t; f.dur = Math.max(1, dur);
    emit(t, 'move', f.side, { x: cur, x2: dest, dur: f.dur });
    return true;
  };

  /** Close the gap to the other fighter, never past minGap of its nearest committed extent. */
  const moveToward = (f: Fighter, gap: number, maxStep: number, durTicks: number | null, t: number): boolean => {
    const e = F[other(f.side)];
    const eNear = Math.min(f.dir * pos(e, t), f.dir * e.x1);
    const myU = f.dir * pos(f, t);
    const destU = Math.min(eNear - Math.max(gap, R.minGap), myU + maxStep);
    if (destU <= myU + 0.5) return false;
    const step = destU - myU;
    const dur = durTicks ?? Math.ceil((step / (R.moveSpeed * speedOf(f))) * SIM_TICK_HZ);
    return startMove(f, f.dir * destU, dur, t);
  };

  const moveAway = (f: Fighter, d: number, dur: number, t: number): void => {
    startMove(f, pos(f, t) - f.dir * d, dur, t);
  };

  // ───────── plan execution

  const beginPlan = (f: Fighter, plan: Plan, t: number, delay: number): void => {
    f.sta = Math.max(0, f.sta - plan.stamina);
    f.act = { plan, idx: 0, startAt: t + delay, strikeAt: Infinity, started: false };
  };

  const startWindup = (f: Fighter, act: Act, t: number): void => {
    const e = F[other(f.side)];
    const p = act.plan;
    act.started = true;
    let w: number;
    if (act.idx === 0) {
      w = p.windupTicks ?? ticksFor(f, p.windup);
      if (p.kind === 'ability' || p.kind === 'counter') {
        if (p.kind === 'ability') emit(t, 'ability', f.side, { target: e.side, move: p.move, text: p.abilityId });
      } else if (p.kind === 'signature') {
        f.sigs++;
        emit(t, 'signature', f.side, { target: e.side, move: p.move });
      }
    } else {
      w = p.hitWindupTicks;
    }
    emit(t, 'windup', f.side, { target: e.side, move: p.move, dur: w, heavy: p.heavy || undefined });
    if (p.lungeGap !== undefined && (act.idx === 0 || dist(t) > p.lungeGap + 4)) moveToward(f, p.lungeGap, 80, w, t);
    act.strikeAt = t + w;
  };

  const finishBattle = (t: number, winner: Side | 'draw', text?: string): void => {
    if (winner !== 'draw') emit(t, 'ko', other(winner), { target: winner });
    emit(t, 'end', winner === 'draw' ? 'a' : winner, { text });
    ended = true;
  };

  const interrupt = (f: Fighter, ticks: number, t: number): void => {
    f.act = null;
    f.staggerUntil = t + ticks;
    f.busyUntil = t + ticks;
  };

  const counterPlan = (): Plan =>
    mkPlan({ move: 'counter', kind: 'counter', hits: [R.counter.power], windup: 0, windupTicks: R.counter.windupTicks, recover: R.counter.recover, noCounter: true, lungeGap: R.meleeRange - R.approachSlack });
  const galePlan = (): Plan =>
    mkPlan({ move: 'ability.gale-step', kind: 'ability', abilityId: 'gale-step', hits: [R.abilities['gale-step'].power], windup: 0, windupTicks: R.abilities['gale-step'].windupTicks, noCounter: true, lungeGap: R.meleeRange - R.approachSlack });

  const tryCounter = (d: Fighter, a: Fighter, plan: Plan, afterDodge: boolean, delay: number, t: number): void => {
    if (a.hp <= 0 || d.hp <= 0) return;
    if (afterDodge && d.ab.has('gale-step')) {
      d.act = null;
      beginPlan(d, galePlan(), t, delay);
      return;
    }
    if (plan.noCounter) return;
    const chance = Math.min(0.6, d.st.counter + (d.ab.has('riposte') ? R.abilities.riposte.counterBonus : 0));
    if (!rng.chance(chance)) return;
    d.act = null;
    d.counters++;
    if (d.ab.has('riposte')) emit(t, 'ability', d.side, { target: a.side, move: 'ability.riposte', text: 'riposte' });
    emit(t, 'counter', d.side, { target: a.side, move: 'counter', text: 'Counter!' });
    beginPlan(d, counterPlan(), t, delay);
  };

  const checkPhase = (f: Fighter, t: number): void => {
    if (!f.boss || f.hp <= 0) return;
    const target = bossPhaseForHp(f.hp / f.maxHp);
    while (f.phase < target) {
      f.phase = (f.phase + 1) as 2 | 3;
      f.act = null;
      f.busyUntil = Math.max(f.busyUntil, t + R.boss.phasePauseTicks);
      emit(t, 'phase', f.side, { phase: f.phase, text: f.phase === 2 ? 'Core exposed' : 'Enraged' });
    }
  };

  /** Resolve one strike. Returns nothing; sets `ended` on a KO. */
  const resolveStrike = (a: Fighter, act: Act, t: number): void => {
    const d = F[other(a.side)];
    const p = act.plan;
    const tac = R.tactics[d.spec.loadout.tactic];
    if (dist(t) > p.hitReach) {
      emit(t, 'strike', a.side, { target: d.side, move: p.move, heavy: p.heavy || undefined, text: 'miss' });
      return;
    }
    emit(t, 'strike', a.side, { target: d.side, move: p.move, heavy: p.heavy || undefined });

    const dActing = d.act?.started && d.act.plan.heavy;
    const canReact = !d.boss && t >= d.staggerUntil && d.hp > 0;

    // dodge
    if (canReact && !p.noDodge && !d.winded && d.sta >= R.dodge.minStamina && !dActing && d.st.dodge > 0) {
      if (rng.chance(Math.min(0.9, d.st.dodge * tac.dodge))) {
        d.sta -= R.dodge.staminaCost;
        d.dodges++;
        d.act = null;
        d.busyUntil = t + R.dodge.hopTicks + 2;
        emit(t, 'dodge', d.side, { target: a.side, move: p.move });
        moveAway(d, R.dodge.hop, R.dodge.hopTicks, t);
        if (d.ab.has('centred-mind')) d.nextCrit = true;
        tryCounter(d, a, p, true, R.dodge.hopTicks, t);
        return;
      }
    }

    // block
    const blockChance = Math.min(0.9, (d.st.block + (d.ab.has('bulwark') ? R.abilities.bulwark.blockBonus : 0)) * tac.block);
    const blocked = canReact && !p.unblockable && d.sta >= R.block.staminaCost && d.st.block > 0 && rng.chance(blockChance);

    // damage
    const crit = a.nextCrit || rng.chance(a.st.crit);
    if (a.nextCrit) {
      a.nextCrit = false;
      emit(t, 'ability', a.side, { target: d.side, move: 'ability.centred-mind', text: 'centred-mind' });
    }
    const defMult = (d.boss && d.phase >= 3 ? R.boss.phase3DefMult : 1) * (1 - p.ignoreDef);
    const bonus = (d.boss && d.phase >= 2 ? R.boss.phase2DamageTaken : 1) * (blocked ? R.blockMultiplier : 1);
    const power = act.plan.hits[act.idx] ?? 1;
    const dmg = computeDamage({ attack: a.st.atk, power, critChance: 0, critMult: a.st.critMult, targetDefence: d.st.def * defMult, bonusMultiplier: bonus, forceCrit: crit }, rng);
    const amount = Math.min(d.hp, dmg.amount);
    d.hp -= amount;
    a.dmg += amount;

    if (blocked) {
      d.sta = Math.max(0, d.sta - R.block.staminaCost);
      emit(t, 'block', d.side, { target: a.side, move: p.move, amount });
      if (d.ab.has('bulwark')) {
        d.sta = Math.min(d.st.stamina, d.sta + R.abilities.bulwark.staminaOnBlock);
        emit(t, 'ability', d.side, { target: a.side, move: 'ability.bulwark', text: 'bulwark' });
      }
    } else {
      if (dmg.crit) a.crits++;
      emit(t, 'hit', a.side, { target: d.side, move: p.move, amount, crit: dmg.crit || undefined, heavy: p.heavy || undefined });
      a.sig = Math.min(R.signature.charge, a.sig + R.signature.perHitDealt);
      d.sig = Math.min(R.signature.charge, d.sig + R.signature.perHitTaken);
    }

    if (d.hp <= 0) {
      finishBattle(t, a.side);
      return;
    }
    checkPhase(d, t);

    if (!blocked && p.heavy) {
      const canStagger = !d.boss || d.phase >= 2;
      if (p.knock > 0) moveAway(d, p.knock, 4, t);
      if (canStagger) {
        emit(t, 'stagger', d.side, { target: a.side, move: p.move, dur: R.staggerTicks });
        interrupt(d, R.staggerTicks, t);
      }
    }
    if (blocked) tryCounter(d, a, p, false, 1, t);
  };

  // ───────── decisions

  const weighted = (opts: { w: number; v: string }[]): string => {
    const total = opts.reduce((s, o) => s + o.w, 0);
    let roll = rng.next() * total;
    for (const o of opts) {
      roll -= o.w;
      if (roll < 0) return o.v;
    }
    return opts[opts.length - 1]!.v;
  };

  const waitTicks = (f: Fighter, t: number): void => {
    f.busyUntil = t + rng.int(R.wanderWaitTicks[0], R.wanderWaitTicks[1]);
  };

  const decide = (f: Fighter, t: number): void => {
    const d = dist(t);
    if (f.boss) {
      const choice = chooseBossAction(f.phase, d, t >= f.runeReadyAt, rng);
      if ('plan' in choice) {
        if (choice.plan.move === 'boss.runebolt') f.runeReadyAt = t + R.boss.runebolt.cooldownTicks;
        beginPlan(f, choice.plan, t, 0);
        return;
      }
      if ('approach' in choice) {
        if (!moveToward(f, R.bossRange - R.approachSlack, R.approachStep, null, t)) f.busyUntil = t + 2;
        else f.busyUntil = t + F[f.side].dur;
        return;
      }
      waitTicks(f, t);
      return;
    }
    const tac = R.tactics[f.spec.loadout.tactic];
    const sp = sigPlan[f.side];
    if (sp && f.sig >= R.signature.charge && d <= sp.reach && rng.chance(tac.signature)) {
      f.sig = 0;
      beginPlan(f, sp, t, 0);
      return;
    }
    if (d > R.meleeRange) {
      if (moveToward(f, R.meleeRange - R.approachSlack, R.approachStep, null, t)) f.busyUntil = t + f.dur;
      else f.busyUntil = t + 2;
      return;
    }
    const opts: { w: number; v: string }[] = [{ w: tac.wait, v: 'wait' }];
    if (f.sta >= R.light.stamina) opts.push({ w: tac.light, v: 'light' });
    if (f.sta >= R.heavy.stamina && !f.winded) opts.push({ w: tac.heavy, v: 'heavy' });
    const acts = [...f.ab].filter((id) => ACTIVE_ATTACKS.has(id) && f.sta >= (abilityPlan(id)?.stamina ?? 999) && !f.winded);
    if (acts.length) opts.push({ w: tac.ability, v: 'ability' });
    const choice = weighted(opts);
    if (choice === 'wait') waitTicks(f, t);
    else if (choice === 'light') beginPlan(f, lightPlan(), t, 0);
    else if (choice === 'heavy') beginPlan(f, heavyPlan(), t, 0);
    else {
      const id = acts[Math.floor(rng.next() * acts.length)]!;
      beginPlan(f, abilityPlan(id)!, t, 0);
    }
  };

  // ───────── main loop

  emit(0, 'start', 'a', { x: R.arena.startA, x2: R.arena.startB });

  for (let t = 1; t <= R.maxTicks && !ended; t++) {
    const order: Side[] = t % 2 === 1 ? ['a', 'b'] : ['b', 'a'];
    for (const s of order) {
      if (ended) break;
      const f = F[s];
      // resources
      f.sta = Math.min(f.st.stamina, f.sta + f.st.staminaRegen / SIM_TICK_HZ);
      if (!f.boss) f.sig = Math.min(R.signature.charge, f.sig + (R.signature.perSecond * f.st.signatureRate) / SIM_TICK_HZ);
      if (!f.winded && f.sta < R.winded.enter) {
        f.winded = true;
        emit(t, 'stamina-low', s, { text: 'Winded' });
      } else if (f.winded && f.sta >= R.winded.exit) f.winded = false;
      if (f.ab.has('second-wind') && !f.windUsed && f.sta < f.st.stamina * R.abilities['second-wind'].below) {
        f.windUsed = true;
        const before = f.sta;
        f.sta = Math.min(f.st.stamina, f.sta + f.st.stamina * R.abilities['second-wind'].restore);
        emit(t, 'ability', s, { move: 'ability.second-wind', amount: Math.round(f.sta - before), text: 'second-wind' });
      }
      // act progress
      if (f.act) {
        const act = f.act;
        if (!act.started && t >= act.startAt) startWindup(f, act, t);
        if (act.started && t >= act.strikeAt && f.act === act) {
          resolveStrike(f, act, t);
          if (ended) break;
          if (f.act === act) {
            if (act.idx + 1 < act.plan.hits.length) {
              act.idx++;
              startWindup(f, act, t);
            } else {
              f.act = null;
              f.busyUntil = t + ticksFor(f, act.plan.recover);
            }
          }
        }
      }
      if (!f.act && t >= f.busyUntil && t >= f.staggerUntil) decide(f, t);
    }
  }

  let winner: BattleResult['winner'];
  if (!ended) {
    const fa = F.a.hp / F.a.maxHp;
    const fb = F.b.hp / F.b.maxHp;
    winner = Math.abs(fa - fb) < 1e-9 ? 'draw' : fa > fb ? 'a' : 'b';
    emit(R.maxTicks, 'end', winner === 'draw' ? 'a' : winner, { text: 'timeout' });
  } else {
    winner = events[events.length - 1]!.actor;
  }
  const last = events[events.length - 1]!;
  return {
    winner,
    ticks: last.t,
    events,
    summary: {
      damageA: F.a.dmg, damageB: F.b.dmg, critsA: F.a.crits, critsB: F.b.crits,
      dodgesA: F.a.dodges, dodgesB: F.b.dodges, countersA: F.a.counters, countersB: F.b.counters,
      signaturesA: F.a.sigs, signaturesB: F.b.sigs,
    },
  };
}
