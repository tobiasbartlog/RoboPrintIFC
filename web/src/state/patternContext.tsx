import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { PatternState, PatternStore } from './patternStore';

const Ctx = createContext<PatternStore | null>(null);

export function PatternStoreProvider({ store, children }: { store: PatternStore; children: ReactNode }) {
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function usePatternStoreApi(): PatternStore {
  const store = useContext(Ctx);
  if (!store) throw new Error('PatternStoreProvider fehlt');
  return store;
}

/** Wie `usePatternStoreApi`, aber ohne Provider null (Schritte, die auch einzeln im Test laufen). */
export function usePatternStoreApiOptional(): PatternStore | null {
  return useContext(Ctx);
}

export function usePatternStore<T>(selector: (s: PatternState) => T): T {
  const store = useContext(Ctx);
  if (!store) throw new Error('PatternStoreProvider fehlt');
  return useStore(store, selector);
}

/**
 * Wie `usePatternStore`, aber ohne Provider (z. B. ein einzelner Schritt im Test) mit `fallback`. Der Selektor
 * muss einen stabilen Wert liefern (etwa den Katalog), keinen neu gebauten.
 */
export function usePatternStoreOptional<T>(selector: (s: PatternState) => T, fallback: T): T {
  const store = useContext(Ctx);
  const subscribe = useCallback((cb: () => void) => (store ? store.subscribe(cb) : () => {}), [store]);
  const get = () => (store ? selector(store.getState()) : fallback);
  return useSyncExternalStore(subscribe, get, get);
}
