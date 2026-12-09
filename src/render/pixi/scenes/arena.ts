// The Arena: the boss (or a rival) waiting, the rival line-up, and the battle playback itself.
// Battles are played from the simulator's event log; the canvas never decides an outcome.
import { Container } from 'pixi.js';
import type { BattleEvent, BattleResult, BattleSetup, HeroLook } from '../../../core/types';
import { SIM_TICK_HZ } from '../../../core/types';
import { createArena, type Arena } from '../../env/arena';
import type { BossClip } from '../../boss/anvilheart';
import { HitStop, type HitClass } from '../../engine/feel';
import { EventCursor, calloutFor, hudAt } from '../../scenes/sequence';
import type { BattleHud } from '../../director';
import { sfx } from '../../../audio/sfx';
import type { PixiScene, SceneContext } from '../GameCanvas';
import type { QualityLevel } from '../quality';
import { BossActor, EnvView, FxLayer, HeroActor, frameOffset, makeCamera } from '../world';
import { FAMILY_FX, drawFloatWord, familyOf } from './common';

export type ArenaMode =
  | { kind: 'arena'; look: HeroLook; bossTier: 1 | 2 | 3; defeated: boolean }
  | { kind: 'rivals'; looks: { id: string; look: HeroLook; name: string }[]; selected?: string }
  | {
      kind: 'battle'; setup: BattleSetup; result: BattleResult; speed: 1 | 2 | 4; reducedMotion: boolean;
      onHud: (hud: BattleHud) => void; onDone: () => void;
    };

export interface ArenaHooks { rivalTap(id: string): void }

type Side = 'a' | 'b';
type Actor = HeroActor | BossActor;

interface Battle {
  setup: BattleSetup;
  result: BattleResult;
  cursor: EventCursor;
  t: number;
  duration: number;
  speed: number;
  onHud: (h: BattleHud) => void;
  onDone: () => void;
  ended: boolean;
  endAt: number;
  doneCalled: boolean;
  callout: string | null;
  calloutUntil: number;
  lastHudAt: number;
  lastHudKey: string;
  telegraph: { x0: number; x1: number; from: number; until: number } | null;
}

const BOSS_MOVE: Record<string, string> = { hammerfall: 'Hammerfall', sweep: 'Sweep', runebolt: 'Runebolt', forgequake: 'Forgequake', barrage: 'Barrage' };
const LANE: Record<string, number> = { hammerfall: 46, sweep: 64, runebolt: 999, forgequake: 999, barrage: 54 };

export class ArenaScene implements PixiScene {
  readonly id = 'arena';
  private ctx!: SceneContext;
  private readonly world = new Container({ label: 'world' });
  private readonly actorsLayer = new Container({ label: 'actors' });
  private env: Arena | null = null;
  private envView: EnvView | null = null;
  private envKey = '';
  private fx!: FxLayer;
  private cam = makeCamera(false);
  private readonly hitStop = new HitStop();
  private mode: ArenaMode;
  private heroA: HeroActor | null = null;
  private heroB: HeroActor | null = null;
  private boss: BossActor | null = null;
  private rivals: { id: string; actor: HeroActor }[] = [];
  private battle: Battle | null = null;
  private frameY = 0;
  private frameTarget = 0;
  private clock = 0;

  constructor(mode: ArenaMode, private readonly hooks: ArenaHooks) { this.mode = mode; }

  mount(ctx: SceneContext): void {
    this.ctx = ctx;
    this.cam = makeCamera(ctx.reducedMotion);
    this.hitStop.reduced = ctx.reducedMotion;
    ctx.root.addChild(this.world);
    this.fx = new FxLayer(ctx, 23);
    this.apply(this.mode, true);
  }

  accept(mode: ArenaMode): boolean {
    if (!this.ctx) {
      if (this.mode.kind === 'battle' && mode !== this.mode) this.mode.onDone();
      this.mode = mode;
      return true;
    }
    this.apply(mode, false);
    return true;
  }

  // ── modes ────────────────────────────────────────────────────────────────────────────────

  private apply(mode: ArenaMode, first: boolean): void {
    const bt = this.battle;
    if (mode.kind === 'battle' && bt && !bt.doneCalled && bt.setup === mode.setup && bt.result === mode.result) {
      // The same battle asked for again (React re-running an effect): keep playing, take the new callbacks.
      bt.onHud = mode.onHud;
      bt.onDone = mode.onDone;
      bt.speed = mode.speed;
      this.mode = mode;
      return;
    }
    if (bt && !bt.doneCalled) this.finishBattle(true);
    this.mode = mode;
    const variant = mode.kind === 'arena' && mode.bossTier === 3 ? 'wilds'
      : mode.kind === 'battle' && mode.setup.b.kind === 'boss' && mode.setup.b.id.endsWith(':3') ? 'wilds' : 'ring';
    this.ensureEnv(variant);
    const env = this.env!;
    this.clearRivals();
    if (mode.kind === 'arena') {
      this.dropHeroB();
      const a = this.ensureHeroA(mode.look);
      a.halo = null;
      a.x = Math.round(env.w * 0.2); a.y = env.floorY; a.facing = 1;
      a.rig.setExpression('determined');
      a.rig.play('idle', { loop: true });
      const boss = this.ensureBoss();
      boss.x = Math.round(env.w * 0.74); boss.y = env.floorY; boss.facing = -1;
      boss.rig.reset();
      boss.rig.setPhase(mode.bossTier);
      boss.rig.play('idle');
      this.frameTarget = frameOffset('docked', env.floorY, this.ctx.height, this.ctx.scale);
    } else if (mode.kind === 'rivals') {
      this.dropHeroB();
      this.dropBoss();
      if (this.heroA) this.heroA.sprite.visible = false;
      const n = Math.min(6, mode.looks.length);
      const gap = (env.w - 30) / Math.max(1, n);
      mode.looks.slice(0, n).forEach((r, i) => {
        const actor = new HeroActor(this.ctx, r.look, 31 + i);
        const back = i % 2 === 1;
        actor.x = Math.round(15 + gap * (i + 0.5));
        actor.y = env.floorY - (back ? 8 : 0);
        actor.facing = actor.x < env.w / 2 ? 1 : -1;
        actor.rig.play(r.id === mode.selected ? 'cheer' : 'idle', { loop: true });
        actor.sprite.alpha = !mode.selected || r.id === mode.selected ? 1 : 0.72;
        this.rivals.push({ id: r.id, actor });
      });
      // back row first so the front row overlaps it
      for (const r of [...this.rivals].sort((p, q) => p.actor.y - q.actor.y)) this.actorsLayer.addChild(r.actor.sprite);
      this.frameTarget = frameOffset('docked', env.floorY, this.ctx.height, this.ctx.scale);
    } else {
      this.startBattle(mode);
      this.frameTarget = 0;
    }
    if (first) this.frameY = this.frameTarget;
  }

  private ensureEnv(variant: 'ring' | 'wilds'): void {
    const key = `${variant}|${this.ctx.width}x${this.ctx.height}`;
    if (key === this.envKey) return;
    this.envKey = key;
    this.envView?.destroy();
    this.env = createArena(this.ctx.width, this.ctx.height, { variant });
    this.envView = new EnvView(this.ctx, this.env);
    this.world.removeChildren();
    this.world.addChild(this.envView.back, this.actorsLayer, this.envView.front, this.fx.sprite);
  }

  private ensureHeroA(look: HeroLook): HeroActor {
    if (!this.heroA) { this.heroA = new HeroActor(this.ctx, look, 5); this.actorsLayer.addChild(this.heroA.sprite); }
    else if (this.heroA.rig.look !== look) this.heroA.rig.setLook(look);
    this.heroA.sprite.visible = true;
    this.heroA.rig.rim = 1;
    return this.heroA;
  }

  private ensureBoss(): BossActor {
    // the boss is always drawn first: the hero stays in front of it
    if (!this.boss) { this.boss = new BossActor(this.ctx); this.actorsLayer.addChildAt(this.boss.sprite, 0); }
    this.boss.sprite.visible = true;
    return this.boss;
  }

  private dropBoss(): void { if (this.boss) this.boss.sprite.visible = false; }
  private dropHeroB(): void { if (this.heroB) { this.heroB.sprite.destroy(); this.heroB = null; } }
  private clearRivals(): void { for (const r of this.rivals) r.actor.sprite.destroy(); this.rivals = []; }

  // ── battle ───────────────────────────────────────────────────────────────────────────────

  private simX(x: number): number {
    const w = this.env!.w;
    const k = w <= 230 ? 1 : Math.min(1.5, w / 195);
    return Math.round(w / 2 + (x - 97.5) * k);
  }

  private startBattle(m: Extract<ArenaMode, { kind: 'battle' }>): void {
    const env = this.env!;
    const lookA = m.setup.a.look ?? this.heroA?.rig.look;
    if (!lookA) throw new Error('battle needs the hero look');
    const a = this.ensureHeroA(lookA);
    a.y = env.floorY; a.facing = 1;
    a.rig.setExpression('determined');
    let b: Actor;
    if (m.setup.b.kind === 'boss') {
      this.dropHeroB();
      const boss = this.ensureBoss();
      const tier = Number(m.setup.b.id.split(':')[1] ?? 1);
      boss.rig.reset();
      boss.rig.setPhase(1);
      void tier;
      a.halo = 'rgba(255,236,200,0.55)';
      b = boss;
    } else {
      a.halo = null;
      this.dropBoss();
      this.dropHeroB();
      const hb = new HeroActor(this.ctx, m.setup.b.look ?? lookA, 9);
      hb.rig.rim = -1;
      this.actorsLayer.addChildAt(hb.sprite, 0);
      this.heroB = hb;
      b = hb;
    }
    b.y = env.floorY; b.facing = -1;
    this.hitStop.reset();
    this.battle = {
      setup: m.setup, result: m.result, cursor: new EventCursor(m.result.events), t: 0,
      duration: m.result.ticks / SIM_TICK_HZ, speed: m.speed, onHud: m.onHud, onDone: m.onDone,
      ended: false, endAt: 0, doneCalled: false, callout: null, calloutUntil: 0, lastHudAt: -1, lastHudKey: '',
      telegraph: null,
    };
    // place fighters at their start marks before the first frame
    const start = m.result.events.find((e) => e.type === 'start');
    a.moveTo(this.simX(start?.x ?? 50), 0);
    b.moveTo(this.simX(start?.x2 ?? 145), 0);
    this.idle(a); this.idle(b);
    this.pushHud(true);
  }

  private actor(side: Side): Actor | null {
    if (side === 'a') return this.heroA;
    return this.heroB ?? this.boss;
  }

  private idle(a: Actor): void {
    if (a instanceof HeroActor) a.rig.play('idle', { loop: true });
    else a.rig.play('idle');
  }

  private bossMove(e: BattleEvent): string | null {
    const m = (e.move ?? '').replace(/^boss\./, '');
    return BOSS_MOVE[m] ? m : null;
  }

  private handle(e: BattleEvent): void {
    const bt = this.battle!;
    const names = { a: bt.setup.a.name, b: bt.setup.b.name };
    const call = calloutFor(e, names);
    if (call) { bt.callout = call; bt.calloutUntil = bt.t + 1.4; }
    const me = this.actor(e.actor as Side);
    const other = this.actor((e.actor === 'a' ? 'b' : 'a') as Side);
    if (!me) return;
    const speed = bt.speed;
    switch (e.type) {
      case 'start': break;
      case 'move': {
        const dur = Math.max(0.05, (e.dur ?? 4) / SIM_TICK_HZ);
        me.moveTo(this.simX(e.x2 ?? e.x ?? me.x), dur);
        if (me instanceof HeroActor) { if (me.rig.currentClip === 'idle' || me.rig.currentClip === 'recover') me.rig.play('run', { loop: true, speed }); }
        else me.rig.play('walk', { speed });
        break;
      }
      case 'windup': {
        if (me instanceof HeroActor) {
          me.rig.play(e.heavy ? 'windupHeavy' : 'windupLight', { speed });
          if ((e.move ?? '').startsWith('signature.')) this.burstAt(me, FAMILY_FX[familyOf(me.rig.look)], 26);
        } else {
          const mv = this.bossMove(e);
          if (mv) {
            const strike = this.findNext(e, 'strike');
            const simDur = strike ? (strike.t - e.t) / SIM_TICK_HZ : 1;
            const clip = `windup${BOSS_MOVE[mv]}` as BossClip;
            const authored = me.rig.durationOf(clip);
            // Barrage telegraphs every hit in the sim; the rig plays one wind-up for the whole volley.
            const volley = mv === 'barrage' && (me.rig.clip === 'windupBarrage' || me.rig.clip === 'strikeBarrage');
            if (!volley) me.rig.play(clip, { speed: (authored / Math.max(0.2, simDur)) * speed });
            const lane = LANE[mv] ?? 50;
            const x0 = me.x;
            const x1 = lane >= 999 ? (me.facing < 0 ? 0 : this.env!.w) : me.x + me.facing * lane;
            bt.telegraph = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), from: bt.t, until: bt.t + simDur };
            if (mv === 'forgequake') sfx.play('boss_roar');
          }
        }
        break;
      }
      case 'strike': {
        if (me instanceof HeroActor) {
          me.rig.play(e.heavy ? 'strikeHeavy' : 'strikeLight', { speed });
          sfx.play(e.heavy ? 'swing_heavy' : 'swing_light');
        } else {
          const mv = this.bossMove(e);
          if (mv && !(mv === 'barrage' && me.rig.clip === 'strikeBarrage')) me.rig.play(`strike${BOSS_MOVE[mv]}` as BossClip, { speed });
          if (mv === 'hammerfall') sfx.play('boss_slam');
          else if (mv === 'forgequake') { sfx.play('boss_quake'); this.cam.addTrauma(0.45); }
          bt.telegraph = null;
        }
        if (e.text === 'miss' && other) this.fx.word('MISS', other.x, other.y - 58, '#c9bba3');
        break;
      }
      case 'hit': {
        const target = this.actor(e.target as Side);
        if (!target) break;
        const cls: HitClass = e.crit ? 'crit' : e.heavy ? 'heavy' : 'normal';
        const stop = this.hitStop.resolve(cls, this.clock);
        me.hold = stop.local; target.hold = stop.local;
        this.globalStop = Math.max(this.globalStop, stop.global);
        if (target instanceof HeroActor) { target.rig.play(e.heavy ? 'stagger' : 'hit', { speed }); target.rig.flash(e.crit ? 60 : 40); }
        else { target.rig.play('hit', { speed }); target.rig.flash(e.crit ? 0.06 : 0.04); }
        const dir = target.x > me.x ? 1 : -1;
        this.cam.kick(dir * (e.crit ? 5 : e.heavy ? 4 : 2), e.heavy ? 2 : 0);
        if (e.crit || e.heavy) this.cam.addTrauma(e.crit ? 0.25 : 0.18);
        const top = target instanceof BossActor ? target.y - 70 : target.y - 52;
        const tx = target instanceof BossActor ? target.visX : target.x;
        this.fx.emit({ count: e.crit ? 18 : 10, x: tx - dir * 6, y: top + 22, speed: [30, 90], angle: dir > 0 ? [-0.9, 0.9] : [Math.PI - 0.9, Math.PI + 0.9], life: [0.15, 0.4], size: [1, 2], gravity: 120, drag: 0.2, colors: e.crit ? ['#ffffff', '#ffe08a', '#e8b75a'] : ['#ffffff', '#ffd08a'], additive: true });
        if (e.amount) this.fx.word(String(Math.round(e.amount)), tx, top, e.crit ? '#ffe08a' : '#ffffff', !!e.crit);
        sfx.play(e.crit ? 'crit' : e.heavy ? 'hit_heavy' : 'hit_light');
        break;
      }
      case 'dodge':
        if (me instanceof HeroActor) me.rig.play('dodge', { speed });
        this.fx.word('DODGE', me.x, me.y - 58, '#3fb8b0');
        sfx.play('dodge');
        break;
      case 'block':
        if (me instanceof HeroActor) me.rig.play('block', { speed });
        this.fx.word('BLOCK', me.x, me.y - 58, '#c9d3d8');
        this.fx.emit({ count: 6, x: me.x + me.facing * 8, y: me.y - 30, speed: [20, 60], angle: [-Math.PI, 0], life: [0.2, 0.4], size: [1, 1], gravity: 80, drag: 0.3, colors: ['#c9d3d8', '#ffffff'], additive: false });
        sfx.play('block');
        break;
      case 'counter': sfx.play('counter'); break;
      case 'stagger':
        if (me instanceof HeroActor) me.rig.play('stagger', { speed }); else me.rig.play('stagger', { speed });
        sfx.play('stagger');
        break;
      case 'phase': {
        if (me instanceof BossActor) {
          const p = (e.phase ?? 2) as 2 | 3;
          me.rig.setPhase(p);
          me.rig.play(p === 3 ? 'phase3' : 'phase2', { speed });
        }
        this.cam.addTrauma(0.6);
        this.globalStop = Math.max(this.globalStop, this.hitStop.resolve('phase', this.clock).global);
        sfx.play('boss_phase');
        break;
      }
      case 'ko': {
        const winner = this.actor(e.target as Side);
        if (me instanceof HeroActor) { me.rig.play('defeat'); me.rig.setExpression('hurt'); }
        else { me.rig.play('death'); sfx.play('boss_death'); }
        if (winner instanceof HeroActor) { winner.rig.play('victory'); winner.rig.setExpression('happy'); }
        this.globalStop = Math.max(this.globalStop, this.hitStop.resolve('kill', this.clock).global);
        this.cam.addTrauma(0.4);
        break;
      }
      case 'end': {
        bt.ended = true;
        bt.endAt = bt.t + (this.ctx.reducedMotion ? 0.8 : 1.8);
        const won = bt.result.winner === 'a';
        sfx.play(won ? 'victory' : 'defeat');
        break;
      }
      default:
        if (e.type.startsWith('ability') || (e.move ?? '').startsWith('ability.')) {
          if (me instanceof HeroActor) { me.rig.play('cast', { speed }); this.burstAt(me, FAMILY_FX[familyOf(me.rig.look)], 20); }
        }
    }
  }

  private globalStop = 0;

  private findNext(from: BattleEvent, type: BattleEvent['type']): BattleEvent | null {
    const ev = this.battle!.result.events;
    const i = ev.indexOf(from);
    for (let j = i + 1; j < ev.length; j++) if (ev[j]!.type === type && ev[j]!.actor === from.actor) return ev[j]!;
    return null;
  }

  private burstAt(a: Actor, colors: readonly string[], count: number): void {
    this.fx.emit({ count, x: a.x, y: a.y - 26, speed: [20, 60], angle: [-Math.PI, Math.PI], life: [0.3, 0.8], size: [1, 2], gravity: -10, drag: 0.4, colors, additive: true });
  }

  private pushHud(force = false): void {
    const bt = this.battle!;
    const h = hudAt(bt.result, bt.t, bt.setup.a.stats.hp, bt.setup.b.stats.hp);
    const callout = bt.t < bt.calloutUntil ? bt.callout : null;
    const done = bt.doneCalled || (bt.ended && bt.t >= bt.endAt);
    const key = `${h.hpA}|${h.hpB}|${Math.round(h.staA)}|${Math.round(h.staB)}|${h.phase}|${callout}|${done}`;
    if (!force && key === bt.lastHudKey && bt.t - bt.lastHudAt < 0.25) return;
    bt.lastHudKey = key;
    bt.lastHudAt = bt.t;
    bt.onHud({
      t: Math.min(bt.t, bt.duration), duration: bt.duration, hpA: h.hpA, hpB: h.hpB,
      maxHpA: bt.setup.a.stats.hp, maxHpB: bt.setup.b.stats.hp, staA: h.staA, staB: h.staB,
      maxStaA: bt.setup.a.stats.stamina, maxStaB: bt.setup.b.stats.stamina, phase: h.phase, callout, done,
    });
  }

  private finishBattle(silent: boolean): void {
    const bt = this.battle;
    if (!bt || bt.doneCalled) return;
    for (const e of bt.cursor.rest()) if (e.type === 'ko' || e.type === 'phase') this.handleQuiet(e);
    bt.t = Math.max(bt.t, bt.duration);
    bt.ended = true;
    bt.doneCalled = true;
    bt.telegraph = null;
    if (!silent) this.pushHud(true);
    bt.onDone();
  }

  /** Final poses without sounds or effects (Skip). */
  private handleQuiet(e: BattleEvent): void {
    const me = this.actor(e.actor as Side);
    if (!me) return;
    if (e.type === 'phase' && me instanceof BossActor) me.rig.setPhase((e.phase ?? 2) as 2 | 3);
    if (e.type === 'ko') {
      const winner = this.actor(e.target as Side);
      if (me instanceof HeroActor) me.rig.play('defeat'); else me.rig.play('death');
      if (winner instanceof HeroActor) winner.rig.play('victory');
    }
  }

  setSpeed(s: 1 | 2 | 4): void { if (this.battle) this.battle.speed = s; }

  skip(): void { this.finishBattle(false); }

  // ── frame ────────────────────────────────────────────────────────────────────────────────

  update(dt: number, t: number): void {
    if (!this.env || !this.envView) return;
    this.clock += dt;
    const bt = this.battle;
    let sdt = dt;
    if (bt && !bt.doneCalled) {
      sdt = dt * bt.speed;
      if (this.globalStop > 0) { const used = Math.min(this.globalStop, dt); this.globalStop -= used; sdt = (dt - used) * bt.speed; }
      bt.t += sdt;
      for (const e of bt.cursor.advance(bt.t)) this.handle(e);
      // fighters drift back to idle when a one-shot clip ends
      for (const a of [this.actor('a'), this.actor('b')]) {
        if (a instanceof HeroActor && !a.moving && a.rig.currentClip === 'run') a.rig.play('idle', { loop: true });
      }
      this.pushHud();
      if (bt.ended && bt.t >= bt.endAt) this.finishBattle(false);
    }
    for (const a of [this.heroA, this.heroB, this.boss]) if (a && a.sprite.visible) { a.update(sdt); a.render(); }
    for (const r of this.rivals) { r.actor.update(dt); r.actor.render(); }
    this.drawTelegraph();
    this.fx.update(sdt);
    this.fx.render(drawFloatWord);
    this.cam.update(dt);
    this.envView.update(t);
    this.envView.parallax(this.cam.offset.x, this.cam.offset.y);
    // cinematic framing move between docked (arena tab) and full (battle)
    this.frameY += (this.frameTarget - this.frameY) * Math.min(1, dt * (this.ctx.reducedMotion ? 60 : 5));
    this.world.position.set(Math.round(this.cam.offset.x), Math.round(this.frameY + this.cam.offset.y));
  }

  private drawTelegraph(): void {
    const bt = this.battle;
    const env = this.env!;
    if (!bt || !bt.telegraph || bt.t > bt.telegraph.until) { this.fx.under = null; return; }
    const tg = bt.telegraph;
    const k = Math.min(1, (bt.t - tg.from) / Math.max(0.1, tg.until - tg.from));
    const pulse = this.ctx.reducedMotion ? 0.5 : 0.35 + 0.25 * Math.sin(bt.t * 18);
    this.fx.under = (c) => {
      const y0 = env.floorBand.y0;
      const h = Math.max(4, env.floorBand.y1 - env.floorBand.y0);
      c.fillStyle = `rgba(217,83,79,${(0.18 + pulse * 0.35).toFixed(3)})`;
      c.fillRect(Math.round(tg.x0), y0, Math.round(tg.x1 - tg.x0), h);
      // the fill sweeps toward the strike so the timing reads
      c.fillStyle = 'rgba(255,214,150,0.55)';
      const fillW = Math.round((tg.x1 - tg.x0) * k);
      c.fillRect(Math.round(this.boss && this.boss.facing < 0 ? tg.x1 - fillW : tg.x0), y0 + h - 1, fillW, 1);
      c.fillStyle = '#e8b75a';
      c.fillRect(Math.round(tg.x0), y0, 1, h);
      c.fillRect(Math.round(tg.x1) - 1, y0, 1, h);
    };
  }

  tap(x: number, y: number): void {
    if (this.mode.kind !== 'rivals') return;
    const wy = y - this.world.y;
    for (const r of [...this.rivals].sort((p, q) => q.actor.y - p.actor.y)) {
      if (r.actor.contains(x, wy)) { this.hooks.rivalTap(r.id); return; }
    }
  }

  setQuality(q: QualityLevel): void { this.envView?.setQuality(q); this.fx.setQuality(q); }
  setReducedMotion(on: boolean): void {
    this.cam.reduced = on;
    this.hitStop.reduced = on;
    for (const a of [this.heroA, this.heroB]) if (a) a.rig.reducedMotion = on;
  }

  resize(): void {
    this.envKey = '';
    const keepVariant = this.env?.variant ?? 'ring';
    this.fx.destroy();
    this.fx = new FxLayer(this.ctx, 23);
    this.ensureEnv(keepVariant);
    const env = this.env!;
    for (const a of [this.heroA, this.heroB, this.boss]) if (a) a.y = env.floorY;
    if (this.mode.kind !== 'battle') this.apply(this.mode, true);
  }

  destroy(): void {
    if (this.battle && !this.battle.doneCalled) this.finishBattle(true);
  }
}
