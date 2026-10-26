import { AppShell, Box, Button, MantineProvider, Text } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppHeader, HEADER_HEIGHT } from './components/AppHeader';
import { DecomposeStep } from './components/DecomposeStep';
import { DrlPanel } from './components/DrlPanel';
import { ExportStep } from './components/ExportStep';
import { ArrowLeftIcon } from './components/icons';
import { JobNotifier } from './components/JobNotifier';
import { JobProgressCard } from './components/JobProgressCard';
import { ModuleMinimap } from './components/ModuleMinimap';
import { SceneLoading } from './components/SceneLoading';
import { ConnectionGate } from './components/StartScreen';
import { SceneLegend } from './components/SceneLegend';
import { ModelStep } from './components/ModelStep';
import { SimulationStep } from './components/SimulationStep';
import { StepLayout } from './components/StepLayout';
import { realPatternApi } from './api/patternClient';
import { PatternPanel, UseForRun } from './pattern/PatternPanel';
import { PatternWorkspace } from './pattern/PatternWorkspace';
import { PlayerPanel } from './player/PlayerPanel';
import { PlayerScene } from './player/PlayerScene';
import { WallPreview } from './scene/WallPreview';
import type { ApiPort } from './state/apiPort';
import { selectApi } from './state/apiSelect';
import { createFakePatternApi } from './state/fakePatternApi';
import type { PatternApi } from './state/patternApi';
import { PatternStoreProvider, usePatternStoreApi } from './state/patternContext';
import { createPatternStore, type PatternStore } from './state/patternStore';
import { moduleOutline } from './state/patterns';
import type { StepId } from './state/stepper';
import { createAppStore, type AppStore } from './state/store';
import { StoreProvider, useAppStore, useAppStoreApi } from './state/storeContext';
import { ViewContext, type View } from './state/viewContext';
import { cssVariablesResolver, theme } from './theme';

function StepPanel() {
  const step = useAppStore((s) => s.step);
  switch (step) {
    case 'model':
      return <ModelStep />;
    case 'decompose':
      return <DecomposeStep />;
    case 'simulation':
      return <SimulationStep />;
    case 'export':
      return <ExportStep />;
  }
}

/** Leerzustand der 3D-Ansicht: sagt, wann dort etwas erscheint. */
function SceneEmptyHint() {
  const hasRun = useAppStore((s) => s.run !== null);
  const preview = useAppStore((s) => s.step === 'model' && s.project !== null);
  if (hasRun || preview) return null;
  return (
    <Box
      data-testid="scene-empty-hint"
      style={{ position: 'absolute', top: 16, left: 16, right: 16, pointerEvents: 'none', display: 'flex', justifyContent: 'center' }}
    >
      <Text size="sm" c="dimmed" ta="center" maw={520}>
        Hier erscheinen nach „Zerlegen & prüfen“ der Roboter am Doosantisch und das gewählte Modul.
      </Text>
    </Box>
  );
}

/**
 * Wandvorschau über der Szene: in Schritt 1 alle Wände des Projekts (Auswahl synchron zur Liste),
 * in Schritt 2 die gewählte Wand, solange noch kein Lauf vorliegt.
 */
function WallPreviewLayer() {
  const step = useAppStore((s) => s.step);
  const project = useAppStore((s) => s.project);
  const wallId = useAppStore((s) => s.wallId);
  const hasRun = useAppStore((s) => s.run !== null);
  const selectWall = useAppStore((s) => s.selectWall);
  const meshUrl = useAppStore((s) => s.wallMeshUrl);
  const contextMeshUrl = useAppStore((s) => s.contextMeshUrl);
  const wallView = useAppStore((s) => s.wallView);
  const setWallView = useAppStore((s) => s.setWallView);
  const size = project?.building_mm;
  const house = useMemo(() => (size ? { size, contextUrl: contextMeshUrl() } : null), [size, contextMeshUrl]);
  if (!project) return null;
  if (step === 'model') {
    return <WallPreview walls={project.walls} wallId={wallId} meshUrl={meshUrl} onSelect={selectWall} house={house} view={wallView} onViewChange={setWallView} />;
  }
  if (step === 'decompose' && !hasRun && wallId) return <WallPreview walls={project.walls} wallId={wallId} meshUrl={meshUrl} onSelect={selectWall} onlySelected />;
  return null;
}

/** Direkteinstieg: `/?run=<run_id>&part=<part_id>` öffnet die Simulation eines vorhandenen Laufs. */
function useDirectEntry() {
  const store = useAppStoreApi();
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const q = new URLSearchParams(window.location.search);
    const runId = q.get('run');
    if (runId) void store.getState().openRun(runId, q.get('part'));
  }, [store]);
}

/**
 * Wiedergabe-Dock in Schritt 3: unter der 3D-Ansicht über die volle Breite der Hauptfläche, bis an deren Ränder
 * (der Innenabstand der Hauptfläche wird links, rechts und unten aufgehoben).
 */
function PlaybackDock() {
  const show = useAppStore((s) => s.step === 'simulation' && s.run !== null);
  if (!show) return null;
  return (
    <Box style={{ flexShrink: 0, margin: '0 calc(-1 * var(--mantine-spacing-md)) calc(-1 * var(--mantine-spacing-md))' }}>
      <PlayerPanel />
    </Box>
  );
}

export type { View } from './state/viewContext';

/** Ansicht aus der URL (`?view=muster`), sonst der Ablauf. */
export function viewFromSearch(search: string): View {
  return new URLSearchParams(search).get('view') === 'muster' ? 'pattern' : 'flow';
}

const BACK_LABEL: Record<StepId, string> = {
  model: 'Zurück zum Modell',
  decompose: 'Zurück zu Zerlegen & prüfen',
  simulation: 'Zurück zur Simulation',
  export: 'Zurück zum Export',
};

/** Seitenleiste der Musterwerkstatt: Rückweg in den Ablauf, die Regler, im festen Fuß „Für Lauf übernehmen“. */
function PatternSide({ onBack }: { onBack: () => void }) {
  const step = useAppStore((s) => s.step);
  return (
    <StepLayout
      testid="pattern-side"
      title="Musterwerkstatt"
      status="Gilt für den nächsten Lauf nach „Für Lauf übernehmen“."
      top={
        <Button variant="subtle" size="compact-sm" leftSection={<ArrowLeftIcon />} onClick={onBack} data-testid="view-flow" style={{ alignSelf: 'flex-start' }}>
          {BACK_LABEL[step]}
        </Button>
      }
      footer={<UseForRun />}
    >
      <PatternPanel />
    </StepLayout>
  );
}

/**
 * Ablauf (vier Schritte) und Musterwerkstatt. Das Muster ist kein fünfter Schritt: Es braucht weder Modell noch
 * Lauf und ist ein Werkzeug mit eigener Vorschau, erreichbar über einen Knopf in der Kopfzeile.
 */
function Shell({ initialView }: { initialView: View }) {
  useDirectEntry();
  const [view, setView] = useState<View>(initialView);
  const setStep = useAppStore((s) => s.setStep);
  const store = useAppStoreApi();
  const patternStore = usePatternStoreApi();
  const runId = useAppStore((s) => s.run?.runId ?? null);
  useEffect(() => {
    if (view !== 'pattern') return;
    // Maße aus dem zerlegten Lauf: ein Modul, solange niemand selbst Maße eingegeben hat. Die ganze Wand ist keine
    // Vorgabe; sie steht nur zur Wahl in der Werkstatt.
    const { run, partId } = store.getState();
    const outline = moduleOutline(run, partId);
    if (outline) patternStore.getState().suggestOutline(outline);
    if (patternStore.getState().catalog === null) void patternStore.getState().loadCatalog();
  }, [view, runId, store, patternStore]);
  const openStep = useCallback(
    (step: StepId) => {
      setView('flow');
      setStep(step);
    },
    [setStep],
  );
  return (
    <ViewContext.Provider value={setView}>
      <AppShell header={{ height: HEADER_HEIGHT }} aside={{ width: { base: 340, lg: 440 }, breakpoint: 'sm' }} padding="md">
        <AppShell.Header>
          <AppHeader view={view} onView={setView} onStep={openStep} />
        </AppShell.Header>
        <JobNotifier view={view} onOpenStep={openStep} />
        <AppShell.Main>
          <Box h={`calc(100vh - ${HEADER_HEIGHT}px - 2 * var(--mantine-spacing-md))`} style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            {/* Die Szene bleibt an derselben Stelle im Baum, ob mit oder ohne Dock: kein Neuaufbau beim Schrittwechsel. */}
            <Box style={{ flex: 1, minHeight: 0, position: 'relative' }}>
              {view === 'pattern' ? (
                <PatternWorkspace />
              ) : (
                <>
                  <PlayerScene />
                  <WallPreviewLayer />
                  <SceneEmptyHint />
                  <SceneLegend />
                  <ModuleMinimap />
                  <SceneLoading />
                  <JobProgressCard />
                  {/* Schritt 4: das Programm statt der 3D-Ansicht (darüber gelegt, die Szene bleibt geladen). */}
                  <DrlPanel />
                </>
              )}
            </Box>
            {view === 'flow' ? <PlaybackDock /> : null}
          </Box>
        </AppShell.Main>
        <AppShell.Aside>
          <Box h="100%" data-testid="side-panel" data-view={view} style={{ minHeight: 0 }}>
            {view === 'pattern' ? <PatternSide onBack={() => setView('flow')} /> : <StepPanel />}
          </Box>
        </AppShell.Aside>
      </AppShell>
    </ViewContext.Provider>
  );
}

/** `api` und `store` sind für Tests austauschbar; ohne Angabe wählt `selectApi` (Query ?fake=1|ok). */
export function App({ api, store, patternApi, patternStore, initialView }: { api?: ApiPort; store?: AppStore; patternApi?: PatternApi; patternStore?: PatternStore; initialView?: View } = {}) {
  const s = useMemo(() => store ?? createAppStore(api ?? selectApi()), [api, store]);
  // Im Fake-Betrieb (`?fake=…`) auch für Muster die Fake-API, sonst zeigte der Reiter ohne Server nur Fehler.
  const ps = useMemo(
    () => patternStore ?? createPatternStore(patternApi ?? (new URLSearchParams(window.location.search).has('fake') ? createFakePatternApi() : realPatternApi)),
    [patternApi, patternStore],
  );
  return (
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light">
      {/* Unten rechts, aber links neben der Seitenleiste: Meldungen verdecken nie deren Fuß mit der Hauptaktion. */}
      <Notifications
        position="bottom-right"
        containerWidth={400}
        // Über dem Wiedergabe-Dock (`--app-dock-height`, nur in Schritt 3 gesetzt). `top: auto` gilt für alle
        // Positionen; genutzt wird nur unten rechts, die übrigen Behälter bleiben leer und ohne Höhe.
        style={{ right: 'calc(var(--app-shell-aside-offset, 0px) + var(--mantine-spacing-md))', bottom: 'calc(var(--app-dock-height, 0px) + var(--mantine-spacing-md))', top: 'auto' }}
      />
      <StoreProvider store={s}>
        <PatternStoreProvider store={ps}>
          <ConnectionGate>
            <Shell initialView={initialView ?? viewFromSearch(window.location.search)} />
          </ConnectionGate>
        </PatternStoreProvider>
      </StoreProvider>
    </MantineProvider>
  );
}
