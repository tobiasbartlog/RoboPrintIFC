import { Badge, Button, Stack, Text, UnstyledButton } from '@mantine/core';
import { useMemo } from 'react';
import { PlayerPanel } from '../player/PlayerPanel';
import { groupOf, groupParts } from '../state/partGroups';
import { useAppStore, useSteps } from '../state/storeContext';
import { ErrorNote, StaleBanner } from './common';
import { simulationSummary } from '../state/stepSummary';
import { GroupMembers } from './GroupMembers';
import { ArrowRightIcon } from './icons';
import { StepLayout } from './StepLayout';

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

  return (
    <StepLayout testid="step-simulation-panel" title="Simulation" status={summary} footer={footer}>
      <StaleBanner show={stale} />
      {runError ? <ErrorNote message={runError} detail={runErrorDetail} testid="run-error" /> : null}
      {direct ? (
        <Text size="sm" data-testid="direct-run">
          Gespeicherter Lauf {run?.runId} ({run?.summary.scenario_id}), direkt geöffnet.
        </Text>
      ) : null}
      <Text size="sm" c="dimmed">
        Modul wählen und abspielen. Der Arm steht am Doosantisch, das Modul wächst Schicht für Schicht. Rot heißt
        Kollision, Gelb Abstand unter dem Sollwert.
      </Text>
      {parts && groups.length < parts.length ? (
        <Text size="sm" c="dimmed" data-testid="sim-group-note">
          {parts.length} Module, {groups.length} verschiedene Geometrien. Module gleicher Geometrie haben dieselbe Bahn
          und dasselbe Prüfergebnis und sind hier zusammengefasst.
        </Text>
      ) : null}
      <Stack gap="xs" data-testid="sim-part-select">
        {groups.map((g) => {
          const id = g.rep.part_id;
          const selected = rep === id;
          return (
            <GroupMembers key={id} group={g} partId={partId} onSelect={selectPart} testid={`sim-group-${id}`}>
              <UnstyledButton onClick={() => selectPart(id)} data-testid={`sim-part-${id}`} data-selected={selected}>
                <Badge
                  size="lg"
                  tt="none"
                  variant={selected ? 'filled' : 'outline'}
                  color={stale ? 'gray' : g.rep.status === 'machbar' ? 'green' : 'red'}
                >
                  {id}
                </Badge>
              </UnstyledButton>
            </GroupMembers>
          );
        })}
      </Stack>
      <Text size="sm" data-testid="sim-selected">
        Ausgewähltes Teil: {partId ?? 'keines'}
        {partId !== null && rep !== null && rep !== partId ? ` (gleiche Geometrie wie ${rep})` : ''}
      </Text>
      <PlayerPanel />
    </StepLayout>
  );
}
