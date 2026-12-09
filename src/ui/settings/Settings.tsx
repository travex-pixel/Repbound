'use client';
import { useEffect, useRef, useState } from 'react';
import { useDirector, useGame, useStore } from '../../state/react';
import { readQualityPreset, writeQualityPreset } from '../quality';
import type { QualityPreset } from '../../render/pixi/quality';
import { Sheet } from '../kit';
import { PortraitFields } from './PortraitFields';
import type { HeroAppearance, HeroLook } from '../../core/types';
import { HeroRig } from '../../render/rig/HeroRig';
import { useSettings } from '../hooks';
import { DEMO_PROFILE_IDS, demoInfo } from './demo';
import { AccountSection } from './Account';

function Toggle({ on, id, label, set }: { on: boolean; id: string; label: string; set(v: boolean): void }) {
  return (
    <div className="settings-row">
      <span>{label}</span>
      <button className={`chip ${on ? 'on' : ''}`} role="switch" aria-checked={on} data-testid={id} onClick={() => set(!on)} style={{ minWidth: 72, justifyContent: 'center' }}>{on ? 'On' : 'Off'}</button>
    </div>
  );
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const store = useStore();
  const g = useGame();
  const s = useSettings();
  const [msg, setMsg] = useState('');
  const [reset, setReset] = useState(false);
  const [typed, setTyped] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const director = useDirector();
  const [quality, setQuality] = useState<QualityPreset>(() => readQualityPreset());
  if (!g.save) return null;
  const pickQuality = (q: QualityPreset) => { setQuality(q); writeQualityPreset(q); director.setQuality?.(q); };
  const up = store.updateSettings.bind(store);

  const doExport = () => {
    const json = store.exportSave();
    if (!json) { setMsg('Nothing to export yet.'); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = `repbound-${g.slot.replace(':', '-')}-${store.clock().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg('Save exported.');
  };
  const doImport = async (f: File | undefined) => {
    if (!f) return;
    const out = store.importSave(await f.text());
    setMsg(out.ok ? 'Save imported. Welcome back.' : `Import failed: ${out.error}`);
    if (out.ok) onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Settings" initial="full" testid="settings-sheet">
      <div className="stack">
        <Toggle on={s.sound} id="set-sound" label="Sound" set={(v) => up({ sound: v })} />
        <label className="stack tight"><span className="fine muted">Volume {Math.round(s.soundVolume * 100)}%</span>
          <input type="range" min={0} max={100} value={Math.round(s.soundVolume * 100)} data-testid="set-volume" aria-label="Volume" onChange={(e) => up({ soundVolume: Number(e.target.value) / 100 })} /></label>
        <div className="stack tight"><span>Reduced motion</span>
          <div className="seg">{(['system', 'on', 'off'] as const).map((m) => (
            <button key={m} className={`chip ${s.reducedMotion === m ? 'on' : ''}`} data-testid={`set-rm-${m}`} aria-pressed={s.reducedMotion === m} onClick={() => up({ reducedMotion: m })}>{m === 'system' ? 'System' : m === 'on' ? 'On' : 'Off'}</button>
          ))}</div></div>
        <Toggle on={s.skipLongRewards} id="set-skip" label="Skip long rewards" set={(v) => up({ skipLongRewards: v })} />
        <div className="stack tight"><span>Default battle speed</span>
          <div className="seg">{([1, 2, 4] as const).map((v) => (
            <button key={v} className={`chip ${s.battleSpeed === v ? 'on' : ''}`} data-testid={`set-speed-${v}`} aria-pressed={s.battleSpeed === v} onClick={() => up({ battleSpeed: v })}>{v}×</button>
          ))}</div></div>
        <div className="stack tight"><span>Graphics</span>
          <div className="seg">{(['auto', 'high', 'balanced', 'performance'] as const).map((q) => (
            <button key={q} className={`chip ${quality === q ? 'on' : ''}`} data-testid={`set-quality-${q}`} aria-pressed={quality === q} onClick={() => pickQuality(q)}>{q === 'auto' ? 'Auto' : q === 'high' ? 'High' : q === 'balanced' ? 'Balanced' : 'Saver'}</button>
          ))}</div>
          <span className="fine muted">Auto lowers effects and caps at 30 fps only if this device is struggling. Saver keeps the battery cool.</span></div>
        <p className="fine muted">Units: metric (km, kg).</p>

        <div className="divider" />
        {open && g.derived && <PortraitSetting key={g.slot} look={g.derived.look} appearance={g.save.hero.appearance} readOnly={g.readOnly}
          save={appearance => store.updateAppearance(appearance)} />}
        <AccountSection />

        <div className="divider" />
        <span className="label">Demo heroes</span>
        <p className="fine muted">Look around a developed hero. Your own hero is safe.</p>
        <div className="list" data-testid="demo-list">
          {DEMO_PROFILE_IDS.map((id) => {
            const info = demoInfo(id, store.clock());
            return (
              <button key={id} className="li" data-testid={`demo-${id}`} onClick={() => { store.enterDemo(id); onClose(); }}>
                <span className="main"><b>{info.label}</b><small>{info.blurb}</small></span><span className="chip">Enter</span>
              </button>
            );
          })}
        </div>
        {g.isDemo && <button className="btn" data-testid="btn-exit-demo-settings" onClick={() => { store.exitDemo(); onClose(); }}>Exit demo hero</button>}

        <div className="divider" />
        <span className="label">Save</span>
        <div className="row wrap">
          <button className="btn grow" data-testid="btn-export" onClick={doExport}>Export save</button>
          <button className="btn grow" data-testid="btn-import" onClick={() => file.current?.click()}>Import save</button>
          <input ref={file} type="file" accept="application/json,.json" hidden data-testid="input-import" onChange={(e) => { void doImport(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
        {msg && <p className="fine gold" role="status" data-testid="settings-msg">{msg}</p>}
        {!g.isDemo && (reset ? (
          <div className="stack tight card">
            <p>This erases your hero and every session. Type <b>RESET</b> to confirm.</p>
            <input className="field" aria-label="Type RESET" data-testid="input-reset" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" />
            <div className="row">
              <button className="btn grow" onClick={() => { setReset(false); setTyped(''); }}>Cancel</button>
              <button className="btn danger grow" disabled={typed.trim().toUpperCase() !== 'RESET'} data-testid="btn-reset-confirm"
                onClick={() => { store.resetPlayer(); setReset(false); setTyped(''); onClose(); }}>Erase hero</button>
            </div>
          </div>
        ) : <button className="btn danger" data-testid="btn-reset" onClick={() => setReset(true)}>Reset hero</button>)}

        <div className="divider" />
        <p className="fine muted" data-testid="credits">Fonts: Cinzel, Alegreya Sans and Pixelify Sans, SIL Open Font Licence 1.1. Sound effects are synthesised in the app. All art is original to REPBOUND. Thanks to the ASCEND project, whose early ideas about levels and rewards shaped how your hero grows.</p>
      </div>
    </Sheet>
  );
}


function PortraitSetting({ look, appearance, readOnly, save }: {
  look: HeroLook; appearance: HeroAppearance; readOnly: boolean; save(a: HeroAppearance): void;
}) {
  const [draft, setDraft] = useState<HeroAppearance | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !draft) return;
    const hero = new HeroRig({ ...look, appearance: draft, dress: 'minimal', layers: [], aura: 0 });
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    hero.draw(ctx, 40, 75);
  }, [look, draft]);
  if (!draft) return <button className="btn" disabled={readOnly} onClick={() => setDraft(appearance)}>Edit hero appearance</button>;
  return <div className="stack">
    <h3 className="screen-title">Hero appearance</h3>
    <canvas ref={canvas} width={80} height={80} role="img" aria-label="Your edited hero"
      style={{ width: 160, height: 160, alignSelf: 'center', imageRendering: 'pixelated' }} />
    <PortraitFields draft={draft} change={setDraft} />
    <div className="row">
      <button className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
      <button className="btn primary grow" disabled={readOnly} onClick={() => { save(draft); setDraft(null); }}>Save appearance</button>
    </div>
  </div>;
}
