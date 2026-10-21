import { useEffect, useMemo, type RefObject } from 'react';
import type { Trajectory } from '../contracts';
import type { AppState } from '../state/store';
import { useAppStore, useAppStoreApi } from '../state/storeContext';
import { duration } from './clock';
import { keyCommand, ownsKeys, stepTime } from './keys';

/** Trajektorie des gezeigten Moduls; null, solange sie lädt oder ein anderes Modul gewählt ist. */
export function shownTrajectory(s: Pick<AppState, 'playback' | 'partId'>): Trajectory | null {
  return s.playback && s.playback.partId === s.partId ? s.playback.trajectory : null;
}

export function useShownTrajectory(): Trajectory | null {
  return useAppStore(shownTrajectory);
}

/** Schichten des gezeigten Moduls (part.json), sonst der höchste Schichtstand der Bahn. */
export function useLayerCount(tr: Trajectory | null): number {
  const n = useAppStore((s) => (s.playback && s.playback.partId === s.partId ? (s.playback.loaded.parts[s.partId]?.part.n_layers ?? 0) : 0));
  const max = useMemo(() => (tr ? tr.layer.reduce((a, k) => Math.max(a, k), 0) : 0), [tr]);
  return n > 0 ? n : max;
}

/**
 * Tastatur der Wiedergabe, solange das Dock steht: Leertaste spielt oder pausiert, ← → je Bahnpunkt, mit
 * Umschalt je Schicht, Pos1 und Ende. Schritte pausieren. Braucht das fokussierte Element die Taste selbst
 * (Eingabefeld, Regler; ein Knopf die Leertaste), bleibt sie bei ihm.
 */
export function usePlayerKeys(enabled: boolean) {
  const store = useAppStoreApi();
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || ownsKeys(e.target, e.key)) return;
      const cmd = keyCommand(e);
      const s = store.getState();
      const tr = shownTrajectory(s);
      if (!cmd || !tr) return;
      e.preventDefault();
      if (cmd.type === 'toggle') {
        if (e.repeat) return;
        if (s.playing) s.pause();
        else s.play();
        return;
      }
      s.pause();
      if (cmd.type === 'start') s.scrub(0);
      else if (cmd.type === 'end') s.scrub(duration(tr));
      else s.scrub(stepTime(tr, s.t, cmd.dir, cmd.unit));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled, store]);
}

/**
 * Höhe des Docks als CSS-Variable `--app-dock-height` an der Wurzel: Die Meldungen unten rechts stehen damit über
 * dem Dock statt auf seinen Spuren.
 */
export function useDockHeightVar(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el) return;
    const apply = () => root.style.setProperty('--app-dock-height', `${Math.round(el.getBoundingClientRect().height)}px`);
    apply();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply);
    ro?.observe(el);
    return () => {
      ro?.disconnect();
      root.style.removeProperty('--app-dock-height');
    };
  }, [ref]);
}
