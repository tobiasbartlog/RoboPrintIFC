import { Button, Text } from '@mantine/core';
import { useMemo } from 'react';
import { CollisionList, UnreachableList, WarnList } from '../player/CollisionList';
import { PlayerReadout } from '../player/PlayerReadout';
import { useLayerCount, useShownTrajectory } from '../player/usePlayer';
import { groupOf, groupParts } from '../state/partGroups';
import { simulationSummary } from '../state/stepSummary';
import { useAppStore, useSteps } from '../state/storeContext';
import { EmptyState, ErrorNote, GotoStep } from './common';
import { ArrowRightIcon, CubeIcon } from './icons';
import { ModuleChips } from './ModuleChips';
import { StaleBanner } from './StaleBanner';
import { StepLayout } from './StepLayout';

/** Befunde des gezeigten Moduls: „Bei t“, Kollisionen, unter dem Sollabstand, unerreichbar. */
function Findings() {
  const tr = useShownTrajectory();
  const layers = useLayerCount(tr);
  const selectCollision = useAppStore((s) => s.selectCollision);
  const inspectAt = useAppStore((s) => s.inspectAt);
  if (!tr) return null;
  return (
    <>
      <PlayerReadout trajectory={tr} layers={layers} />
      <CollisionList trajectory={tr} layers={layers} onSelect={selectCollision} />
      <WarnList trajectory={tr} layers={layers} onSelect={inspectAt} />
      <UnreachableList trajectory={tr} layers={layers} onSelect={inspectAt} />
    </>
  );
}

/**
 * Schritt 3, Seitenleiste: Modulwahl, Befund zum Zeitpunkt und die Listen der Befunde. Abspielen, Zeit und Spuren
 * stehen im Dock unter der 3D-Ansicht (`PlayerPanel`).
 */
export function SimulationStep() {
  const run = useAppStore((s) => s.run);
  const partId = useAppStore((s) => s.partId);
  const selectPart = useAppStore((s) => s.selectPart);
  const setStep = useAppStore((s) => s.setStep);
  const runError = useAppStore((s) => s.runError);
  const runErrorDetail = useAppStore((s) => s.runErrorDetail);
  const direct = useAppStore((s) => s.run?.basis.direct === true);
  const { status } = useSteps();
  const stale = status.simulation === 'veraltet';
  const parts = run?.summary.parts;
  const groups = useMemo(() => groupParts(parts ?? []), [parts]);
  const group = groupOf(groups, partId);
  const rep = group?.rep.part_id ?? null;
  const summary = simulationSummary(rep, group?.members.length ?? 1, rep ? (run?.trajectory[rep] ?? null) : null);
  const footer = (
    <Button size="md" fullWidth onClick={() => setStep('export')} rightSection={<ArrowRightIcon />} data-testid="to-export">
      Weiter zum Export
    </Button>
  );

  if (!run) {
    // Leerzustand (z. B. Direkteinstieg mit unbekanntem Lauf): was fehlt und wohin es geht.
    return (
      <StepLayout testid="step-simulation-panel" title="Simulation" status="Noch kein Ergebnis.">
        {runError ? <ErrorNote message={runError} detail={runErrorDetail} testid="run-error" /> : null}
        <EmptyState
          icon={<CubeIcon size={26} />}
          title="Noch nichts zum Abspielen"
          text="Die Simulation braucht ein Ergebnis aus „Zerlegen & prüfen“."
          action={<GotoStep step="decompose" button testid="sim-empty-goto" />}
          testid="sim-empty"
        />
      </StepLayout>
    );
  }

  return (
    <StepLayout testid="step-simulation-panel" title="Simulation" status={summary} footer={footer}>
      <StaleBanner />
      {runError ? <ErrorNote message={runError} detail={runErrorDetail} testid="run-error" /> : null}
      {direct ? (
        <Text size="sm" c="dimmed" data-testid="direct-run">
          Gespeicherter Lauf {run.runId} ({run.summary.scenario_id}), direkt geöffnet.
        </Text>
      ) : null}
      <ModuleChips run={run} groups={groups} partId={partId} rep={rep} stale={stale} onSelect={selectPart} />
      <Findings />
    </StepLayout>
  );
}
