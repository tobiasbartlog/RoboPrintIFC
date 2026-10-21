import { Alert, Button, Group, Loader, Stack, Text } from '@mantine/core';
import { useMemo } from 'react';
import { stageLabel } from '../state/moduleView';
import { paramProblems } from '../state/paramChecks';
import { isJobRunning } from '../state/store';
import { decomposeSummary } from '../state/stepSummary';
import { useAppStore, useSteps } from '../state/storeContext';
import { ErrorNote, Reason } from './common';
import { SettingsEditor, SettingsLocked } from './DecomposeSettings';
import { ArrowLeftIcon, ArrowRightIcon, InfoIcon, PlayIcon, RefreshIcon } from './icons';
import { RunResult } from './RunResult';
import { StaleBanner } from './StaleBanner';
import { StepLayout } from './StepLayout';

/**
 * Was die Seitenleiste von Schritt 2 zeigt: „Einrichten“ (Wand, Muster, Einstellungen), „Rechnet“ (Einstellungen
 * gesperrt; der Fortschritt steht als Karte über der 3D-Ansicht) oder „Ergebnis“. Mit Lauf klappt „Ändern“ die
 * Einstellungen wieder auf.
 */
export type DecomposeMode = 'setup' | 'running' | 'result';

export function decomposeMode(running: boolean, hasRun: boolean, settingsOpen: boolean): DecomposeMode {
  if (running) return 'running';
  return hasRun && !settingsOpen ? 'result' : 'setup';
}

export function DecomposeStep() {
  const wallId = useAppStore((s) => s.wallId);
  const running = useAppStore(isJobRunning);
  const job = useAppStore((s) => s.job);
  const run = useAppStore((s) => s.run);
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  const start = useAppStore((s) => s.startJob);
  const setStep = useAppStore((s) => s.setStep);
  const { status, blocked, block } = useSteps();
  const params = useAppStore((s) => s.params);
  const problems = useMemo(() => paramProblems(params), [params]);

  const mode = decomposeMode(running, run !== null, settingsOpen);
  const stale = status.decompose === 'veraltet';
  const fresh = status.decompose === 'aktuell';
  const cancelled = job.state?.state === 'cancelled';
  const reason = running
    ? 'Die Rechnung läuft. Abbrechen geht in der Karte über der 3D-Ansicht.'
    : (blocked('decompose') ??
      (wallId === null
        ? 'Erst im Schritt Modell eine Wand wählen.'
        : problems.length
          ? `Erst die Druckeinstellungen korrigieren: ${problems.map((p) => p.label).join(', ')}.`
          : fresh && run
            ? 'Seit dem Lauf ist nichts geändert. Erst Muster oder Einstellungen ändern.'
            : null));
  // Weg zum Schritt, in dem das Fehlende zu erledigen ist (nicht bei laufender Rechnung).
  const reasonGoto = running ? null : (block('decompose')?.target ?? (wallId === null ? 'model' : null));

  const startButton = (label: string, filled: boolean, grow: boolean) => (
    <Button
      size="md"
      variant={filled ? 'filled' : 'default'}
      disabled={reason !== null}
      onClick={() => void start()}
      leftSection={run ? <RefreshIcon size={16} /> : <PlayIcon />}
      style={{ flex: grow ? 1 : '0 0 auto' }}
      data-testid="start-job"
    >
      {label}
    </Button>
  );
  const toSimulation = (filled: boolean) => (
    <Button
      size="md"
      variant={filled ? 'filled' : 'default'}
      disabled={status.simulation === 'fehlt'}
      onClick={() => setStep('simulation')}
      rightSection={<ArrowRightIcon />}
      style={{ flex: 1 }}
      data-testid="to-simulation"
    >
      Weiter zur Simulation
    </Button>
  );

  // Genau eine hervorgehobene Hauptaktion: ohne Lauf „Zerlegen & prüfen“, mit frischem Lauf „Weiter zur
  // Simulation“, mit veraltetem „Neu prüfen“. Beim Einrichten mit frischem Lauf steht „Neu prüfen“ gesperrt da,
  // damit sichtbar ist, wo es nach einer Änderung weitergeht.
  let actions;
  if (mode === 'running') {
    actions = (
      <Button size="md" disabled leftSection={<Loader size={16} color="gray" />} style={{ flex: 1 }} data-testid="start-job">
        Rechnet …
      </Button>
    );
  } else if (!run) {
    actions = startButton('Zerlegen & prüfen', true, true);
  } else if (mode === 'result' && !stale) {
    actions = toSimulation(true);
  } else {
    actions = (
      <>
        {startButton('Neu prüfen', stale, false)}
        {toSimulation(!stale)}
      </>
    );
  }
  const showReason = mode === 'running' || !run || mode === 'setup' || stale;
  const footer = (
    <Stack gap={6} data-testid="start-job-bar">
      {/* Zeile: Knöpfe mit `flex: 1` füllen die Breite (in der Spalte des Stacks würden sie zusammenfallen). */}
      <Group gap="xs" wrap="nowrap">
        {actions}
      </Group>
      {showReason ? <Reason text={reason} testid="start-job-reason" goto={reasonGoto} /> : null}
      {reason === null && run === null ? (
        <Text size="xs" c="dimmed" ta="center" data-testid="start-job-hint">
          Rechnet im Hintergrund und lässt sich abbrechen.
        </Text>
      ) : null}
    </Stack>
  );

  const summary = decomposeSummary({
    running,
    cancelled,
    stage: running ? stageLabel(job.state?.stage ?? null) : null,
    stale,
    direct: run?.basis.direct === true,
    blocked: reason,
    failed: !running && job.error !== null,
    parts: run?.summary.parts ?? null,
  });

  const back =
    mode === 'setup' && run ? (
      <Button variant="subtle" size="compact-sm" leftSection={<ArrowLeftIcon />} onClick={() => setSettingsOpen(false)} data-testid="run-settings-close" style={{ alignSelf: 'flex-start' }}>
        Zurück zum Ergebnis
      </Button>
    ) : undefined;

  return (
    <StepLayout testid="step-decompose-panel" title="Zerlegen & prüfen" status={summary} top={back} footer={footer} scrollKey={mode}>
      {/* Fehler der letzten Rechnung zuerst: Wer über „Details“ hierher kommt, sieht ihn ohne Scrollen. */}
      {job.error && !running ? (
        <ErrorNote
          message={job.error}
          detail={job.errorDetail}
          testid="job-error"
          retry={reason !== null ? undefined : { label: 'Erneut starten', onClick: () => void start() }}
        />
      ) : null}
      {cancelled && !job.error ? (
        <Alert color="gray" variant="light" icon={<InfoIcon size={18} />} data-testid="job-cancelled">
          <Text size="sm">Die Rechnung wurde abgebrochen. {run ? 'Das Ergebnis unten stammt vom letzten fertigen Lauf.' : 'Einstellungen prüfen und neu starten.'}</Text>
        </Alert>
      ) : null}
      {mode !== 'running' ? <StaleBanner /> : null}
      {mode === 'running' ? <SettingsLocked /> : mode === 'result' && run ? <RunResult run={run} stale={stale} /> : <SettingsEditor />}
    </StepLayout>
  );
}
