import { Box, Button, Group, Loader, Paper, Progress, Stack, Text, Title } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { aboutDuration, estimate, stageDuration, stageRows, type StageRow } from '../state/jobTiming';
import { formatDuration } from '../state/moduleView';
import { isJobRunning } from '../state/store';
import { useAppStore } from '../state/storeContext';
import { CancelAsk } from './CancelAsk';
import { ErrorNote } from './common';
import { CheckIcon } from './icons';
import { ModuleProgress } from './ModuleRaster';
import { useDelayedFlag, useNow } from './timing';

function StageMark({ state }: { state: StageRow['state'] }) {
  const box = { width: 22, height: 22, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0 } as const;
  if (state === 'done') {
    return (
      <Box style={{ ...box, background: 'var(--mantine-color-green-9)', color: 'var(--mantine-color-white)' }}>
        <CheckIcon size={13} />
      </Box>
    );
  }
  if (state === 'active') {
    return (
      <Box style={box}>
        <Loader size={18} />
      </Box>
    );
  }
  return <Box style={{ ...box, border: '2px solid var(--mantine-color-default-border)' }} />;
}

function stageDetail(r: StageRow): string | null {
  if (r.state === 'pending') return null;
  if (r.state === 'active') {
    // Ganze Sekunden wie „läuft seit …“ im Kopf der Karte; Zehntel nur bei erledigten kurzen Stufen.
    return [r.note, r.durationS === null ? null : `seit ${formatDuration(r.durationS)}`].filter(Boolean).join(' · ') || null;
  }
  const time = r.durationS === null ? null : stageDuration(r.durationS);
  return [time ?? 'erledigt', r.note].filter(Boolean).join(' · ');
}

/** Stufenliste: erledigt mit Haken und Dauer, die laufende mit Kreisel und Stand, danach wartend. */
function StageList({ rows }: { rows: StageRow[] }) {
  return (
    <Box component="ol" aria-label="Stufen" m={0} p={0} style={{ listStyle: 'none', flex: '1 1 240px', minWidth: 0 }} data-testid="job-stages">
      {rows.map((r, i) => {
        const detail = stageDetail(r);
        return (
          <Box
            component="li"
            key={r.stage}
            aria-current={r.state === 'active' ? 'step' : undefined}
            data-testid={`job-stage-${r.stage}`}
            data-state={r.state}
            style={{ display: 'flex', gap: 10, paddingBottom: i === rows.length - 1 ? 0 : 10, position: 'relative' }}
          >
            <StageMark state={r.state} />
            <Box style={{ minWidth: 0 }}>
              <Text size="sm" fw={r.state === 'active' ? 700 : 500} c={r.state === 'pending' ? 'dimmed' : undefined} data-testid={r.state === 'active' ? 'job-stage' : undefined}>
                {r.label}
              </Text>
              {detail ? (
                <Text size="xs" c="dimmed" data-testid={r.state === 'active' ? 'job-message' : undefined} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {detail}
                </Text>
              ) : null}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/**
 * Abbrechen mit Rückfrage: Ein Klick fragt nach, erst „Ja, abbrechen“ bricht ab. Solange der Kern das Abbrechen
 * nicht bestätigt hat, steht „Wird abgebrochen …“; scheitert die Anfrage, kommt der Knopf zurück (mit Fokus), und
 * die Karte zeigt den Fehler. Nach „Weiterrechnen“ oder Escape geht der Fokus zurück auf den Knopf.
 */
function CancelControl({ canCancel }: { canCancel: boolean }) {
  const cancel = useAppStore((s) => s.cancelJob);
  const jobId = useAppStore((s) => s.job.jobId);
  const cancelling = useAppStore((s) => s.job.cancelling);
  const [ask, setAsk] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  // Neuer Job: Die Rückfrage gilt nicht mehr.
  useEffect(() => setAsk(false), [jobId]);
  useEffect(() => {
    if (ask || cancelling || !refocus.current) return;
    refocus.current = false;
    button.current?.focus();
  }, [ask, cancelling]);

  if (cancelling) {
    return (
      <Group gap="xs" data-testid="job-cancelling">
        <Loader size={16} color="red" />
        <Text size="sm">Wird abgebrochen …</Text>
      </Group>
    );
  }
  if (ask) {
    return (
      <CancelAsk
        testid="job-cancel"
        onKeep={() => {
          refocus.current = true;
          setAsk(false);
        }}
        onConfirm={() => {
          refocus.current = true;
          setAsk(false);
          void cancel();
        }}
      />
    );
  }
  return (
    <Button ref={button} variant="outline" color="red" size="sm" onClick={() => setAsk(true)} disabled={!canCancel} data-testid="job-cancel">
      Rechnung abbrechen
    </Button>
  );
}

function Card() {
  const job = useAppStore((s) => s.job);
  const cancel = useAppStore((s) => s.cancelJob);
  const wallName = useAppStore((s) => s.project?.walls.find((w) => w.wall_id === s.wallId)?.name ?? s.wallId);
  const now = useNow(1000);
  const st = job.state;
  if (!st) return null;
  const pct = Math.round(st.progress * 100);
  const tl = job.timeline;
  const rows = tl ? stageRows(tl, now) : [];
  const est = tl ? estimate(tl, st.progress, now) : null;
  const queued = st.state === 'queued' || rows.every((r) => r.state === 'pending');
  const time = est
    ? `läuft seit ${formatDuration(est.elapsedS)} · ${est.remainingS === null ? 'Restzeit wird geschätzt …' : `noch etwa ${aboutDuration(est.remainingS)}`}`
    : null;
  return (
    <Paper
      component="section"
      aria-labelledby="job-progress-title"
      withBorder
      shadow="xl"
      radius="lg"
      p="lg"
      w="100%"
      maw={660}
      data-testid="job-progress"
      data-state={st.state}
      style={{ pointerEvents: 'auto' }}
    >
      <Stack gap="md">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
          <Stack gap={2} style={{ minWidth: 0 }}>
            <Title order={2} size="h4" id="job-progress-title">
              {wallName ? `Wand ${wallName} wird zerlegt und geprüft` : 'Zerlegen & prüfen läuft'}
            </Title>
            <Text size="sm" c="dimmed" data-testid="job-time" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {queued ? 'Wartet auf den Start …' : time}
            </Text>
          </Stack>
          <Text fz={28} fw={700} lh={1} data-testid="job-percent" style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
            {pct} %
          </Text>
        </Group>
        <Progress value={Math.max(pct, 2)} size="md" striped animated aria-label="Fortschritt gesamt" />
        <Group align="flex-start" gap="xl" wrap="wrap">
          <StageList rows={rows} />
          {/* Raster erst, wenn der Kern „Teil i/n“ meldet (Planen); bei IFC-Wänden plant schon die Zerlegung. */}
          <Box component="figure" m={0} style={{ flex: '0 1 auto' }}>
            <ModuleProgress stage={st.stage} message={st.message} caption="Module, live" />
          </Box>
        </Group>
        {job.cancelError ? (
          <ErrorNote
            message={job.cancelError}
            detail={job.cancelErrorDetail}
            testid="job-cancel-error"
            retry={{ label: 'Erneut abbrechen', onClick: () => void cancel() }}
          />
        ) : null}
        <Group justify="space-between" align="center" gap="sm" pt="sm" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          <Text size="xs" c="dimmed" style={{ flex: '1 1 200px' }}>
            Andere Schritte bleiben bedienbar; die Kopfzeile zeigt den Fortschritt weiter an.
          </Text>
          <CancelControl canCancel={job.jobId !== null} />
        </Group>
      </Stack>
    </Paper>
  );
}

/**
 * „Rechnet“: Fortschrittskarte mitten über der 3D-Ansicht (gedämpft) in „Zerlegen & prüfen“. Erscheint erst nach
 * 0,3 s; Stufen mit Dauer, Gesamtfortschritt, Lauf- und Restzeit, Modulraster und Abbrechen mit Rückfrage.
 */
export function JobProgressCard() {
  const step = useAppStore((s) => s.step);
  const running = useAppStore(isJobRunning);
  const show = useDelayedFlag(running && step === 'decompose');
  if (!show) return null;
  return (
    <Box
      aria-busy
      data-testid="job-progress-layer"
      style={{
        position: 'absolute',
        inset: 0,
        // über den Beschriftungen der 3D-Ansicht (drei-`Html`, z-Bereich bis 5)
        zIndex: 20,
        display: 'grid',
        placeItems: 'center',
        padding: 'var(--mantine-spacing-md)',
        pointerEvents: 'none',
        background: 'color-mix(in srgb, var(--mantine-color-body) 62%, transparent)',
        backdropFilter: 'grayscale(1)',
      }}
    >
      <Card />
    </Box>
  );
}
