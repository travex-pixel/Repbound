'use client';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useDirector, useGame, useStore } from '../../state/react';
import { getLastScene } from '../hooks';
import { ATTRIBUTES, EQUIP_SLOTS, FAMILIES, type EquipSlot } from '../../core/types';
import { ARCHETYPE_TABLE } from '../../core/character/archetype';
import { RULES } from '../../core/progression';
import { allItems, getItem } from '../../core/items/inventory';
import { Bar, Item, Sheet } from '../kit';
import { ATTRIBUTE_INFO, FAMILY_BLURB, FAMILY_LABEL, FAMILY_TIER_NAMES, STAGE_LEVELS, statText, formatXp } from '../format';
import { LoadoutEditor } from './Loadout';

type Tab = 'gear' | 'attributes' | 'path' | 'abilities';
const TAB_LABEL: Record<Tab, string> = { gear: 'Gear', attributes: 'Attributes', path: 'Path', abilities: 'Abilities' };

const TABS = Object.keys(TAB_LABEL) as Tab[];

export function CharacterSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const id = useId();
  const [tab, setTab] = useState<Tab>('gear');
  const g = useGame();
  const director = useDirector();
  const look = g.derived?.look;
  // The hero is the point of this sheet: borrow the canvas for a 2x close-up above the peek, hand it back on close.
  useEffect(() => {
    if (!open) return;
    // Read at close, not at open: equipping gear meanwhile updates the scene the Hearth would ask for.
    return () => { const prev = getLastScene(); if (prev) director.show(prev); };
  }, [open, director]);
  useEffect(() => {
    if (open && look) director.show({ kind: 'preview', look });
  }, [open, look, director]);
  function moveTab(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: Tab;
    switch (e.key) {
      case 'ArrowRight': next = TABS[(index + 1) % TABS.length]; break;
      case 'ArrowLeft': next = TABS[(index + TABS.length - 1) % TABS.length]; break;
      case 'Home': next = TABS[0]; break;
      case 'End': next = TABS[TABS.length - 1]; break;
      default: return;
    }
    e.preventDefault();
    setTab(next);
    document.getElementById(`${id}-${next}`)?.focus();
  }

  if (!g.derived || !g.save) return null;
  return (
    <Sheet open={open} onClose={onClose} initial="peek" clear testid="character-sheet" title={g.save.hero.name}
      tabs={(
        <div className="tabs" role="tablist" aria-label="Hero sections">
          {TABS.map((t, index) => (
            <button key={t} id={`${id}-${t}`} role="tab" aria-selected={tab === t}
              aria-controls={`${id}-panel`} tabIndex={tab === t ? 0 : -1}
              className={`chip ${tab === t ? 'on' : ''}`} data-testid={`ctab-${t}`}
              onKeyDown={e => moveTab(e, index)} onClick={() => setTab(t)}>{TAB_LABEL[t]}</button>
          ))}
        </div>
      )}>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`} tabIndex={0}>
        {tab === 'gear' && <GearTab />}
        {tab === 'attributes' && <AttributesTab />}
        {tab === 'path' && <PathTab />}
        {tab === 'abilities' && <LoadoutEditor />}
      </div>
    </Sheet>
  );
}

const SLOT_LABEL: Record<EquipSlot, string> = { weapon: 'Weapon', head: 'Head', body: 'Body', arms: 'Arms', legs: 'Legs', feet: 'Feet', back: 'Back' };

function GearTab() {
  const g = useGame();
  const store = useStore();
  const [slot, setSlot] = useState<EquipSlot>('weapon');
  const save = g.save!;
  const owned = save.inventory.filter((o) => getItem(o.itemId)?.slot === slot);
  const wornUid = save.equipped[slot];
  return (
    <div className="stack">
      <div className="slots" data-testid="slots">
        {EQUIP_SLOTS.map((s) => {
          const uid = save.equipped[s];
          const def = uid ? getItem(save.inventory.find((o) => o.uid === uid)?.itemId ?? '') : undefined;
          return (
            <button key={s} className={`slot ${slot === s ? 'on' : ''}`} data-testid={`slot-${s}`} aria-pressed={slot === s} onClick={() => setSlot(s)}>
              <span className="s-name">{SLOT_LABEL[s]}</span>
              <span className="s-item">{def?.name ?? 'Empty'}</span>
            </button>
          );
        })}
      </div>
      <span className="label">{SLOT_LABEL[slot]}: owned</span>
      {owned.length === 0 && <p className="muted">Nothing here yet. Gear comes from levels, focus tiers and bosses.</p>}
      <div className="list">
        {owned.map((o) => {
          const it = getItem(o.itemId)!;
          const worn = wornUid === o.uid;
          return (
            <div className="li" key={o.uid} style={{ alignItems: 'flex-start' }} data-testid={`item-${it.id}`}>
              <span className="main" style={{ whiteSpace: 'normal' }}>
                <b style={{ whiteSpace: 'normal' }}>{it.name} <Item rarity={it.rarity} /></b>
                <small className="num">{Object.entries(it.stats).map(([k, v]) => statText(k, v as number)).join(' · ')}</small>
                <small style={{ fontStyle: 'italic' }}>{it.description}</small>
              </span>
              {worn ? (
                <span className="jade" style={{ minHeight: 44, display: 'grid', placeItems: 'center' }}>Equipped</span>
              ) : (
                <button className="btn primary small" data-sfx="equip" data-testid={`btn-equip-${it.id}`} onClick={() => store.equip(o.uid)}>Equip</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AttributesTab() {
  const p = useGame().derived!.progress;
  return (
    <div className="stack" data-testid="attributes">
      {ATTRIBUTES.map((a) => (
        <div className="attr" key={a} data-testid={`attr-${a}`}>
          <b>{ATTRIBUTE_INFO[a].label}</b><span className="num gold">{Math.round(p.attributes[a])}</span>
          <Bar value={p.attributes[a]} label={ATTRIBUTE_INFO[a].label} />
          <small>{ATTRIBUTE_INFO[a].label} — {ATTRIBUTE_INFO[a].meaning}</small>
        </div>
      ))}
    </div>
  );
}

function PathTab() {
  const p = useGame().derived!.progress;
  const titles = ARCHETYPE_TABLE[p.archetype.id].titles;
  const tiers = RULES.familyTiers;
  const nextStage = p.stage < 3 ? STAGE_LEVELS[p.stage + 1] : null;
  // nearest locked rewards
  const next = allItems()
    .filter((i) => (i.unlock.kind === 'level' && i.unlock.level > p.level) || (i.unlock.kind === 'familyTier' && p.familyTier[i.unlock.family] < i.unlock.tier))
    .map((i) => ({ i, rank: i.unlock.kind === 'level' ? i.unlock.level - p.level : 6 }))
    .sort((a, b) => a.rank - b.rank).slice(0, 3);
  return (
    <div className="stack" data-testid="path">
      <div className="row between"><span className="title" style={{ fontSize: 15 }}>{p.archetype.className}</span><span className="num gold">Level {p.level}</span></div>
      <Bar value={p.levelProgress * 100} label="Level progress" />
      <p className="fine muted">{formatXp(p.forgeXp)} XP forged{nextStage ? ` · next stage at level ${nextStage}` : ' · the summit'}</p>
      <div>
        {titles.map((t, i) => (
          <div className="stage-row" key={t} data-testid={`stage-${i}`}>
            <span className={`stage-dot ${i < p.stage ? 'done' : i === p.stage ? 'now' : ''}`} />
            <b className={i > p.stage ? 'muted' : ''}>{t}</b><span className="grow" /><span className="num muted">Lv {STAGE_LEVELS[i]}</span>
          </div>
        ))}
      </div>
      <span className="label">Focus</span>
      {FAMILIES.map((f) => {
        const tier = p.familyTier[f];
        const pts = p.familyPoints[f];
        const lo = tier === 0 ? 0 : tiers[tier - 1];
        const hi = tier >= 3 ? null : tiers[tier];
        return (
          <div className="attr" key={f} data-testid={`family-${f}`}>
            <b style={{ color: `var(--${f})` }}>{FAMILY_LABEL[f]} <span className="muted fine">{FAMILY_BLURB[f]}</span></b>
            <span className="num">{FAMILY_TIER_NAMES[tier]}</span>
            <Bar className={f} value={hi ? pts - lo : 1} max={hi ? hi - lo : 1} label={`${FAMILY_LABEL[f]} focus`} />
          </div>
        );
      })}
      {next.length > 0 && <span className="label">Next unlocks</span>}
      {next.map(({ i }) => (
        <div className="row between" key={i.id}><span>{i.name}</span>
          <span className="fine muted num">{i.unlock.kind === 'level' ? `Level ${i.unlock.level}` : i.unlock.kind === 'familyTier' ? `${FAMILY_LABEL[i.unlock.family]} tier ${i.unlock.tier}` : ''}</span></div>
      ))}
    </div>
  );
}
