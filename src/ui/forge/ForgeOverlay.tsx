'use client';
// The Forge sequence: the canvas plays the scene; this overlay lists what the workout earned.
// Rewards queue in the store; each is consumed here. Order: the scene plays (a slim strip only, the hero stays
// in view), then a stage-up moment, then the gains card, then the sanctuary reveal, then the equip prompt.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ForgeMilestone } from '../../render/director';
import { useGame, useDirector, useStore } from '../../state/react';
import type { RewardEvent } from '../../state/store';
import type { AttributeId, FamilyId } from '../../core/types';
import { ATTRIBUTES } from '../../core/types';
import { getAbility, getItem } from '../../core/items/inventory';
import { Item } from '../kit';
import { useReducedMotion, useSettings, play } from '../hooks';
import { ATTRIBUTE_INFO, FAMILY_LABEL, MUSCLE_LABEL, SANCTUARY_NAMES, formatDelta, formatXp, physiqueGains, rewardLineWords } from '../format';

export const ATTR_FAMILY: Record<AttributeId, FamilyId> = {
  power: 'iron', fortitude: 'iron', agility: 'gale', endurance: 'gale', dexterity: 'flow', mastery: 'flow',
};
const FAM_COLOR: Record<FamilyId, string> = { iron: 'var(--iron)', gale: 'var(--gale)', flow: 'var(--flow)' };

export function ForgeOverlay() {
  const g = useGame();
  const reward = g.rewards[0];
  if (!reward) return null;
  return <ForgeCard key={reward.id} reward={reward} />;
}

/** Count a number up over `ms`; jumps straight to the end for reduced motion or when `on` is false. */
function useCountUp(target: number, ms: number, on: boolean): number {
  const [v, setV] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    if (!on) return;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - (1 - k) * (1 - k))));
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, ms, on]);
  return on ? v : target;
}

/** How long the stage moment waits before moving on by itself. A tap on Continue moves on sooner. */
const STAGE_MOMENT_MS = 3200;

type Phase = 'scene' | 'stage' | 'gains' | 'sanctuary' | 'equip';

function ForgeCard({ reward }: { reward: RewardEvent }) {
  const store = useStore();
  const director = useDirector();
  const reduced = useReducedMotion();
  const { skipLongRewards } = useSettings();
  const g = useGame();
  const [phase, setPhase] = useState<Phase>('scene');
  const [milestone, setMilestone] = useState<ForgeMilestone | null>(null);
  const heardLevel = useRef(false);
  const heardItems = useRef(new Set<string>());
  const d = reward.diff;
  const logged = reward.kind === 'logged';
  const stageUp = reward.kind !== 'deleted' && d.stageChanged;
  const sanctuary = reward.kind !== 'deleted' && d.newUnlocks.some((u) => u.kind === 'sanctuary');
  const newTier = reward.after.sanctuaryTier;
  const onMilestone = (beat: ForgeMilestone) => {
    if (beat.kind === 'level') heardLevel.current = true;
    else heardItems.current.add(beat.itemId);
    setMilestone(beat);
  };
  const afterScene = () => {
    if (d.levelsGained > 0 && !heardLevel.current) {
      heardLevel.current = true;
      play('level_up');
    }
    setPhase((p) => (p === 'scene' ? (stageUp ? 'stage' : 'gains') : p));
  };

  useEffect(() => {
    director.show({ kind: 'forge', reward, reducedMotion: reduced, onMilestone, onDone: afterScene });
    play(reward.kind === 'deleted' ? 'ui_back' : 'log_stamp');
    if (skipLongRewards) director.skip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reward.id]);

  const stripXp = useCountUp(Math.abs(d.xpGained), 1400, phase === 'scene' && !reduced);
  useEffect(() => {
    if (phase !== 'stage') return;
    const t = setTimeout(() => setPhase('gains'), reduced ? 1200 : STAGE_MOMENT_MS);
    return () => clearTimeout(t);
  }, [phase, reduced]);

  const attrRows = useMemo(
    () => ATTRIBUTES.filter((a) => Math.abs(d.ratingDeltas[a]) >= 0.05).map((a) => ({ a, v: d.ratingDeltas[a] })),
    [d],
  );
  const built = useMemo(() => physiqueGains(d.muscleDelta), [d]);
  const notes = (d.reward?.lines ?? []).map(rewardLineWords).filter((s): s is string => !!s);
  const abilities = d.newUnlocks.filter((u) => u.kind === 'ability').map((u) => getAbility(u.id)?.name ?? u.id);
  const newItems = reward.newItemIds.map((id) => getItem(id)).filter((x) => !!x);

  const toEquip = () => {
    const look = store.getState().derived!.look;
    // The close-up preview draws the sanctuary tier last shown (the forge room, or the room just revealed).
    director.show({ kind: 'preview', look, clip: 'cheer' });
    if (newItems.some((item) => !heardItems.current.has(item.id))) play('item_unlock');
    setPhase('equip');
  };
  const finishOrEquip = () => (newItems.length > 0 && reward.kind !== 'deleted' ? toEquip() : store.consumeReward(reward.id));
  const next = () => {
    if (phase === 'gains' && sanctuary) {
      director.show({
        kind: 'hearth', look: store.getState().derived!.look, tier: newTier, trophies: Object.keys(g.save?.bossesDefeated ?? {}),
        vitality: g.derived?.vitality.state ?? 'rested', mood: 'cheer',
      });
      setPhase('sanctuary');
    } else finishOrEquip();
  };
  const skip = () => director.skip();

  const title = reward.kind === 'deleted' ? 'Rewards recalculated' : reward.kind === 'edited' ? 'Session updated' : 'Forged';

  if (phase === 'scene') {
    let beatTitle = reward.kind === 'deleted' ? 'Recalculating' : 'Forging';
    if (milestone?.kind === 'level') beatTitle = `Level ${milestone.level}`;
    if (milestone?.kind === 'item') beatTitle = getItem(milestone.itemId)?.name ?? 'New gear';
    return (
      <div className="overlay pass" data-testid="forge-overlay">
        <div style={{ flex: 1 }} onClick={skip} data-testid="btn-skip-forge" aria-label="Skip animation" role="button" />
        <div className="forge-strip" data-testid="forge-strip">
          <span className="forge-title" aria-live="polite" data-testid="forge-beat-title">{beatTitle}</span>
          <span className="grow" />
          <span className={`big-xp ${d.xpGained < 0 ? 'crimson' : ''}`} data-testid="strip-xp">{d.xpGained >= 0 ? '+' : '−'}{formatXp(stripXp)}</span>
          <button className="btn small" data-testid="btn-forge-skip" onClick={skip}>Skip</button>
        </div>
      </div>
    );
  }

  if (phase === 'stage') {
    return (
      <div className="overlay pass" data-testid="forge-overlay">
        <div className="moment" style={{ top: '41dvh' }} data-testid="stage-moment" role="status">
          <span className="kicker">A new stage</span>
          <span className="headline" data-testid="stage-title">{reward.after.archetype.stageTitle}</span>
        </div>
        <div style={{ flex: 1 }} />
        <div className="moment-foot">
          <button className="btn primary block" data-testid="btn-stage-continue" onClick={() => setPhase('gains')}>Continue</button>
        </div>
      </div>
    );
  }

  if (phase === 'sanctuary') {
    return (
      <div className="overlay pass" data-testid="forge-overlay">
        <div className="moment" style={{ top: 'calc(var(--safe-top) + 130px)' }} data-testid="sanctuary-moment" role="status">
          <span className="kicker">Your sanctuary grows</span>
          <span className="headline">{SANCTUARY_NAMES[Math.min(3, Math.max(0, newTier))]}</span>
        </div>
        <div style={{ flex: 1 }} />
        <div className="moment-foot">
          <button className="btn primary block" data-testid="btn-sanctuary-continue" onClick={finishOrEquip}>{newItems.length > 0 ? 'Continue' : 'Done'}</button>
        </div>
      </div>
    );
  }

  if (phase === 'equip') {
    const owned = g.save?.inventory ?? [];
    return (
      <div className="overlay pass" data-testid="forge-overlay">
        <div className="forge-card" data-testid="equip-prompt">
          <div className="forge-title">New gear</div>
          {newItems.map((it) => {
            const uid = owned.find((o) => o.itemId === it!.id)?.uid;
            const worn = !!uid && g.save?.equipped[it!.slot] === uid;
            return (
              <div key={it!.id} className={`item-reveal ${it!.rarity}`}>
                <div className="grow">
                  <b>{it!.name}</b> <Item rarity={it!.rarity} />
                  <div className="fine">{it!.description}</div>
                </div>
                {worn ? <span className="jade">Equipped</span> : (
                  <button className="btn primary small" data-sfx="equip" data-testid={`btn-equip-${it!.id}`} disabled={!uid} onClick={() => uid && store.equip(uid)}>Equip</button>
                )}
              </div>
            );
          })}
          <button className="btn block" data-testid="btn-equip-done" onClick={() => store.consumeReward(reward.id)}>Done</button>
        </div>
      </div>
    );
  }

  return (
    <div className="overlay pass" data-testid="forge-overlay">
      <button className="sr" aria-hidden tabIndex={-1} />
      <div style={{ flex: 1 }} />
      <div className="forge-card after-scene" data-testid="forge-gains">        <div className="forge-title">{title}</div>
        {reward.kind !== 'deleted' && (
          <div className="gain-row">
            <span className="muted">Forge XP</span>
            <span className="big-xp" data-testid="gain-xp">{d.xpGained >= 0 ? '+' : '−'}{formatXp(Math.abs(d.xpGained))}</span>
          </div>
        )}
        {reward.kind === 'deleted' && (
          <div className="gain-row">
            <span className="muted">Forge XP</span>
            <span className="num" style={{ fontSize: 24 }} data-testid="gain-xp">{d.xpGained >= 0 ? '+' : '−'}{formatXp(Math.abs(d.xpGained))}</span>
          </div>
        )}
        {d.levelsGained !== 0 && (
          <div className="gain-row gold" data-testid="gain-level">
            <span>Level</span><span className="num">{reward.before.level} → {d.newLevel}</span>
          </div>
        )}
        {d.stageChanged && (
          <div className="gain-row gold"><span>New stage</span><span className="title" style={{ fontSize: 13 }}>{reward.after.archetype.stageTitle}</span></div>
        )}
        {attrRows.map(({ a, v }) => (
          <div className="gain-row" key={a} data-testid={`gain-${a}`}>
            <span><i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: FAM_COLOR[ATTR_FAMILY[a]], marginRight: 8 }} />
              {ATTRIBUTE_INFO[a].label} <span className="muted fine">{FAMILY_LABEL[ATTR_FAMILY[a]]}</span></span>
            <span className={`num ${v > 0 ? 'jade' : 'crimson'}`}>{formatDelta(v)}</span>
          </div>
        ))}
        {built.length > 0 && (
          <div className="gain-row" data-testid="gain-body"><span>Your body</span><b>{built.map((g) => MUSCLE_LABEL[g]).join(' · ')}</b></div>
        )}
        {abilities.map((n) => <div className="gain-row gold" key={n}><span>New ability</span><b>{n}</b></div>)}
        {sanctuary && <div className="gain-row gold"><span>Your sanctuary grows</span><b>{SANCTUARY_NAMES[Math.min(3, Math.max(0, newTier))]}</b></div>}
        {newItems.map((it) => <div className="gain-row" key={it!.id}><span>New gear</span><b>{it!.name}</b></div>)}
        {reward.removedItemIds.map((id) => <div className="gain-row muted" key={id}><span>Gear returned to the forge</span><span>{getItem(id)?.name ?? id}</span></div>)}
        {notes.map((n) => <p className="fine gold" key={n}>{n}</p>)}
        {!logged && reward.kind === 'edited' && <p className="fine muted">Rewards were recalculated from your history.</p>}
        <div className="cta-bar"><button className="btn primary block" data-testid="btn-forge-continue" onClick={next}>Continue</button></div>
      </div>
    </div>
  );
}
