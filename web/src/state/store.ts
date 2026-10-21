/**
 * Zustand-Store der App. Die Slices (step, project, wall, params, job, run, selection, t) sind
 * absichtlich in einem Objekt, damit A3.3 (Szene) und A3.4 (Player) sie erweitern können, ohne
 * die Shell umzubauen. `t` ist die einzige Zeitquelle (Sekunden).
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Example, JobState, PartArtifact, PartPatternLayer, PartPatternReport, ProjectInfo, Summary, TrajectorySummary } from '../contracts';
import type { ApiPort, PointsFrame, WallFrame } from './apiPort';
import { createExportSlice, type ExportSlice } from './exportSlice';
import { doneOutcome, type JobOutcome } from './jobOutcome';
import { observe, startTimeline, type JobTimeline } from './jobTiming';
import { createPlaybackSlice, type PlaybackSlice } from './playback';
import { DEFAULT_PARAMS, keepExportChoice, type ParamValue, type ParamValues } from './params';
import { DEFAULT_PATTERN, jobPatternParams, type PatternChoice } from './patternChoice';
import { makeBasis, stepBlockedReason, stepStatuses, type RunBasis, type StepId, type StepInputs, type StepStatus } from './stepper';

export interface RunData {
  runId: string;
  basis: RunBasis;
  summary: Summary;
  parts: Record<string, PartArtifact>;
  /** Kennzahlen je Teil aus trajectory.json (nur die Zusammenfassung wird gehalten). */
  trajectory: Record<string, TrajectorySummary>;
}

export interface JobSlice {
  jobId: string | null;
  state: JobState | null;
  error: string | null;
  errorDetail: string | null;
  /** Stufen mit Zeiten, im Browser aus den Abfragen mitgeschrieben (Laufzeit, Restzeit). */
  timeline: JobTimeline | null;
}

/** Erreichbarkeit des Rechenkerns beim Start: noch unbekannt, erreichbar, nicht erreichbar. */
export type Connection = 'unknown' | 'ok' | 'down';

export interface AppState extends PlaybackSlice, ExportSlice {
  // Verbindung zum Rechenkern (Startprüfung)
  connection: Connection;
  /** Eine Prüfung läuft gerade (auch beim erneuten Versuch, während `connection` noch `down` ist). */
  connectionBusy: boolean;
  connectionError: string | null;
  checkConnection: () => Promise<void>;
  // step
  step: StepId;
  setStep: (s: StepId) => void;
  // project
  examples: Example[];
  projectBusy: boolean;
  /** Was gerade geöffnet wird (Beispielname oder Dateiname), für die Ladeanzeige. */
  projectBusyName: string | null;
  projectError: string | null;
  projectErrorDetail: string | null;
  project: ProjectInfo | null;
  loadExamples: () => Promise<void>;
  openExample: (path: string) => Promise<void>;
  openFile: (file: File) => Promise<void>;
  // wall
  wallId: string | null;
  /** URL des Wandmeshes (STL; Frame L oder Gebäudelage) im aktuellen Projekt. */
  wallMeshUrl: (wallId: string, frame?: WallFrame) => string;
  /** URL der übrigen Bauteile für die Hausansicht im aktuellen Projekt. */
  contextMeshUrl: () => string;
  selectWall: (id: string) => void;
  /** Wandvorschau in Schritt 1: Wände nebeneinander (`raster`) oder in Gebäudelage (`haus`). */
  wallView: WallView;
  setWallView: (view: WallView) => void;
  // params
  params: ParamValues;
  setParam: (key: string, value: ParamValue) => void;
  resetParam: (key: string) => void;
  resetParams: () => void;
  /** Ersetzt alle Einstellungen (Rückgängig nach „Alle zurücksetzen“). */
  replaceParams: (values: ParamValues) => void;
  /** Stellt Wand, Einstellungen und Musterwahl des letzten Laufs wieder her („Änderungen zurücknehmen“). */
  revertToRun: () => void;
  /**
   * Schritt 2 mit Lauf: Einstellungen aufgeklappt („Ändern“) statt Ergebnis. Ein neuer Lauf, ein anderes Projekt
   * oder ein direkt geöffneter Lauf klappen sie wieder zu.
   */
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  // Musterwahl für den Lauf (Standard: kein Muster)
  patternChoice: PatternChoice;
  setPatternChoice: (patch: Partial<PatternChoice>) => void;
  /** Ersetzt die ganze Wahl (Auswahl, Übernahme aus dem Musterersteller). */
  replacePatternChoice: (choice: PatternChoice) => void;
  resetPatternChoice: () => void;
  // job
  job: JobSlice;
  startJob: () => Promise<void>;
  cancelJob: () => Promise<void>;
  /** Ausgang der letzten Rechnung (genau einer je Job), für Kopfzeile und Meldungen. */
  jobOutcome: JobOutcome | null;
  /** Ausgang gesehen: Die Kopfzeile zeigt ihn nicht mehr. */
  dismissJobOutcome: () => void;
  // run
  run: RunData | null;
  /** Lädt eine Datei des aktuellen Laufs als Text (DRL-Export). */
  loadRunFile: (path: string) => Promise<string>;
  /** URL der Bahnpunkte des aktuellen Laufs als CSV (Grasshopper), ein Teil oder alle (`partId` null). */
  pointsCsvUrl: (frame: PointsFrame, partId: string | null) => string;
  grasshopperScriptUrl: () => string;
  /**
   * Direkteinstieg (`/?run=<run_id>&part=<part_id>`): vorhandenen Lauf ohne Projekt und Job öffnen
   * und in die Simulation springen. Ohne `partId` gilt das erste Teil.
   */
  openRun: (runId: string, partId?: string | null) => Promise<void>;
  runError: string | null;
  runErrorDetail: string | null;
  /** Kennzahlen des Druckmusters je Teil des aktuellen Laufs, Schlüssel `<run_id>|<part_id>` (von der API gerechnet). */
  patternReports: Record<string, PartPatternReport>;
  patternReportErrors: Record<string, string>;
  loadPatternReport: (partId: string) => Promise<void>;
  /** Eine Schicht des Teils für die 2D-Vorschau (zwischengespeichert je Lauf, Teil und Schicht). */
  loadPatternLayer: (partId: string, layer: number) => Promise<PartPatternLayer>;
  // selection
  partId: string | null;
  selectPart: (id: string | null) => void;
  /** „In der Simulation ansehen“: Modul wählen, pausiert zum Zeitpunkt `t` (s) springen, Simulation öffnen. */
  inspectPart: (id: string, t?: number | null) => void;
  // Uhr: einzige Zeitquelle (s)
  t: number;
  setT: (t: number) => void;
}

export interface StoreOptions {
  pollMs?: number;
  /** Höchstdauer der Startprüfung (ms), danach gilt der Rechenkern als nicht erreichbar. */
  healthTimeoutMs?: number;
  /** Uhr für die Zeitachse der Rechnung (ms); Standard `Date.now`. */
  now?: () => number;
}

const EMPTY_JOB: JobSlice = { jobId: null, state: null, error: null, errorDetail: null, timeline: null };

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export type WallView = 'raster' | 'haus';

export type AppStore = StoreApi<AppState>;

/** `p` oder ein Fehler nach `ms`; der Zeitgeber wird in jedem Fall aufgeräumt. */
async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Keine Antwort nach ${Math.round(ms / 1000)} s`)), ms);
  });
  try {
    return await Promise.race([p, late]);
  } finally {
    clearTimeout(timer);
  }
}

export function createAppStore(api: ApiPort, opts: StoreOptions = {}): AppStore {
  const pollMs = opts.pollMs ?? 400;
  const healthTimeoutMs = opts.healthTimeoutMs ?? 8000;
  const now = opts.now ?? Date.now;
  let jobToken = 0;
  const layerCache = new Map<string, Promise<PartPatternLayer>>();

  return createStore<AppState>()((set, get) => {
    const playback = createPlaybackSlice(set, get, api);
    const exporting = createExportSlice(set, get, api);
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    async function openProject(load: () => Promise<ProjectInfo>, name: string) {
      set({ projectBusy: true, projectBusyName: name, projectError: null, projectErrorDetail: null });
      try {
        const project = await load();
        jobToken++;
        set({
          project,
          projectBusy: false,
          projectBusyName: null,
          jobOutcome: null,
          settingsOpen: false,
          wallId: null,
          run: null,
          partId: null,
          t: 0,
          job: EMPTY_JOB,
          playback: null,
          playing: false,
          highlightedLinks: [],
        });
      } catch (e) {
        set({
          projectBusy: false,
          projectBusyName: null,
          projectError: 'Das Modell konnte nicht geöffnet werden. Anderes Beispiel oder eine andere IFC-Datei versuchen.',
          projectErrorDetail: errText(e),
        });
      }
    }

    async function loadRunData(runId: string, basis: RunBasis): Promise<RunData> {
      const summary = JSON.parse(await api.loadRun(runId, 'summary.json')) as Summary;
      const parts: Record<string, PartArtifact> = {};
      const trajectory: Record<string, TrajectorySummary> = {};
      for (const p of summary.parts) {
        parts[p.part_id] = JSON.parse(await api.loadRun(runId, `parts/${p.part_id}/part.json`)) as PartArtifact;
        const tr = JSON.parse(await api.loadRun(runId, `parts/${p.part_id}/trajectory.json`)) as { summary: TrajectorySummary };
        trajectory[p.part_id] = tr.summary;
      }
      return { runId, basis, summary, parts, trajectory };
    }

    return {
      connection: 'unknown',
      connectionBusy: false,
      connectionError: null,
      checkConnection: async () => {
        if (get().connectionBusy) return;
        set({ connectionBusy: true });
        try {
          await withTimeout(api.health(), healthTimeoutMs);
          set({ connection: 'ok', connectionBusy: false, connectionError: null });
        } catch (e) {
          set({ connection: 'down', connectionBusy: false, connectionError: errText(e) });
        }
      },

      step: 'model',
      setStep: (step) => set({ step }),

      examples: [],
      projectBusy: false,
      projectBusyName: null,
      projectError: null,
      projectErrorDetail: null,
      project: null,
      loadExamples: async () => {
        try {
          set({ examples: await api.listExamples() });
        } catch (e) {
          set({
            projectError: 'Die Beispielliste konnte nicht geladen werden. Läuft der Server?',
            projectErrorDetail: errText(e),
          });
        }
      },
      openExample: (path) =>
        openProject(async () => api.createProject({ examplePath: path }), get().examples.find((e) => e.path === path)?.name ?? path),
      openFile: (file) => openProject(async () => api.createProject({ file }), file.name),

      wallId: null,
      selectWall: (wallId) => set({ wallId }),
      wallMeshUrl: (wallId, frame) => api.wallMeshUrl(get().project?.project_id ?? '', wallId, frame),
      contextMeshUrl: () => api.contextMeshUrl(get().project?.project_id ?? ''),
      wallView: 'raster',
      setWallView: (wallView) => set({ wallView }),

      params: { ...DEFAULT_PARAMS },
      setParam: (key, value) => set((s) => ({ params: { ...s.params, [key]: value } })),
      resetParam: (key) => set((s) => ({ params: { ...s.params, [key]: DEFAULT_PARAMS[key] as ParamValue } })),
      // Der im Export gewählte Dialekt ist keine Druckeinstellung und bleibt stehen.
      resetParams: () => set((s) => ({ params: keepExportChoice(DEFAULT_PARAMS, s.params) })),
      replaceParams: (values) => set({ params: { ...values } }),
      revertToRun: () => {
        const { run, project } = get();
        const b = run?.basis;
        if (!b || b.direct || !b.params || b.projectId !== project?.project_id) return;
        set((s) => ({ params: keepExportChoice(b.params!, s.params), patternChoice: { ...(b.pattern ?? DEFAULT_PATTERN) }, wallId: b.wallId }));
      },
      settingsOpen: false,
      setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
      patternChoice: { ...DEFAULT_PATTERN },
      setPatternChoice: (patch) => set((s) => ({ patternChoice: { ...s.patternChoice, ...patch } })),
      replacePatternChoice: (patternChoice) => set({ patternChoice: { ...patternChoice } }),
      resetPatternChoice: () => set({ patternChoice: { ...DEFAULT_PATTERN } }),

      job: EMPTY_JOB,
      startJob: async () => {
        const { project, wallId, params, patternChoice, job } = get();
        if (!project || !wallId) return;
        if (job.state && (job.state.state === 'queued' || job.state.state === 'running')) return;
        const token = ++jobToken;
        const basis = makeBasis(project.project_id, wallId, params, patternChoice);
        set({
          jobOutcome: null,
          settingsOpen: false,
          job: { ...EMPTY_JOB, state: { state: 'queued', progress: 0, stage: null, message: null, run_id: null }, timeline: startTimeline(now()) },
        });
        const fail = (message: string, detail: string | null): JobOutcome => ({ seq: token, kind: 'failed', message, detail });
        try {
          const jobId = await api.startJob(project.project_id, {
            wall_id: wallId,
            params: { ...params, ...jobPatternParams(patternChoice) },
            planner_mode: 'collision_aware',
          });
          if (token !== jobToken) return;
          set((s) => ({ job: { ...s.job, jobId } }));
          for (;;) {
            await sleep(pollMs);
            if (token !== jobToken) return;
            const st = await api.getJob(jobId);
            if (token !== jobToken) return;
            set((s) => ({ job: { ...s.job, state: st, timeline: s.job.timeline ? observe(s.job.timeline, st, now()) : null } }));
            if (st.state === 'done' && st.run_id) {
              const run = await loadRunData(st.run_id, basis);
              if (token !== jobToken) return;
              const first = run.summary.parts[0]?.part_id ?? null;
              set({ run, partId: first, t: 0, playback: null, jobOutcome: doneOutcome(token, run.summary.parts) });
              if (first) void get().loadPlayback(run.runId, first);
              return;
            }
            if (st.state === 'failed') {
              const error = 'Die Rechnung ist fehlgeschlagen. Wand oder Parameter ändern und erneut starten.';
              set((s) => ({ job: { ...s.job, error, errorDetail: st.message }, jobOutcome: fail(error, st.message) }));
              return;
            }
            if (st.state === 'cancelled') {
              set({ jobOutcome: { seq: token, kind: 'cancelled' } });
              return;
            }
          }
        } catch (e) {
          if (token !== jobToken) return;
          // 422: Die API lehnt Parameter oder Musterwahl schon beim Anlegen ab; die Verbindung ist in Ordnung.
          const rejected = (e as { status?: unknown } | null)?.status === 422;
          const error = rejected
            ? 'Die Einstellungen wurden abgelehnt. Druckmuster oder Parameter ändern und erneut starten.'
            : 'Die Rechnung konnte nicht gestartet oder verfolgt werden. Verbindung prüfen und erneut versuchen.';
          set((s) => ({ job: { ...s.job, state: null, error, errorDetail: errText(e) }, jobOutcome: fail(error, errText(e)) }));
        }
      },
      jobOutcome: null,
      dismissJobOutcome: () => set((s) => (s.jobOutcome && !s.jobOutcome.dismissed ? { jobOutcome: { ...s.jobOutcome, dismissed: true } } : s)),
      cancelJob: async () => {
        const { job } = get();
        if (!job.jobId) return;
        try {
          await api.cancelJob(job.jobId);
        } catch (e) {
          set((s) => ({ job: { ...s.job, error: 'Abbrechen hat nicht geklappt.', errorDetail: errText(e) } }));
        }
      },

      run: null,
      patternReports: {},
      patternReportErrors: {},
      loadPatternReport: async (partId) => {
        const run = get().run;
        if (!run) return;
        const key = `${run.runId}|${partId}`;
        if (get().patternReports[key]) return;
        try {
          const report = await api.patternReport(run.runId, partId);
          set((s) => ({ patternReports: { ...s.patternReports, [key]: report } }));
        } catch (e) {
          set((s) => ({ patternReportErrors: { ...s.patternReportErrors, [key]: errText(e) } }));
        }
      },
      loadPatternLayer: async (partId, layer) => {
        const run = get().run;
        if (!run) throw new Error('Kein Lauf vorhanden');
        const key = `${run.runId}|${partId}|${layer}`;
        let hit = layerCache.get(key);
        if (!hit) {
          hit = api.patternLayer(run.runId, partId, layer);
          layerCache.set(key, hit);
          hit.catch(() => layerCache.delete(key));
        }
        return hit;
      },
      loadRunFile: async (path) => {
        const run = get().run;
        if (!run) throw new Error('Kein Lauf vorhanden');
        return api.loadRun(run.runId, path);
      },
      pointsCsvUrl: (frame, partId) => api.pointsCsvUrl(get().run?.runId ?? '', frame, partId),
      grasshopperScriptUrl: () => api.grasshopperScriptUrl,

      openRun: async (runId, partId) => {
        jobToken++;
        set({ runError: null, runErrorDetail: null });
        try {
          const run = await loadRunData(runId, { projectId: '', wallId: '', paramsKey: '', direct: true });
          const ids = run.summary.parts.map((p) => p.part_id);
          const chosen = partId && ids.includes(partId) ? partId : (ids[0] ?? null);
          set({ run, partId: chosen, t: 0, playback: null, step: 'simulation', job: EMPTY_JOB, jobOutcome: null, settingsOpen: false });
          if (chosen) await get().loadPlayback(runId, chosen);
        } catch (e) {
          set({
            runError: `Der Lauf „${runId}“ konnte nicht geöffnet werden. Adresse prüfen oder ein Modell öffnen und neu rechnen.`,
            runErrorDetail: errText(e),
          });
        }
      },
      runError: null,
      runErrorDetail: null,

      partId: null,
      selectPart: (partId) => {
        set({ partId, t: 0, playing: false });
        const run = get().run;
        if (run && partId) void get().loadPlayback(run.runId, partId);
      },
      inspectPart: (partId, t) => {
        get().selectPart(partId);
        set({ step: 'simulation', playing: false, ...(typeof t === 'number' && t > 0 ? { t } : {}) });
      },

      t: 0,
      setT: (t) => set({ t }),

      ...playback,
      ...exporting,
    };
  });
}

/** Eingaben der reinen Stepper-Logik aus dem Store-Zustand. */
export function stepInputs(s: AppState): StepInputs {
  return {
    projectId: s.project?.project_id ?? null,
    wallId: s.wallId,
    params: s.params,
    pattern: s.patternChoice,
    runBasis: s.run?.basis ?? null,
  };
}

export function selectStatuses(s: AppState): Record<StepId, StepStatus> {
  return stepStatuses(stepInputs(s));
}

export function selectBlocked(s: AppState, step: StepId): string | null {
  return stepBlockedReason(step, stepInputs(s));
}

export function isJobRunning(s: AppState): boolean {
  const st = s.job.state?.state;
  return st === 'queued' || st === 'running';
}
