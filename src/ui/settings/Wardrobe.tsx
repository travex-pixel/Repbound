import { useState } from 'react';
import { appearanceOf, TRAINING_BOTTOMS, TRAINING_TOPS } from '../../core/character/appearance';
import type { HeroAppearance, Settings, TrainingWear } from '../../core/types';
import { useGame, useStore } from '../../state/react';

type Clothes = Pick<HeroAppearance, 'build'> & { wear: TrainingWear };
const DYES = ['Slate', 'Ember', 'Moss', 'Heather', 'Ochre', 'Linen'];

export function WardrobeFields({ value, change }: { value: Clothes; change(next: Clothes): void }) {
  return <div className="stack">
    <label className="stack tight"><span className="label">Training top</span>
      <select className="field" value={value.wear.top} onChange={e => change({ ...value, wear: { ...value.wear, top: TRAINING_TOPS[e.target.selectedIndex] } })}>
        {TRAINING_TOPS.map(top => <option key={top} value={top}>{{ singlet: 'Singlet', tee: 'Tee', 'sports-top': 'Sports top', none: 'None' }[top]}</option>)}
      </select>
    </label>
    <label className="stack tight"><span className="label">Training bottoms</span>
      <select className="field" value={value.wear.bottom} onChange={e => change({ ...value, wear: { ...value.wear, bottom: TRAINING_BOTTOMS[e.target.selectedIndex] } })}>
        {TRAINING_BOTTOMS.map(bottom => <option key={bottom} value={bottom}>{{ shorts: 'Shorts', leggings: 'Leggings', trousers: 'Trousers' }[bottom]}</option>)}
      </select>
    </label>
    <label className="stack tight"><span className="label">Cloth dye</span>
      <select className="field" value={value.wear.color % DYES.length} onChange={e => change({ ...value, wear: { ...value.wear, color: Number(e.target.value) } })}>
        {DYES.map((dye, i) => <option key={dye} value={i}>{dye}</option>)}
      </select>
    </label>
    <label className="stack tight"><span className="label">Build</span>
      <input aria-label="Build" style={{ minHeight: 44 }} type="range" min={0} max={100} value={Math.round(value.build * 100)}
        onChange={e => change({ ...value, build: Number(e.target.value) / 100 })} />
      <span className="fine muted">Adjusts your starting proportions. Training shapes each muscle over time.</span>
    </label>
  </div>;
}

export function Wardrobe() {
  const store = useStore();
  const g = useGame();
  const [draft, setDraft] = useState<Clothes | null>(null);
  const [outfit, setOutfit] = useState<NonNullable<Settings['sanctuaryOutfit']>>('training');
  if (!g.save) return null;
  if (!draft) return <button className="btn" disabled={g.readOnly} onClick={() => {
    const a = appearanceOf(g.save!.hero.appearance);
    setOutfit(g.save!.settings.sanctuaryOutfit ?? 'training');
    setDraft({ wear: a.wear, build: a.build });
  }}>Training wardrobe</button>;
  return <div className="stack">
    <h3 className="screen-title">Training wardrobe</h3>
    <WardrobeFields value={draft} change={setDraft} />
    <div className="stack tight"><span className="label">Sanctuary outfit</span>
      <div className="seg" role="group" aria-label="Sanctuary outfit">
        {(['training','gear'] as const).map(v => <button key={v} className={`chip ${outfit === v ? 'on' : ''}`}
          aria-pressed={outfit === v} onClick={() => setOutfit(v)}>{v === 'training' ? 'Training clothes' : 'Equipped gear'}</button>)}
      </div>
    </div>
    <div className="row">
      <button className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
      <button className="btn primary grow" disabled={g.readOnly} onClick={() => { store.updateWardrobe(draft, outfit); setDraft(null); }}>Save wardrobe</button>
    </div>
  </div>;
}
