/**
 * Zustand-Store des Mustererstellers: Auswahl, Regler (nur Änderungen gegenüber dem Standard),
 * Querschnitt, entprellte Vorschau, Speichern. Rechnet nichts: Die Vorschau kommt vom Kern.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { PatternCatalog, PatternPresetEntry, PatternPreview, PatternSolveResult } from '../contracts';
import type { PatternApi } from './patternApi';
import { buildRequest, buildSolveRequest, DEFAULT_OUTLINE, patternInfo, svgFileName, type OutlineState, type PatternValue, type PatternValues } from './patterns';

export interface PatternState {
  catalog: PatternCatalog | null;
  catalogError: string | null;
  pattern: string;
  /** Gewähltes Preset (Vorlage) oder null. Ändert der Nutzer danach etwas, bleibt die Herkunft stehen. */
  presetId: string | null;
  params: PatternValues;
  outline: OutlineState;
  /**
   * Die Maße stammen noch nicht von einer Eingabe (Standard oder Vorschlag aus der gewählten Wand). Nur dann
   * ersetzt `suggestOutline` sie; jede Eingabe und jede Vorlage mit eigenen Maßen beendet das.
   */
  outlineAuto: boolean;
  layer: number;
  preview: PatternPreview | null;
  /** Rechnet gerade (Anfrage unterwegs oder entprellt). */
  busy: boolean;
  previewError: string | null;
  /**
   * HTTP-Status des Vorschaufehlers: 400/422 heißt „Einstellung ungültig“ (Meldung des Kerns ist
   * Klartext), alles andere (null = Netz) heißt „Server nicht erreichbar“.
   */
  previewErrorStatus: number | null;
  saved: PatternPresetEntry | null;
  saveError: string | null;
  /** Ziel-Füllgrad in Prozent (Eingabe), null = keins. */
  fillTarget: number | null;
  /** Der Kern sucht gerade Reglerwerte für den Ziel-Füllgrad. */
  solving: boolean;
  /** Ergebnis der letzten Suche; verfällt, sobald sich Muster, Vorlage oder Maße ändern. */
  solveResult: PatternSolveResult | null;
  solveError: string | null;
  /**
   * Kleine Vorschau je Muster für die Musterkarten in „Zerlegen & prüfen“ (Standardregler, Standardquerschnitt,
   * Schicht 0), vom Kern gerechnet; `error`, wenn sie nicht kam.
   */
  thumbs: Record<string, PatternPreview | 'error'>;
  /** Fehlende Vorschauen für die Karten anfordern (jede höchstens einmal gleichzeitig). */
  loadThumbs: (names: readonly string[]) => void;
  loadCatalog: () => Promise<void>;
  selectPattern: (name: string) => void;
  selectPreset: (id: string) => void;
  setParam: (name: string, value: PatternValue) => void;
  resetParam: (name: string) => void;
  resetParams: () => void;
  setOutline: (patch: Partial<OutlineState>) => void;
  /** Maße vorschlagen (z. B. aus der gewählten Wand beim Öffnen der Werkstatt); wirkt nur, solange `outlineAuto`. */
  suggestOutline: (outline: OutlineState) => void;
  setLayer: (layer: number) => void;
  save: (name: string, description: string) => Promise<boolean>;
  /** SVG-Text des Kerns für die aktuelle Einstellung (Export). */
  exportSvg: () => Promise<{ text: string; fileName: string }>;
  /** Vorschau sofort (ohne Entprellung) anfordern. */
  refresh: () => void;
  setFillTarget: (pct: number | null) => void;
  /** Reglerwerte für `fillTarget` vom Kern suchen lassen und übernehmen. */
  solveFill: () => Promise<boolean>;
  /** Die Variante ohne Warnungen aus dem letzten Suchergebnis übernehmen. */
  applySolveAlternative: () => void;
}

export type PatternStore = StoreApi<PatternState>;

export interface PatternStoreOptions {
  /** Entprellzeit der Regler in ms (Standard 120). */
  debounceMs?: number;
  /** Zuerst gewähltes Muster (Standard `schalen`, sonst das erste des Katalogs). */
  initialPattern?: string;
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function errorStatus(e: unknown): number | null {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === 'number' ? s : null;
}

/** Reglerwerte aus einer Suche übernehmen; ein Wert gleich dem Standard ist keine Änderung (nicht fett). */
function withValues(s: PatternState, values: Record<string, number>): PatternValues {
  const specs = patternInfo(s.catalog, s.pattern)?.params ?? [];
  const out: PatternValues = { ...s.params };
  for (const [k, v] of Object.entries(values)) {
    if (specs.find((p) => p.name === k)?.default === v) delete out[k];
    else out[k] = v;
  }
  return out;
}

export function createPatternStore(api: PatternApi, opts: PatternStoreOptions = {}): PatternStore {
  const debounceMs = opts.debounceMs ?? 120;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let controller: AbortController | null = null;
  let seq = 0;
  let solveController: AbortController | null = null;
  const thumbsInFlight = new Set<string>();

  const store: PatternStore = createStore<PatternState>((set, get) => {
    const run = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      controller?.abort();
      const ctl = new AbortController();
      controller = ctl;
      const my = ++seq;
      const s = get();
      const req = buildRequest(s.pattern, s.params, s.outline, s.layer);
      set({ busy: true });
      api
        .preview(req, ctl.signal)
        .then((preview) => {
          if (my === seq) set({ preview, previewError: null, previewErrorStatus: null, busy: false });
        })
        .catch((e: unknown) => {
          if (my !== seq || ctl.signal.aborted) return;
          set({ previewError: errorText(e), previewErrorStatus: errorStatus(e), busy: false });
        });
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      set({ busy: true, saved: null });
      timer = setTimeout(run, debounceMs);
    };
    /** Eine laufende Suche gilt für die alte Einstellung: abbrechen, Ergebnis verwerfen. */
    const dropSolve = () => {
      solveController?.abort();
      solveController = null;
      set({ solving: false, solveResult: null, solveError: null });
    };

    return {
      catalog: null,
      catalogError: null,
      pattern: opts.initialPattern ?? 'schalen',
      presetId: null,
      params: {},
      outline: DEFAULT_OUTLINE,
      outlineAuto: true,
      layer: 0,
      preview: null,
      busy: false,
      previewError: null,
      previewErrorStatus: null,
      saved: null,
      saveError: null,
      fillTarget: null,
      solving: false,
      solveResult: null,
      solveError: null,
      thumbs: {},
      loadThumbs: (names) => {
        for (const name of names) {
          if (get().thumbs[name] || thumbsInFlight.has(name)) continue;
          thumbsInFlight.add(name);
          api
            .preview(buildRequest(name, {}, DEFAULT_OUTLINE, 0))
            .then((preview) => set({ thumbs: { ...get().thumbs, [name]: preview } }))
            .catch(() => set({ thumbs: { ...get().thumbs, [name]: 'error' } }))
            .finally(() => thumbsInFlight.delete(name));
        }
      },
      refresh: run,
      loadCatalog: async () => {
        set({ catalogError: null });
        try {
          const catalog = await api.getCatalog();
          const known = catalog.patterns.some((p) => p.name === get().pattern);
          set({ catalog, catalogError: null, pattern: known ? get().pattern : (catalog.patterns[0]?.name ?? get().pattern) });
          run();
        } catch (e) {
          set({ catalogError: errorText(e) });
        }
      },
      selectPattern: (name) => {
        // Kernregler bleiben, musterspezifische Regler fallen weg (eigener Satz je Muster).
        const core = new Set(get().catalog?.core_params.map((p) => p.name) ?? []);
        const keep = Object.fromEntries(Object.entries(get().params).filter(([k]) => core.has(k)));
        set({ pattern: name, presetId: null, params: keep });
        dropSolve();
        schedule();
      },
      selectPreset: (id) => {
        const entry = get().catalog?.presets.find((p) => p.id === id);
        if (!entry) return;
        const { preset } = entry;
        const o = preset.outline;
        const params = Object.fromEntries(Object.entries(preset.params).filter(([, v]) => v !== null)) as PatternValues;
        set({
          pattern: preset.pattern,
          presetId: id,
          params,
          ...(o && 'length_mm' in o ? { outline: { length_mm: o.length_mm, thickness_mm: o.thickness_mm, source: 'free' }, outlineAuto: false } : {}),
        });
        dropSolve();
        schedule();
      },
      setParam: (name, value) => {
        set({ params: { ...get().params, [name]: value } });
        schedule();
      },
      resetParam: (name) => {
        const { [name]: _drop, ...rest } = get().params;
        void _drop;
        set({ params: rest });
        schedule();
      },
      resetParams: () => {
        set({ params: {} });
        schedule();
      },
      setOutline: (patch) => {
        set({ outline: { ...get().outline, ...patch }, outlineAuto: false });
        dropSolve();
        schedule();
      },
      suggestOutline: (outline) => {
        const s = get();
        const o = s.outline;
        if (!s.outlineAuto || (o.source === outline.source && o.length_mm === outline.length_mm && o.thickness_mm === outline.thickness_mm)) return;
        set({ outline: { ...outline } });
        dropSolve();
        // Ohne Katalog rechnet dessen Laden die erste Vorschau ohnehin, dann schon mit diesen Maßen.
        if (s.catalog) schedule();
      },
      setLayer: (layer) => {
        set({ layer: Math.max(0, Math.round(layer)) });
        schedule();
      },
      save: async (name, description) => {
        const s = get();
        const info = patternInfo(s.catalog, s.pattern);
        // Gespeichert werden die Änderungen und die Standardwerte des Musters, damit das Preset
        // auch bei späteren Änderungen der Standards dasselbe Muster beschreibt.
        const params: PatternValues = {};
        for (const spec of info?.params ?? []) if (spec.default !== null) params[spec.name] = spec.default;
        Object.assign(params, s.params);
        try {
          const entry = await api.savePreset({
            id: null,
            name,
            pattern: s.pattern,
            params,
            outline: { length_mm: s.outline.length_mm, thickness_mm: s.outline.thickness_mm },
            description,
          });
          const catalog = get().catalog;
          const presets = catalog ? [...catalog.presets.filter((p) => p.id !== entry.id), entry] : [];
          set({ saved: entry, saveError: null, presetId: entry.id, catalog: catalog ? { ...catalog, presets } : catalog });
          return true;
        } catch (e) {
          set({ saveError: errorText(e), saved: null });
          return false;
        }
      },
      setFillTarget: (pct) => set({ fillTarget: pct }),
      solveFill: async () => {
        const s = get();
        if (s.fillTarget === null) return false;
        solveController?.abort();
        const ctl = new AbortController();
        solveController = ctl;
        set({ solving: true, solveError: null, solveResult: null });
        try {
          const result = await api.solveFill(buildSolveRequest(s.pattern, s.params, s.outline, s.layer, s.fillTarget / 100), ctl.signal);
          if (ctl.signal.aborted) return false;
          solveController = null;
          // Die gefundenen Werte gelten wie eigene Änderungen (fett, einzeln zurücksetzbar).
          set({ solving: false, solveResult: result, params: withValues(get(), result.params) });
          schedule();
          return result.reached;
        } catch (e) {
          if (ctl.signal.aborted) return false;
          solveController = null;
          set({ solving: false, solveError: errorText(e) });
          return false;
        }
      },
      applySolveAlternative: () => {
        const alt = get().solveResult?.alternative;
        if (!alt) return;
        set({ params: withValues(get(), alt.params), solveResult: null });
        schedule();
      },
      exportSvg: async () => {
        const s = get();
        const text = await api.svg(buildRequest(s.pattern, s.params, s.outline, s.layer));
        return { text, fileName: svgFileName(s.pattern, s.outline) };
      },
    };
  });
  return store;
}
