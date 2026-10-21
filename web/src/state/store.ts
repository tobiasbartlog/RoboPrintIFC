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
import { paramProblems } from './paramChecks';
import { DEFAULT_PARAMS, keepExportChoice, type ParamValue, type ParamValues } from './params';
import { DEFAULT_PATTERN, jobPatternParams, type PatternChoice } from './patternChoice';
import { makeBasis, stepBlock, stepBlockedReason, stepStatuses, type RunBasis, type StepId, type StepInputs, type StepStatus } from './stepper';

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
  /** Abbrechen ist angefragt; bis der Kern „abgebrochen“ meldet, steht „Wird abgebrochen …“. */
  cancelling: boolean;
  /**
   * Abbrechen hat nicht geklappt, die Rechnung läuft weiter. Eigenes Feld statt `error`: Es betrifft nur das
   * Abbrechen und darf ein späteres Ergebnis nicht als Fehlschlag erscheinen lassen.
   */
  cancelError: string | null;
  cancelErrorDetail: string | null;
  /** Abfragen des Stands scheitern (Netz, Server); es wird weiter versucht. `since`: erster Fehlschlag (ms). */
  lost: { since: number; detail: string } | null;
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
  /** Fragt das Abbrechen an; `false`, wenn die Anfrage scheiterte (die Rechnung läuft dann weiter). */
  cancelJob: () => Promise<boolean>;
  /** Bei unterbrochener Verbindung: den Stand sofort erneut abfragen statt nach der Wartezeit. */
  retryPoll: () => void;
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
  /** Abstand der Abfragen, solange die Verbindung unterbrochen ist (ms, Standard 5000). */
  lostRetryMs?: number;
  /** So lange (ms, Standard 2 min) darf die Verbindung fehlen, dann gilt die Rechnung als nicht mehr verfolgbar. */
  lostGiveUpMs?: number;
}

const EMPTY_JOB: JobSlice = {
  jobId: null,
  state: null,
  error: null,
  errorDetail: null,
  timeline: null,
  cancelling: false,
  cancelError: null,
  cancelErrorDetail: null,
  lost: null,
};

const EXAMPLES_ERROR = 'Die Beispielliste konnte nicht geladen werden. Läuft der Server?';

/** HTTP-Status 4xx eines API-Fehlers: Die Anfrage selbst ist falsch (z. B. Job unbekannt), Wiederholen hilft nicht. */
function clientError(e: unknown): boolean {
  const status = (e as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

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
  const lostRetryMs = opts.lostRetryMs ?? 5000;
  const lostGiveUpMs = opts.lostGiveUpMs ?? 120_000;
  let jobToken = 0;
  /** Weckt die wartende Abfrage vorzeitig („Jetzt versuchen“). */
  let wake: (() => void) | null = null;
  const layerCache = new Map<string, Promise<PartPatternLayer>>();

  return createStore<AppState>()((set, get) => {
    const playback = createPlaybackSlice(set, get, api);
    const exporting = createExportSlice(set, get, api);
    /** Warten bis zur nächsten Abfrage; `retryPoll` beendet das Warten vorzeitig. */
    const pause = (ms: number) =>
      new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          if (wake === done) wake = null;
          resolve();
        };
        const timer = setTimeout(done, ms);
        wake = done;
      });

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
          const examples = await api.listExamples();
          // Erfolg nach einem Fehlversuch: dessen Meldung gilt nicht mehr (andere Projektfehler bleiben stehen).
          set((s) => (s.projectError === EXAMPLES_ERROR ? { examples, projectError: null, projectErrorDetail: null } : { examples }));
        } catch (e) {
          set({ projectError: EXAMPLES_ERROR, projectErrorDetail: errText(e) });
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
        // Dieselbe Vorbedingung wie Fuß, Banner und „Erneut starten“ (startBlock); hier als Absicherung.
        if (startBlock(get())) return;
        const { project, wallId, params, patternChoice } = get();
        if (!project || !wallId) return;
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
            await pause(get().job.lost ? lostRetryMs : pollMs);
            if (token !== jobToken) return;
            let st: JobState;
            try {
              st = await api.getJob(jobId);
            } catch (e) {
              if (token !== jobToken) return;
              // Eine gescheiterte Abfrage beendet die Rechnung nicht: Sie läuft auf dem Server weiter. Erst ein
              // 4xx (Job unbekannt) oder eine lange Unterbrechung geben auf.
              const since = get().job.lost?.since ?? now();
              if (clientError(e) || now() - since >= lostGiveUpMs) throw e;
              set((s) => ({ job: { ...s.job, lost: { since, detail: errText(e) } } }));
              continue;
            }
            if (token !== jobToken) return;
            const ended = st.state !== 'queued' && st.state !== 'running';
            set((s) => ({
              job: {
                ...s.job,
                state: st,
                lost: null,
                timeline: s.job.timeline ? observe(s.job.timeline, st, now()) : null,
                ...(ended ? { cancelling: false, cancelError: null, cancelErrorDetail: null } : {}),
              },
            }));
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
          set((s) => ({
            job: { ...s.job, state: null, error, errorDetail: errText(e), lost: null, cancelling: false, cancelError: null, cancelErrorDetail: null },
            jobOutcome: fail(error, errText(e)),
          }));
        }
      },
      retryPoll: () => wake?.(),
      jobOutcome: null,
      dismissJobOutcome: () => set((s) => (s.jobOutcome && !s.jobOutcome.dismissed ? { jobOutcome: { ...s.jobOutcome, dismissed: true } } : s)),
      cancelJob: async () => {
        const { job } = get();
        if (!job.jobId) return false;
        if (job.cancelling) return true;
        const jobId = job.jobId;
        set((s) => ({ job: { ...s.job, cancelling: true, cancelError: null, cancelErrorDetail: null } }));
        try {
          await api.cancelJob(jobId);
          return true;
        } catch (e) {
          // Nur, wenn noch derselbe Job läuft; die Rechnung geht weiter, Abbrechen bleibt möglich.
          if (get().job.jobId === jobId && isJobRunning(get())) {
            set((s) => ({
              job: { ...s.job, cancelling: false, cancelError: 'Abbrechen hat nicht geklappt. Die Rechnung läuft weiter; erneut versuchen.', cancelErrorDetail: errText(e) },
            }));
          }
          return false;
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

/**
 * Warum „Zerlegen & prüfen“ bzw. „Neu prüfen“ gerade nicht starten kann, und wo das Fehlende zu erledigen ist; null =
 * frei. Eine Quelle für den Fuß von Schritt 2, das Veraltet-Banner, „Erneut starten“ und `startJob` selbst.
 * `settings`: Der Weg führt zu den Druckeinstellungen (in Schritt 2 aufgeklappt).
 */
export interface StartBlock {
  text: string;
  goto: StepId | null;
  settings?: boolean;
}

export function startBlock(s: AppState): StartBlock | null {
  if (isJobRunning(s)) return { text: 'Die Rechnung läuft bereits.', goto: null };
  const block = stepBlock('decompose', stepInputs(s));
  if (block) return { text: block.full, goto: block.target };
  // Ein direkt geöffneter Lauf hat kein Projekt: Neu rechnen braucht Modell und Wand.
  if (!s.project || !s.wallId) return { text: 'Erst im Schritt Modell eine Wand wählen.', goto: 'model' };
  const problems = paramProblems(s.params);
  if (problems.length) {
    return { text: `Erst die Druckeinstellungen korrigieren: ${problems.map((p) => p.label).join(', ')}.`, goto: 'decompose', settings: true };
  }
  return null;
}
