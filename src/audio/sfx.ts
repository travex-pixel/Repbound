/**
 * Browser sound player. Sounds are synthesised (synth.ts) on first use and cached as AudioBuffers.
 * Nothing here throws where AudioContext is missing (tests, old browsers): every call is a no-op.
 */
import { renderSfx, SFX_SAMPLE_RATE, type SfxName } from "./synth";
import { MIN_INTERVAL_MS, MixGate, SFX_CATEGORY } from "./mix";

export interface PlayOptions {
  /** 0..1, multiplied with the master volume. */
  volume?: number;
  /** Playback rate: 1 is the sound as rendered; 2 is an octave up. Clamped to 0.5..2. */
  pitch?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function audioContextCtor(): (new () => AudioContext) | null {
  const g = globalThis as unknown as { AudioContext?: new () => AudioContext; webkitAudioContext?: new () => AudioContext };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export class SfxPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly buffers = new Map<SfxName, AudioBuffer>();
  private readonly gate = new MixGate();
  private loopSource: AudioBufferSourceNode | null = null;
  private loopGain: GainNode | null = null;
  private enabled = true;
  private masterVolume = 0.8;

  private readonly listeners = new Set<() => void>();
  private notify = () => { for (const listener of this.listeners) listener(); };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getState = () => this.ctx?.state ?? 'unavailable';

  /** Create the AudioContext. Call from a user gesture (a tap); later calls resume a suspended context. */
  async unlock(): Promise<void> {
    if (this.ctx) {
      return this.resume();
    }
    const Ctor = audioContextCtor();
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.masterVolume;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      ctx.onstatechange = this.notify;
      this.notify();
      await this.resume();
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  /** Whether sound can play at all (an AudioContext exists and has been unlocked). */
  get available(): boolean {
    return this.ctx !== null;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.stopLoop();
  }

  setMasterVolume(v: number): void {
    this.masterVolume = clamp(v, 0, 1);
    if (this.master) this.master.gain.value = this.masterVolume;
  }

  setReduced(on: boolean): void {
    this.gate.setReduced(on);
  }

  play(name: SfxName, opts: PlayOptions = {}): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== "running") return;
    const category = SFX_CATEGORY[name];
    if (!this.gate.admit({ key: name, category, minInterval: MIN_INTERVAL_MS[category] }, nowMs())) return;
    const buffer = this.bufferFor(name);
    if (!buffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = clamp(opts.pitch ?? 1, 0.5, 2);
    const gain = ctx.createGain();
    gain.gain.value = clamp(opts.volume ?? 1, 0, 1);
    src.connect(gain).connect(this.master);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
    src.start();
  }

  /** Start a looping ambience (default: the hearth). Does nothing if one is already playing. */
  startLoop(name: SfxName = "hearth_loop", volume = 0.35): void {
    if (!this.enabled || !this.ctx || !this.master || this.loopSource) return;
    const buffer = this.bufferFor(name);
    if (!buffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = clamp(volume, 0, 1);
    src.connect(gain).connect(this.master);
    src.start();
    this.loopSource = src;
    this.loopGain = gain;
  }

  stopLoop(): void {
    if (!this.loopSource) return;
    try {
      this.loopSource.stop();
    } catch {
      // Already stopped.
    }
    this.loopSource.disconnect();
    this.loopGain?.disconnect();
    this.loopSource = null;
    this.loopGain = null;
  }

  /** Pause all output (page hidden). Pair with resume() on return. */
  suspend(): void {
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend().catch(() => undefined);
  }

  async resume(): Promise<void> {
    const ctx = this.ctx;
    if (ctx && ctx.state !== "running" && ctx.state !== "closed") {
      try { await ctx.resume(); } catch { /* Retry on the next trusted gesture. */ }
    }
  }

  private bufferFor(name: SfxName): AudioBuffer | null {
    const cached = this.buffers.get(name);
    if (cached) return cached;
    if (!this.ctx) return null;
    try {
      const data = renderSfx(name);
      const buffer = this.ctx.createBuffer(1, data.length, SFX_SAMPLE_RATE);
      buffer.copyToChannel(data, 0);
      this.buffers.set(name, buffer);
      return buffer;
    } catch {
      return null;
    }
  }
}

/** The app's shared player. */
export const sfx = new SfxPlayer();
