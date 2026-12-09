'use client';
// First-run journey: title, name and look, premise, first logged session (Forge), Anvilheart, first fight.
import { useMemo, useState } from 'react';
import { useGame, useStore } from '../../state/react';
import type { HeroAppearance } from '../../core/types';
import { computeProgress } from '../../core/progression';
import { buildHeroLook } from '../../core/character';
import { starterItems } from '../../core/items/inventory';
import { appearanceOf } from '../../core/character/appearance';
import { WardrobeFields } from '../settings/Wardrobe';
import { defaultAppearance } from '../../core/save/schema';
import { useScene } from '../hooks';
import { TopHud } from '../hud';
import { TrainScreen } from '../train/Train';
import { ArenaScreen } from '../arena/Arena';
import { HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from '../format';

type Step = 'title' | 'look' | 'premise' | 'log' | 'stirs' | 'arena';
const INTRO: Step[] = ['look', 'premise'];

export function Onboarding() {
  const g = useGame();
  const store = useStore();
  const [step, setStep] = useState<Step>(() => (!g.save ? 'title' : g.save.workouts.length > 0 ? 'stirs' : 'log'));
  const [name, setName] = useState('');
  const [look, setLook] = useState<HeroAppearance>(defaultAppearance());

  // Once the first session's reward has been seen, move on.
  if (step === 'log' && g.save && g.save.workouts.length > 0 && g.rewards.length === 0) setStep('stirs');

  const previewLook = useMemo(
    () => buildHeroLook({ name: name || 'Hero', appearance: look, createdAt: '' }, computeProgress([]), starterItems(), { dress: look.wear ? 'training' : 'minimal' }),
    [name, look],
  );

  useScene(() => {
    if (step === 'title') return { kind: 'title' };
    if (step === 'look' || step === 'premise') return { kind: 'preview', look: previewLook };
    if (step === 'stirs' && g.derived) return { kind: 'arena', look: g.derived.look, bossTier: 1, defeated: false };
    return null;
  }, [step, previewLook, g.derived?.look]);

  const begin = () => {
    store.createHero({ name: name.trim().slice(0, 24), appearance: look });
    setStep('log');
  };

  return (
    <div data-testid={`ob-${step}`}>
      {step === 'title' && (
        <div className="ob">
          <div className="ob-top" style={{ paddingTop: 'calc(var(--safe-top) + 64px)' }}>
            <h1 className="logo" data-testid="logo">Repbound</h1>
            <p className="tagline">Every rep shapes your legend.</p>
          </div>
          <div className="ob-bottom">
            <button className="btn primary block" data-sfx="confirm" data-testid="btn-begin" onClick={() => setStep('look')}>Begin your legend</button>
            <button className="btn ghost block" data-testid="btn-demo" onClick={() => store.enterDemo('iron-week2')}>Try a demo hero</button>
          </div>
        </div>
      )}

      {step === 'look' && (
        <div className="ob">
          <div className="ob-panel" data-testid="look-panel">
            <h2 className="screen-title">Who are you?</h2>
            <input className="field" data-testid="input-name" aria-label="Hero name" placeholder="Name your hero" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} />
            <div className="stack tight"><span className="label">Skin</span>
              <div className="swatches">{SKIN_TONES.map((c, i) => (
                <button key={c} className={`swatch ${look.skinTone === i ? 'on' : ''}`} style={{ background: c }} aria-label={`Skin tone ${i + 1}`} aria-pressed={look.skinTone === i} data-testid={`skin-${i}`} onClick={() => setLook({ ...look, skinTone: i })} />
              ))}</div></div>
            <div className="stack tight"><span className="label">Hair colour</span>
              <div className="swatches">{HAIR_COLORS.map((c, i) => (
                <button key={c} className={`swatch ${look.hairColor === i ? 'on' : ''}`} style={{ background: c }} aria-label={`Hair colour ${i + 1}`} aria-pressed={look.hairColor === i} data-testid={`hair-${i}`} onClick={() => setLook({ ...look, hairColor: i })} />
              ))}</div></div>
            <div className="stack tight"><span className="label">Hair style</span>
              <div className="seg">{HAIR_STYLES.map((s, i) => (
                <button key={s} className={`chip ${look.hairStyle === i ? 'on' : ''}`} aria-pressed={look.hairStyle === i} data-testid={`style-${i}`} onClick={() => setLook({ ...look, hairStyle: i })}>{s}</button>
              ))}</div></div>
            <button className="btn primary block" data-sfx="confirm" data-testid="btn-look-next" disabled={name.trim() === ''} onClick={() => setStep('premise')}>Continue</button>
            <details>
              <summary className="btn ghost">Training wardrobe</summary>
              <WardrobeFields value={appearanceOf(look)} change={clothes => setLook({ ...look, ...clothes })} />
            </details>
          </div>
        </div>
      )}

      {step === 'premise' && (
        <div className="ob">
          <div className="ob-bottom">
            <div className="premise" data-testid="premise">
              <p>Train in the real world. Log it here.</p>
              <p>Your effort forges your hero: body, gear and skill.</p>
            </div>
            <button className="btn primary block" data-sfx="confirm" data-testid="btn-premise-next" onClick={begin}>Forge my first session</button>
          </div>
        </div>
      )}

      {step === 'log' && g.save && (<><TopHud /><TrainScreen onboarding /></>)}

      {step === 'stirs' && g.save && (
        <>
          <TopHud />
          <div className="ob">
            <div className="ob-bottom">
              <h2 className="title" style={{ fontSize: 20, textAlign: 'center' }} data-testid="stirs-line">Anvilheart stirs in the Emberwilds</h2>
              <button className="btn primary block" data-sfx="confirm" data-testid="btn-enter-arena" onClick={() => setStep('arena')}>Enter the Arena</button>
            </div>
          </div>
        </>
      )}

      {step === 'arena' && g.save && (<><TopHud /><ArenaScreen onboarding onFinish={() => store.completeOnboarding()} /></>)}

      {(step === 'look' || step === 'premise') && (
        <div className="dots" style={{ position: 'absolute', top: 'calc(var(--safe-top) + 16px)', left: 0, right: 0, zIndex: 9 }} aria-hidden="true">
          {INTRO.map((s) => <i key={s} className={s === step ? 'on' : ''} />)}
        </div>
      )}
    </div>
  );
}
