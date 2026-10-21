/**
 * Export-Slice: Modul der DRL-Vorschau, Haken der Liste „Vor dem ersten Druck“ und ein kleiner Zwischenspeicher
 * für Programmtexte (ein Programm ist bis etwa 1 MB groß; Vorschau, Kopieren, Herunterladen und das ZIP nutzen
 * denselben Text). Der Dialekt selbst steht in `params.dialect` (eine Quelle, siehe `exportPlan.ts`).
 */
import type { ApiPort } from './apiPort';
import { drlPath, type Dialect } from './exportPlan';

export interface ExportSlice {
  /** Modul in der DRL-Vorschau; null = Standard (`previewPart`). */
  exportPart: string | null;
  setExportPart: (partId: string) => void;
  /** Abgehakte Punkte „Vor dem ersten Druck“, für diese Sitzung (nicht gespeichert). */
  exportChecks: Record<string, boolean>;
  setExportCheck: (id: string, done: boolean) => void;
  /** Programmtext eines Moduls im Dialekt `d` aus dem aktuellen Lauf. */
  loadDrl: (partId: string, d: Dialect) => Promise<string>;
}

interface Base {
  run: { runId: string } | null;
}

type State = ExportSlice & Base;
type SetFn = (partial: Partial<ExportSlice> | ((s: State) => Partial<ExportSlice>)) => void;

/** So viele Programme bleiben im Speicher (je bis etwa 1 MB). */
export const DRL_CACHE_SIZE = 8;

export function createExportSlice(set: SetFn, get: () => State, api: ApiPort): ExportSlice {
  // Zuletzt benutzte zuletzt (Map hält die Einfügereihenfolge). Fehlschläge bleiben nicht liegen.
  const cache = new Map<string, Promise<string>>();
  return {
    exportPart: null,
    setExportPart: (exportPart) => set({ exportPart }),
    exportChecks: {},
    setExportCheck: (id, done) => set((s) => ({ exportChecks: { ...s.exportChecks, [id]: done } })),
    loadDrl: (partId, d) => {
      const run = get().run;
      if (!run) return Promise.reject(new Error('Kein Lauf vorhanden'));
      const key = `${run.runId}|${partId}|${d}`;
      let hit = cache.get(key);
      if (hit) {
        cache.delete(key);
      } else {
        hit = api.loadRun(run.runId, drlPath(partId, d));
        hit.catch(() => {
          if (cache.get(key) === hit) cache.delete(key);
        });
      }
      cache.set(key, hit);
      while (cache.size > DRL_CACHE_SIZE) cache.delete(cache.keys().next().value!);
      return hit;
    },
  };
}
