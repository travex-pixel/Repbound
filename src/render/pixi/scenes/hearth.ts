// The Hearth: the hero's sanctuary, alive with idle behaviours, taps and time of day. Also hosts the
// title screen, the look preview and the Forge (workout reward) sequence, so moving between them
// never cuts to black.
import { Container, Graphics } from 'pixi.js';
import type { HeroLook, VitalityState } from '../../../core/types';
import { createHearth, type Hearth, type HearthSpotId, type SanctuaryTier, type TimeOfDay } from '../../env/hearth';
import type { ClipId } from '../../rig/clips';
import type { Expression } from '../../rig/painters/env';
import { planForge, type ForgeBeat, type ForgePlan } from '../../scenes/sequence';
import type { SceneRequest } from '../../director';
import type { RewardEvent } from '../../../state/store';
import { sfx } from '../../../audio/sfx';
import type { PixiScene, SceneContext } from '../GameCanvas';
import type { QualityLevel } from '../quality';
import { EnvView, FxLayer, HeroActor, frameOffset, makeCamera } from '../world';
import { pickHearthTarget } from '../hit';
import { EMBER_SPEC, FAMILY_FX, drawFloatWord, familyOf } from './common';

export type HearthMode =
  | { kind: 'hearth'; look: HeroLook; tier: number; trophies: string[]; vitality: VitalityState; mood: 'idle' | 'prepare' | 'inspect' | 'cheer' }
  | { kind: 'title' }
  | { kind: 'preview'; look: HeroLook; clip?: string; tier?: number }
  | Extract<SceneRequest, { kind: 'forge' }>;

export interface HearthProbe {
  scale: number; zoom: number; floorY: number; behaviour: string;
  objects: Record<string, { x: number; y: number; w: number; h: number }>;
  hero: { x: number; y: number; w: number; h: number } | null; heroX: number; tint: number;
}

export interface HearthHooks {
  heroTap(): void;
  timeOfDay(): TimeOfDay;
}

interface Behaviour { spot: HearthSpotId; clip: ClipId; expr: Expression | null; min: number; max: number; face?: 1 | -1 }

const B: Record<string, Behaviour> = {
  fire: { spot: 'hearth', clip: 'sit', expr: 'happy', min: 7, max: 12 },
  dummy: { spot: 'dummy', clip: 'practise', expr: 'determined', min: 5, max: 8 },
  rack: { spot: 'rack', clip: 'sharpen', expr: 'neutral', min: 5, max: 8 },
  stretch: { spot: 'centre', clip: 'stretch', expr: 'neutral', min: 4, max: 6 },
  trophy: { spot: 'trophy', clip: 'inspect', expr: 'happy', min: 3, max: 5 },
  window: { spot: 'window', clip: 'inspect', expr: 'neutral', min: 3, max: 5 },
  idle: { spot: 'centre', clip: 'idle', expr: null, min: 3, max: 5 },
  sleep: { spot: 'hearth', clip: 'sleep', expr: 'sleep', min: 14, max: 22 },
};

/** Behaviour weights by vitality; night favours the fire and sleep. Readable, not random noise. */
function weightsFor(v: VitalityState, night: boolean, hasTrophies: boolean): [keyof typeof B, number][] {
  let table: [keyof typeof B, number][];
  switch (v) {
    case 'energised': table = [['dummy', 4], ['stretch', 2], ['rack', 1], ['fire', 1], ['idle', 1], ['window', 1]]; break;
    case 'rested': table = [['fire', 2], ['rack', 2], ['stretch', 2], ['dummy', 1], ['idle', 1], ['window', 1]]; break;
    case 'restless': table = [['window', 3], ['idle', 2], ['stretch', 2], ['fire', 1]]; break;
    case 'dormant': table = [['sleep', 1]]; break;
    case 'weary': table = [['fire', 3], ['sleep', 2], ['stretch', 1]]; break;
    default: table = [['idle', 1]];
  }
  if (hasTrophies && v !== 'dormant') table.push(['trophy', 1]);
  if (night && v !== 'dormant') table = table.map(([k, n]) => [k, k === 'fire' ? n * 3 : k === 'dummy' ? n * 0.5 : n] as [keyof typeof B, number]).concat([['sleep', 1]]);
  return table;
}

/** The sanctuary tier last shown, so a preview (Character sheet, look editor) shows the player's real room. */
let lastTier = 0;
/** Headroom for a 2× close-up: the tallest hero (stage 3) plus its hair, doubled, so the top is never cropped. */
const CLOSEUP_MIN_FOCUS = 2 * (60 + 8 + 6) + 4;

const WALK_SPEED = 26; // internal px per second

export class HearthScene implements PixiScene {
  readonly id = 'hearth';
  private ctx!: SceneContext;
  private world = new Container({ label: 'world' });
  private envView: EnvView | null = null;
  private env: Hearth | null = null;
  private envKey = '';
  private hero: HeroActor | null = null;
  private fx!: FxLayer;
  private dim = new Graphics();
  private cam = makeCamera(false);
  private mode: HearthMode;
  private behaviour: Behaviour = B.idle!;
  private behaviourLeft = 2;
  private walking: { x: number; then: Behaviour } | null = null;
  private queued: keyof typeof B | null = null;
  private reactLeft = 0;
  private rng = 1;
  // framing: world scale and where the hero's feet sit on screen (eased between modes)
  private zoom = 1;
  private zoomTarget = 1;
  private focusY = 0;
  private focusYTarget = 0;
  private framed = false;
  // forge
  private forge: { plan: ForgePlan; t: number; next: number; reward: RewardEvent; onDone: () => void; swapped: boolean; doneCalled: boolean } | null = null;

  constructor(mode: HearthMode, private readonly hooks: HearthHooks) {
    this.mode = mode;
  }

  mount(ctx: SceneContext): void {
    this.ctx = ctx;
    this.cam = makeCamera(ctx.reducedMotion);
    ctx.root.addChild(this.world);
    this.fx = new FxLayer(ctx, 11);
    this.apply(this.mode, true);
    const w = window as unknown as Record<string, unknown>;
    if (w.__REPBOUND_TEST__) w.__REPBOUND_RENDER__ = { hearth: () => this.probe() };
  }

  /** Test hook: the tap zones and the hero's drawn bounds on screen (CSS px), and the tint it is drawn with. */
  probe(): HearthProbe {
    const env = this.env!;
    const z = this.world.scale.x || 1, s = this.ctx.scale;
    const css = (r: { x: number; y: number; w: number; h: number }) => ({ x: (r.x * z + this.world.x) * s, y: (r.y * z + this.world.y) * s, w: r.w * z * s, h: r.h * z * s });
    const o = this.hero?.opaque();
    return {
      scale: s, zoom: z, floorY: env.floorY, behaviour: this.behaviour.clip,
      objects: Object.fromEntries(Object.entries(env.objects).map(([k, r]) => [k, css(r)])),
      hero: o ? css({ x: o.x0, y: o.y0, w: o.x1 - o.x0, h: o.y1 - o.y0 }) : null,
      heroX: this.hero?.x ?? 0, tint: this.hero ? this.hero.sprite.tint : 0xffffff,
    };
  }

  /** Same scene, new request: update in place (no fade). Returns false if this scene can't show it. */
  accept(mode: HearthMode): boolean {
    if (!this.ctx) {
      // Not mounted yet (still fading in): replace the request; a superseded forge still completes.
      if (this.mode.kind === 'forge' && mode !== this.mode) this.mode.onDone();
      this.mode = mode;
      return true;
    }
    this.apply(mode, false);
    return true;
  }

  private apply(mode: HearthMode, first: boolean): void {
    if (mode.kind === 'forge' && this.forge && !this.forge.doneCalled && this.forge.reward === mode.reward) {
      // The same reward asked for again (React re-running an effect): keep playing.
      this.forge.onDone = mode.onDone;
      this.mode = mode;
      return;
    }
    if (this.forge && mode.kind !== 'forge' && !this.forge.doneCalled) {
      // A new request while a forge plays: finish it silently so its onDone still fires once.
      this.finishForge();
    }
    this.mode = mode;
    const tod = mode.kind === 'title' ? 'night' : this.hooks.timeOfDay();
    const look = mode.kind === 'forge' ? mode.reward.lookBefore : mode.kind === 'title' ? null : mode.look;
    const tier = (mode.kind === 'hearth' ? mode.tier : mode.kind === 'forge' ? mode.reward.before.sanctuaryTier : mode.kind === 'preview' ? (mode.tier ?? lastTier) : 0) as SanctuaryTier;
    if (mode.kind === 'hearth') lastTier = Math.max(0, Math.min(3, mode.tier));
    const trophies = mode.kind === 'hearth' ? mode.trophies.map(trophyId) : [];
    this.ensureEnv(Math.max(0, Math.min(3, tier)) as SanctuaryTier, tod, look ? familyOf(look) : 'ember', trophies);
    if (look && !this.hero) this.makeHero(look);
    else if (look && this.hero && this.hero.rig.look !== look) this.hero.rig.setLook(look);
    if (mode.kind === 'title' && !this.hero) this.makeHero(null);
    const env = this.env!;
    const hero = this.hero!;
    hero.y = env.floorY;
    this.dim.visible = mode.kind === 'forge';
    switch (mode.kind) {
      case 'title':
        hero.x = env.sitX; hero.facing = this.towardFire(hero.x);
        this.setBehaviour(B.sleep!, 1e9);
        break;
      case 'preview':
        hero.x = env.spots.centre.x; hero.facing = 1; this.walking = null;
        hero.rig.setExpression(null);
        hero.rig.play((mode.clip as ClipId) ?? 'idle', { loop: true });
        this.behaviourLeft = 1e9;
        break;
      case 'forge': {
        hero.x = env.spots.centre.x; hero.facing = 1; this.walking = null;
        const plan = planForge(mode.reward, { reducedMotion: mode.reducedMotion });
        this.forge = { plan, t: 0, next: 0, reward: mode.reward, onDone: mode.onDone, swapped: false, doneCalled: false };
        hero.rig.setLook(mode.reward.lookBefore);
        hero.rig.play('cast', { loop: true });
        hero.rig.setExpression('determined');
        break;
      }
      case 'hearth':
        if (mode.mood === 'prepare') { this.walkTo(B.stretch!, first); }
        else if (mode.mood === 'cheer') { hero.rig.play('cheer'); this.behaviourLeft = 2; }
        else if (first) {
          hero.x = env.spots.centre.x + 12;
          this.pickBehaviour(true);
        } else if (this.behaviourLeft > 1e8 && !this.walking) {
          // back from a preview or the title, which hold their pose indefinitely: resume the day
          this.behaviourLeft = 0.3;
        }
        break;
    }
    this.layout();
  }

  private ensureEnv(tier: SanctuaryTier, tod: TimeOfDay, palette: string, trophies: string[]): void {
    const title = this.mode.kind === 'title';
    const key = `${title ? 'title|' : ''}${tier}|${tod}|${palette}|${trophies.join(',')}|${this.ctx.width}x${this.ctx.height}`;
    if (key === this.envKey) return;
    this.envKey = key;
    this.envView?.destroy();
    this.env = createHearth(this.ctx.width, this.ctx.height, tier, { timeOfDay: tod, palette, trophies, title });
    this.envView = new EnvView(this.ctx, this.env);
    this.world.removeChildren();
    // order: room (back) → forge dimmer → room (front: light layers, fire, motes) → hero → effects.
    // The hero is drawn above the light layers (their multiply and dithered pools turned it into a dark,
    // screen-doored blob) and lit by hand instead: see lightHero().
    this.world.addChild(this.envView.back, this.dim, this.envView.front);
    if (this.hero) this.world.addChild(this.hero.sprite);
    this.world.addChild(this.fx.sprite);
    const w = this.ctx.width, h = this.ctx.height;
    this.dim.clear().rect(-w, -h, w * 3, h * 3).fill({ color: 0x0b0806, alpha: 0.5 });
  }

  private makeHero(look: HeroLook | null): void {
    const l = look ?? TITLE_LOOK_FALLBACK;
    if (!l) return;
    this.hero = new HeroActor(this.ctx, l, 3);
    this.world.addChildAt(this.hero.sprite, this.world.getChildIndex(this.fx.sprite));
  }

  /**
   * Framing per mode. Close-ups use an integer 2× zoom on the hero (the 60 px source becomes a
   * 120 px-tall hero on screen) and keep the feet above the UI sheet that covers the lower screen.
   */
  private layout(): void {
    if (!this.env) return;
    const h = this.ctx.height;
    const m = this.mode;
    if (m.kind === 'forge') { this.zoomTarget = 2; this.focusYTarget = Math.max(CLOSEUP_MIN_FOCUS, Math.round(h * 0.35)); }
    else if (m.kind === 'preview') { this.zoomTarget = 2; this.focusYTarget = Math.max(CLOSEUP_MIN_FOCUS, Math.round(h * 0.43)); }
    else if (m.kind === 'hearth' && m.mood === 'prepare') { this.zoomTarget = 1; this.focusYTarget = this.env.floorY + frameOffset('docked', this.env.floorY, h, this.ctx.scale); }
    else { this.zoomTarget = 1; this.focusYTarget = this.env.floorY; }
    if (!this.framed || this.ctx.reducedMotion) { this.zoom = this.zoomTarget; this.focusY = this.focusYTarget; this.framed = true; }
  }

  private placeWorld(dt: number): void {
    const env = this.env!;
    const k = Math.min(1, dt * 7);
    this.zoom += (this.zoomTarget - this.zoom) * k;
    if (Math.abs(this.zoom - this.zoomTarget) < 0.01) this.zoom = this.zoomTarget;
    this.focusY += (this.focusYTarget - this.focusY) * k;
    const z = this.zoom;
    // horizontally: at 1× the room is shown whole; zoomed in, the hero is centred (clamped to the room)
    const heroX = this.hero?.x ?? env.w / 2;
    let x = z === 1 ? 0 : env.w / 2 - heroX * z;
    x = Math.min(0, Math.max(env.w - env.w * z, x));
    const y = this.focusY - env.floorY * z;
    this.world.scale.set(z);
    this.world.position.set(Math.round(x + this.cam.offset.x), Math.round(y + this.cam.offset.y));
  }

  // ── behaviour AI ─────────────────────────────────────────────────────────────────────────

  private rand(): number {
    this.rng = (this.rng * 1103515245 + 12345) & 0x7fffffff;
    return this.rng / 0x7fffffff;
  }

  private pickBehaviour(immediate = false): void {
    if (this.mode.kind !== 'hearth') return;
    let key: keyof typeof B;
    if (this.queued) { key = this.queued; this.queued = null; }
    else {
      const table = weightsFor(this.mode.vitality, this.hooks.timeOfDay() === 'night', this.mode.trophies.length > 0);
      const total = table.reduce((s, [, n]) => s + n, 0);
      let r = this.rand() * total;
      key = table[0]![0];
      for (const [k, n] of table) { r -= n; if (r <= 0) { key = k; break; } }
      if (B[key] === this.behaviour && table.length > 1) key = table[(table.findIndex(([k]) => k === key) + 1) % table.length]![0];
    }
    this.walkTo(B[key]!, immediate);
  }

  private walkTo(b: Behaviour, immediate: boolean): void {
    const hero = this.hero;
    const env = this.env;
    if (!hero || !env) return;
    const tx = this.spotX(b);
    if (immediate || Math.abs(tx - hero.x) < 3) { hero.x = immediate ? tx : hero.x; this.setBehaviour(b); return; }
    this.walking = { x: tx, then: b };
    hero.facing = tx > hero.x ? 1 : -1;
    hero.rig.setExpression(null);
    hero.rig.play('walk', { loop: true });
  }

  private spotX(b: Behaviour): number {
    const env = this.env!;
    if (b.spot === 'hearth') return env.sitX;
    const s = env.spots[b.spot];
    const off = b.spot === 'dummy' ? -14 : b.spot === 'rack' ? 12 : 0;
    return Math.round(Math.max(14, Math.min(env.w - 14, s.x + off)));
  }

  /** The fire's x (centre of its drawn art). */
  private fireX(): number {
    const f = this.env!.objects.fire;
    return f ? f.x + f.w / 2 : this.env!.spots.hearth.x;
  }

  /** Facing for a hero at x so that it looks at the fire. */
  private towardFire(x: number): 1 | -1 { return this.fireX() >= x ? 1 : -1; }

  private setBehaviour(b: Behaviour, dur?: number): void {
    const hero = this.hero!;
    this.behaviour = b;
    this.behaviourLeft = dur ?? b.min + this.rand() * (b.max - b.min);
    this.walking = null;
    const env = this.env!;
    if (b.spot === 'hearth') hero.facing = this.towardFire(hero.x);
    else if (b.spot === 'dummy') hero.facing = env.spots.dummy.x > hero.x ? 1 : -1;
    else if (b.spot === 'window' || b.spot === 'trophy') hero.facing = env.spots[b.spot].x > hero.x ? 1 : -1;
    hero.rig.setExpression(b.expr);
    hero.rig.play(b.clip, { loop: true });
  }

  // ── frame ────────────────────────────────────────────────────────────────────────────────

  update(dt: number, t: number): void {
    const hero = this.hero;
    const env = this.env;
    if (!env || !this.envView) return;
    if (hero) {
      if (this.forge) this.updateForge(dt);
      else if (this.walking) {
        const dir = Math.sign(this.walking.x - hero.x);
        hero.x += dir * WALK_SPEED * dt;
        if (Math.sign(this.walking.x - hero.x) !== dir) { hero.x = this.walking.x; this.setBehaviour(this.walking.then); }
      } else if (this.reactLeft > 0) {
        this.reactLeft -= dt;
        if (this.reactLeft <= 0) this.setBehaviour(this.behaviour, Math.max(2, this.behaviourLeft));
      } else if (this.mode.kind === 'hearth') {
        this.behaviourLeft -= dt;
        if (this.behaviourLeft <= 0) this.pickBehaviour();
      }
      hero.update(dt);
      this.lightHero();
      hero.render();
    }
    // the fire breathes embers
    if (this.ctx.quality.dynamicLayers && Math.floor(t * 6) !== Math.floor((t - dt) * 6)) {
      const f = env.spots.hearth;
      this.fx.emit({ ...EMBER_SPEC, count: 1, x: f.x, y: f.y - 10, colors: FAMILY_FX.iron });
    }
    this.fx.update(dt);
    this.fx.render(drawFloatWord);
    this.cam.update(dt);
    this.envView.update(t);
    this.placeWorld(dt);
  }

  /**
   * The hero is drawn above the room's light layers, so it takes the light of the spot it stands on by tint
   * (never darker than ~60% per channel, so the face reads at night) and a warm rim on the side facing the fire.
   */
  private lightHero(): void {
    const env = this.env, hero = this.hero;
    if (!env || !hero) return;
    const px = hero.x, py = hero.y - 26;
    const L = env.lightColor?.(px, py) ?? [1, 1, 1];
    const ch = (v: number): number => Math.max(0, Math.min(1, 0.6 + 0.4 * Math.min(1.1, v)));
    hero.setLightTint([ch(L[0]), ch(L[1]), ch(L[2])]);
    const fire = env.objects.fire;
    const s = env.lightAt(px, py);
    hero.rimLight = fire && s > 0.05 && Math.abs(this.fireX() - px) > 4
      ? { side: this.fireX() > px ? 1 : -1, strength: Math.min(0.75, s * 0.9), colour: '#ff9f4d' }
      : null;
  }

  private updateForge(dt: number): void {
    const f = this.forge!;
    const hero = this.hero!;
    f.t += dt;
    const beats = f.plan.beats;
    while (f.next < beats.length && beats[f.next]!.at <= f.t) this.playBeat(beats[f.next++]!);
    if (!f.swapped && f.t >= f.plan.lookSwapAt && f.plan.lookSwapAt > 0) {
      f.swapped = true;
      this.revealSanctuary(f.reward);
      hero.rig.setLook(f.reward.lookAfter);
      hero.rig.flash(120);
      this.cam.addTrauma(0.5);
      this.burst(hero.x, hero.y - 26, 40, FAMILY_FX[familyOf(f.reward.lookAfter)], 70);
    }
    if (f.t >= f.plan.total && !f.doneCalled) this.finishForge();
  }

  /** The forge plays in the old room; the new tier replaces it at the look swap (under the flash). */
  private revealSanctuary(reward: RewardEvent): void {
    const after = reward.after.sanctuaryTier;
    if (after === reward.before.sanctuaryTier || !this.env || this.env.tier === after) return;
    lastTier = after;
    this.ensureEnv(Math.max(0, Math.min(3, after)) as SanctuaryTier, this.hooks.timeOfDay(), familyOf(reward.lookAfter), []);
    if (this.hero) this.hero.y = this.env.floorY;
  }

  private playBeat(b: ForgeBeat): void {
    const hero = this.hero!;
    const fam = this.forge ? familyOf(this.forge.reward.lookAfter) : 'hybrid';
    const cols = FAMILY_FX[fam];
    if (this.mode.kind === 'forge' && (b.kind === 'item' || b.kind === 'level')) this.mode.onMilestone?.(b);
    switch (b.kind) {
      case 'gather': {
        sfx.play('forge_ember');
        for (let i = 0; i < 3; i++) this.fx.emit({ count: 10, x: hero.x + (i - 1) * 30, y: hero.y - 4, speed: [10, 30], angle: [-Math.PI * 0.8, -Math.PI * 0.2], life: [0.6, 1.1], size: [1, 2], gravity: -20, drag: 0.5, colors: cols, additive: true });
        break;
      }
      case 'xp': sfx.play('forge_gain'); this.burst(hero.x, hero.y - 20, 14, ['#fff1c9', '#e8b75a'], 40); break;
      case 'attribute': this.burst(hero.x, hero.y - 30, 8, cols, 30); break;
      case 'level':
        sfx.play('level_up'); hero.rig.play('cheer'); hero.rig.setExpression('happy');
        this.burst(hero.x, hero.y - 24, 30, ['#fff1c9', '#e8b75a', '#e2703a'], 60); this.cam.kick(0, -4);
        break;
      case 'evolve': sfx.play('stage_evolve'); hero.rig.play('transform'); hero.rig.setExpression('strain'); break;
      case 'item': sfx.play('item_unlock'); this.burst(hero.x + 8, hero.y - 22, 12, ['#ffffff', '#e8b75a'], 30); break;
      case 'settle': hero.rig.play('cheer'); hero.rig.setExpression('happy'); break;
      case 'note': break;
    }
  }

  private finishForge(): void {
    const f = this.forge;
    if (!f) return;
    this.forge = null;
    if (!f.doneCalled) {
      f.doneCalled = true;
      this.revealSanctuary(f.reward);
      this.hero?.rig.setLook(f.reward.lookAfter);
      this.hero?.rig.setExpression('happy');
      this.hero?.rig.play('idle', { loop: true });
      f.onDone();
    }
  }

  private burst(x: number, y: number, count: number, colors: readonly string[], speed: number): void {
    this.fx.emit({ count, x, y, speed: [speed * 0.3, speed], angle: [-Math.PI, Math.PI], life: [0.4, 0.9], size: [1, 2], gravity: 10, drag: 0.4, colors, additive: true });
  }

  /** Jump the forge to its end. */
  skip(): void { this.finishForge(); }

  tap(x: number, y: number): void {
    const env = this.env;
    const hero = this.hero;
    if (!env || !hero || this.forge) return;
    const z = this.world.scale.x || 1;
    x = (x - this.world.x) / z;
    const wy = (y - this.world.y) / z;
    const hit = pickHearthTarget({
      objects: env.objects, hero: hero.opaque(), floorY: env.floorY,
      hasTrophies: this.mode.kind === 'hearth' && this.mode.trophies.length > 0,
    }, x, wy);
    if (hit === 'hero') {
      sfx.play('ui_tap');
      hero.rig.play('cheer');
      hero.rig.setExpression('happy');
      this.walking = null;
      this.reactLeft = 1.2;
      this.hooks.heroTap();
      return;
    }
    if (this.mode.kind !== 'hearth') return;
    if (hit === 'fire') {
      const f = env.objects.fire!;
      sfx.play('forge_ember');
      this.fx.emit({ ...EMBER_SPEC, count: 18, x: f.x + f.w / 2, y: f.y + f.h * 0.6, speed: [20, 50], colors: FAMILY_FX.iron });
      this.queueAndGo('fire');
    } else if (hit === 'dummy') this.queueAndGo('dummy');
    else if (hit === 'rack') this.queueAndGo('rack');
    else if (hit === 'trophy') this.queueAndGo('trophy');
    else if (hit === 'floor') {
      // walk over and look around
      const b: Behaviour = { ...B.idle!, spot: 'centre' };
      this.walking = { x: Math.max(14, Math.min(env.w - 14, x)), then: b };
      hero.facing = x > hero.x ? 1 : -1;
      hero.rig.play('walk', { loop: true });
    }
  }

  private queueAndGo(k: keyof typeof B): void {
    this.queued = k;
    this.reactLeft = 0;
    this.pickBehaviour();
  }

  setQuality(q: QualityLevel): void { this.envView?.setQuality(q); this.fx.setQuality(q); }
  setReducedMotion(on: boolean): void { this.cam.reduced = on; if (this.hero) this.hero.rig.reducedMotion = on; }

  resize(): void {
    // Rebuild the environment for the new size; keep the hero and its behaviour.
    this.envKey = '';
    const m = this.mode;
    const look = m.kind === 'forge' ? m.reward.lookAfter : m.kind === 'title' ? null : m.look;
    const tier = (m.kind === 'hearth' ? m.tier : lastTier) as SanctuaryTier;
    this.ensureEnv(tier, m.kind === 'title' ? 'night' : this.hooks.timeOfDay(), look ? familyOf(look) : 'ember', m.kind === 'hearth' ? m.trophies.map(trophyId) : []);
    if (this.hero && this.env) { this.hero.y = this.env.floorY; this.hero.x = Math.min(this.hero.x, this.env.w - 14); }
    this.fx.destroy();
    this.fx = new FxLayer(this.ctx, 11);
    this.world.addChild(this.fx.sprite);
    this.layout();
  }

  destroy(): void {
    delete (window as unknown as Record<string, unknown>).__REPBOUND_RENDER__;
    if (this.forge && !this.forge.doneCalled) this.finishForge();
  }
}

/** Boss record keys ('anvilheart:1') → trophy art ids. */
function trophyId(key: string): string {
  if (key.startsWith('anvilheart:3')) return 'keepbanner';
  if (key.startsWith('anvilheart:2')) return 'anvilbreaker';
  if (key.startsWith('anvilheart')) return 'anvilheart-core';
  return key;
}

/** The title screen hero before any save exists: set by the director from a default look. */
export let TITLE_LOOK_FALLBACK: HeroLook | null = null;
export function setTitleLook(look: HeroLook): void { TITLE_LOOK_FALLBACK = look; }
