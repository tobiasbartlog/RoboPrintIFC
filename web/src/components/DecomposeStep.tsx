import { Badge, Button, Group, Paper, Progress, Stack, Text } from '@mantine/core';
import { useMemo } from 'react';
import { clock, linkLabel, obstacleLabel } from '../player/labels';
import { paramProblems } from '../state/paramChecks';
import { groupOf, groupParts } from '../state/partGroups';
import { isJobRunning } from '../state/store';
import { useAppStore, useSteps } from '../state/storeContext';
import { ErrorNote, Reason } from './common';
import { GroupMembers } from './GroupMembers';
import { ModuleProgress, ModuleRaster, RunStats } from './ModuleRaster';
import { LayerPreview } from './LayerPreview';
import { ParamsPanel } from './ParamsPanel';
import { PartPatternStats } from './PartPatternStats';
import { PatternChoice } from './PatternChoice';
import { stageLabel } from '../state/moduleView';
import { decomposeSummary } from '../state/stepSummary';
import { ArrowRightIcon, PlayIcon } from './icons';
import { StaleBanner } from './StaleBanner';
import { StepLayout } from './StepLayout';

const num = (n: number) => n.toLocaleString('de-DE');

export function DecomposeStep() {
  const wallId = useAppStore((s) => s.wallId);
  const wallName = useAppStore((s) => s.project?.walls.find((w) => w.wall_id === s.wallId)?.name ?? null);
  const running = useAppStore(isJobRunning);
  const job = useAppStore((s) => s.job);
  const run = useAppStore((s) => s.run);
  const start = useAppStore((s) => s.startJob);
  const cancel = useAppStore((s) => s.cancelJob);
  const setStep = useAppStore((s) => s.setStep);
  const partId = useAppStore((s) => s.partId);
  const selectPart = useAppStore((s) => s.selectPart);
  const { status, blocked, block } = useSteps();
  const params = useAppStore((s) => s.params);
  const problems = useMemo(() => paramProblems(params), [params]);
  const parts = run?.summary.parts;
  const groups = useMemo(() => groupParts(parts ?? []), [parts]);
  const shownRep = groupOf(groups, partId)?.rep.part_id ?? null;

  const stale = status.decompose === 'veraltet';
  const reason = running
    ? 'Die Rechnung läuft bereits.'
    : (blocked('decompose') ??
      (wallId === null
        ? 'Erst im Schritt Modell eine Wand wählen.'
        : problems.length
          ? `Erst die Druckeinstellungen korrigieren: ${problems.map((p) => p.label).join(', ')}.`
          : null));
  // Weg zum Schritt, in dem das Fehlende zu erledigen ist (nicht bei laufender Rechnung).
  const reasonGoto = running ? null : (block('decompose')?.target ?? (wallId === null ? 'model' : null));
  const pct = Math.round((job.state?.progress ?? 0) * 100);
  const hasFreshRun = status.decompose === 'aktuell';
  const cancelled = job.state?.state === 'cancelled';

  // Mit Lauf: „Neu prüfen“ neben „Weiter zur Simulation“; hervorgehoben ist, was als Nächstes dran ist.
  const footer = (
    <Stack gap={6} data-testid="start-job-bar">
      <Group gap="xs">
        <Button
          size="md"
          variant={hasFreshRun ? 'default' : 'filled'}
          disabled={reason !== null}
          onClick={() => void start()}
          leftSection={run ? undefined : <PlayIcon />}
          style={{ flex: run ? '0 0 auto' : 1 }}
          data-testid="start-job"
        >
          {run ? 'Neu prüfen' : 'Zerlegen & prüfen'}
        </Button>
        {run ? (
          <Button
            size="md"
            variant={hasFreshRun ? 'filled' : 'default'}
            disabled={status.simulation === 'fehlt'}
            onClick={() => setStep('simulation')}
            rightSection={<ArrowRightIcon />}
            style={{ flex: 1 }}
            data-testid="to-simulation"
          >
            Weiter zur Simulation
          </Button>
        ) : null}
      </Group>
      <Reason text={reason} testid="start-job-reason" goto={reasonGoto} />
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

  return (
    <StepLayout testid="step-decompose-panel" title="Zerlegen & prüfen" status={summary} footer={footer}>
      {/* Fehler der letzten Rechnung zuerst: Wer über „Details“ hierher kommt, sieht ihn ohne Scrollen. */}
      {job.error ? (
        <ErrorNote
          message={job.error}
          detail={job.errorDetail}
          testid="job-error"
          retry={running || reason !== null ? undefined : { label: 'Erneut starten', onClick: () => void start() }}
        />
      ) : null}
      <Text size="sm" data-testid="decompose-wall">
        Wand: {wallName ?? (run?.basis.direct ? 'keine (Lauf direkt geöffnet)' : 'noch keine gewählt')}
      </Text>
      <PatternChoice />
      <ParamsPanel />

      {job.state && (running || cancelled) ? (
        <Paper withBorder p="sm" data-testid="job-progress" data-state={job.state.state}>
          <Group justify="space-between">
            <Text size="sm" fw={600} data-testid="job-stage">
              {cancelled ? 'Abgebrochen' : stageLabel(job.state.stage)}
            </Text>
            <Text size="sm" data-testid="job-percent">
              {pct} %
            </Text>
          </Group>
          <Progress value={pct} my="xs" animated={running} />
          {running ? <ModuleProgress stage={job.state.stage} message={job.state.message} /> : null}
          {job.state.message ? (
            <Text size="xs" c="dimmed" data-testid="job-message">
              {job.state.message}
            </Text>
          ) : null}
          {running ? (
            <Button variant="default" size="compact-sm" mt="xs" onClick={() => void cancel()} disabled={!job.jobId} data-testid="job-cancel">
              Abbrechen
            </Button>
          ) : null}
        </Paper>
      ) : null}

      <StaleBanner />

      {run ? (
        <Stack gap="xs" data-testid="part-list" data-stale={stale}>
          <Group justify="space-between">
            <Text fw={600}>
              Teile ({run.summary.parts.length}
              {groups.length < run.summary.parts.length ? `, ${groups.length} Geometrien` : ''})
            </Text>
            <Text size="xs" c="dimmed" data-testid="samples-count">
              {num(Object.values(run.trajectory).reduce((a, t) => a + t.n, 0))} Bahnpunkte geprüft
            </Text>
          </Group>
          <RunStats run={run} />
          <ModuleRaster run={run} stale={stale} partId={partId} onSelect={selectPart} />
          {groups.map((g) => {
            const p = g.rep;
            const shown = shownRep === p.part_id;
            const art = run.parts[p.part_id];
            const ok = p.status === 'machbar';
            const color = stale ? 'gray' : ok ? 'green' : 'red';
            const tr = run.trajectory[p.part_id];
            return (
              <Paper key={p.part_id} withBorder p="xs" data-testid={`part-row-${p.part_id}`}>
                <Group justify="space-between">
                  <Group gap="xs">
                    <Text size="sm" fw={500}>
                      {p.part_id}
                    </Text>
                    <Button
                      size="compact-xs"
                      variant={shown ? 'light' : 'subtle'}
                      onClick={() => selectPart(p.part_id)}
                      data-testid={`part-view-${p.part_id}`}
                    >
                      {shown ? 'in 3D gezeigt' : 'in 3D zeigen'}
                    </Button>
                  </Group>
                  <Badge color={color} variant={stale ? 'outline' : 'filled'} data-testid={`part-status-${p.part_id}`}>
                    {p.status}
                  </Badge>
                </Group>
                {g.members.length > 1 ? (
                  <GroupMembers group={g} partId={partId} onSelect={selectPart} testid={`part-group-${p.part_id}`} />
                ) : null}
                <Text size="xs" c="dimmed" data-testid={`part-dmin-${p.part_id}`}>
                  kleinster Abstand: {p.d_min_mm === null ? 'unbekannt' : `${p.d_min_mm.toLocaleString('de-DE', { maximumFractionDigits: 1 })} mm`}
                  {art ? ` · ${art.n_layers} Schichten` : ''}
                </Text>
                {tr ? (
                  <Text size="xs" c="dimmed" data-testid={`part-samples-${p.part_id}`}>
                    {num(tr.n)} Bahnpunkte: {num(tr.n_ok)} frei, {num(tr.n_warn)} unter Sollabstand, {num(tr.n_collision)} Kollision,{' '}
                    {num(tr.n_unreachable)} unerreichbar
                  </Text>
                ) : null}
                {shown ? (
                  <Stack gap="xs" mt={4} data-testid={`part-pattern-${p.part_id}`}>
                    <PartPatternStats partId={p.part_id} />
                    <LayerPreview partId={p.part_id} />
                  </Stack>
                ) : null}
                {!ok && art?.cause ? (
                  <Stack gap={0} data-testid={`part-cause-${p.part_id}`}>
                    <Text size="xs" c="red">
                      {art.cause.link && art.cause.obstacle
                        ? `Erstes Problem bei ${clock(art.cause.t_s)} min: ${linkLabel(art.cause.link)} ↔ ${obstacleLabel(art.cause.obstacle)} zu nah. In der Simulation ansehen, dann Parameter oder Wand ändern.`
                        : art.cause.message}
                    </Text>
                    <details>
                      <summary style={{ cursor: 'pointer' }}>
                        <Text span size="xs" c="dimmed">
                          Details
                        </Text>
                      </summary>
                      <Text size="xs" c="dimmed" ff="monospace">
                        {art.cause.message}
                      </Text>
                    </details>
                  </Stack>
                ) : null}
              </Paper>
            );
          })}
        </Stack>
      ) : null}
    </StepLayout>
  );
}
