import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { GameState, GameStore } from './store';
import type { Director } from '../render/director';

const StoreCtx = createContext<GameStore | null>(null);
const DirectorCtx = createContext<Director | null>(null);

export function GameProvider(props: { store: GameStore; director: Director; children: ReactNode }) {
  return createElement(StoreCtx.Provider, { value: props.store },
    createElement(DirectorCtx.Provider, { value: props.director }, props.children));
}

export function useStore(): GameStore {
  const s = useContext(StoreCtx);
  if (!s) throw new Error('GameProvider missing');
  return s;
}

/** Subscribe to the whole game state (cheap: state objects are replaced, never mutated). */
export function useGame(): GameState {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

export function useDirector(): Director {
  const d = useContext(DirectorCtx);
  if (!d) throw new Error('GameProvider missing');
  return d;
}
