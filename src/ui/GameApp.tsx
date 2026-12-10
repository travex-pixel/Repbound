'use client';
// Root of the game UI. Mounts the canvas director once, then lays the HUD, tabs, sheets and overlays over it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../styles/tokens.css';
import '../styles/app.css';
import { GameProvider, useDirector, useGame } from '../state/react';
import { GameStore } from '../state/store';
import { createClock } from '../state/clock';
import { createStubDirector, type Director } from '../render/director';
import { sfx } from '../audio/sfx';
import { isDebug } from './env';
import { BottomNav, DemoBanner, TopHud, type TabId } from './hud';
import { UiCtx, type UiApi } from './kit';
import { installTapSounds, useReducedMotion, useSettings } from './hooks';
import { HearthScreen } from './hearth/Hearth';
import { CharacterSheet } from './hearth/CharacterSheet';
import { TrainScreen } from './train/Train';
import { ArenaScreen } from './arena/Arena';
import { FriendsScreen } from './friends/Friends';
import type { FriendsProps } from './friends/types';
import { useLocalFriends } from './friends/local';
import { SettingsSheet } from './settings/Settings';
import { ForgeOverlay } from './forge/ForgeOverlay';
import { Onboarding } from './onboarding/Onboarding';
import { useAppUpdate } from './useAppUpdate';

export interface GameAppProps {
  store?: GameStore;
  director?: Director;
  /** Social module hook-up (rivals and the challenge callback). Empty until the orchestrator connects it. */
  friends?: FriendsProps;
}


export function GameApp(props: GameAppProps) {
  const [store] = useState(() => props.store ?? new GameStore(window.localStorage, createClock()));
  const [director] = useState(() => props.director ?? createStubDirector());
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Touch browsers can defer :active until release while deciding whether a gesture scrolls.
    let held: HTMLButtonElement | null = null;
    const clear = () => {
      held?.removeAttribute('data-touch-held');
      held = null;
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      clear();
      held = event.target instanceof Element ? event.target.closest('.app button:enabled') : null;
      held?.setAttribute('data-touch-held', '');
    };
    const end = (event: PointerEvent) => {
      if (event.pointerType === 'touch' && event.isPrimary) clear();
    };
    const controller = new AbortController();
    const options = { capture: true, passive: true, signal: controller.signal };
    window.addEventListener('pointerdown', down, options);
    window.addEventListener('pointerup', end, options);
    window.addEventListener('pointercancel', end, options);
    window.addEventListener('blur', clear, options);
    return () => { controller.abort(); clear(); };
  }, []);

  useEffect(() => {
    if (!host.current) return;
    director.mount(host.current);
    return () => director.destroy();
  }, [director]);

  useEffect(() => {
    if (store.getState().phase === 'boot') store.boot();
    if (isDebug()) {
      const w = window as unknown as Record<string, unknown>;
      w.__REPBOUND_TEST__ = { ...(w.__REPBOUND_TEST__ as object | undefined), store, director, clock: store.clock };
    }
    return installTapSounds();
  }, [store, director]);

  return (
    <GameProvider store={store} director={director}>
      <Shell host={host} friends={props.friends} />
    </GameProvider>
  );
}

function Shell({ host, friends: friendsProp }: { host: React.RefObject<HTMLDivElement | null>; friends?: FriendsProps }) {
  const local = useLocalFriends();
  const friends = friendsProp ?? local;
  const g = useGame();
  const reduced = useReducedMotion();
  const settings = useSettings();
  const [tab, setTab] = useState<TabId>('hearth');
  const [character, setCharacter] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');
  const update = useAppUpdate();
  const [updateLater, setUpdateLater] = useState(false);

  useEffect(() => {
    sfx.setEnabled(settings.sound);
    sfx.setMasterVolume(settings.soundVolume);
    sfx.setReduced(reduced);
  }, [settings.sound, settings.soundVolume, reduced]);
  const director = useDirector();
  useEffect(() => { director.setReducedMotion?.(reduced); }, [director, reduced]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const api: UiApi = useMemo(() => ({
    reduced, toast: setToast, openSettings: () => setSettingsOpen(true), openCharacter: () => setCharacter(true),
  }), [reduced]);
  const closeChar = useCallback(() => setCharacter(false), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const onboarding = g.phase === 'new' || (g.phase === 'ready' && !!g.save && !g.save.onboarded && !g.isDemo);
  const ready = g.phase === 'ready' && !!g.save && !!g.derived;

  return (
    <UiCtx.Provider value={api}>
      <div className={`app ${reduced ? 'rm' : ''} ${onboarding ? 'no-nav' : ''} ${g.rewards.length > 0 ? 'forging' : ''}`} data-testid="app" data-phase={g.phase}>
        <div className="canvas-host" ref={host} data-testid="canvas-host" />
        <div className="canvas-shade" />
        {g.phase === 'boot' && <div className="splash"><span className="logo">Repbound</span></div>}
        {onboarding && g.phase !== 'boot' && <Onboarding />}
        {!onboarding && ready && (
          <>
            <TopHud />
            <DemoBanner />
            {tab === 'hearth' && <HearthScreen />}
            {tab === 'train' && <TrainScreen />}
            {tab === 'arena' && <ArenaScreen />}
            {tab === 'friends' && <FriendsScreen {...friends} />}
            <BottomNav tab={tab} onTab={setTab} />
          </>
        )}
        {ready && <ForgeOverlay />}
        {ready && !onboarding && <CharacterSheet open={character} onClose={closeChar} />}
        {ready && <SettingsSheet open={settingsOpen} onClose={closeSettings} />}
        {g.readOnly && <div className="toast" role="status">This save is from a newer version, so it is read-only.</div>}
        {update && !updateLater && ready && !onboarding && tab !== 'arena' && g.rewards.length === 0 && (
          <div className="toast update-toast" role="status" data-testid="update-toast">
            <span>A new version of REPBOUND is ready.</span>
            <span className="row">
              <button className="btn ghost" data-testid="update-later" onClick={() => setUpdateLater(true)}>Later</button>
              <button className="btn primary" data-testid="update-apply" onClick={() => update()}>Update</button>
            </span>
          </div>
        )}
        {(toast || g.storageError) && <div className="toast" role="status" data-testid="toast">{toast || `Could not save: ${g.storageError}`}</div>}
      </div>
    </UiCtx.Provider>
  );
}
