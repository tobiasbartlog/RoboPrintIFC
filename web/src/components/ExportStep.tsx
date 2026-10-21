import { Alert, Badge, Box, Button, Code, Group, List, Paper, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { exportSummary } from '../state/stepSummary';
import { useAppStore, useSteps } from '../state/storeContext';
import { CopyButton, EmptyState, ErrorNote, GotoStep } from './common';
import { StaleBanner } from './StaleBanner';
import { ExportAll, type Dialect } from './ExportAll';
import { CheckIcon, CubeIcon } from './icons';
import { PointsExport } from './PointsExport';
import { saveText } from './saveFile';
import { StepLayout } from './StepLayout';
import { useFlash } from './timing';

/** Lädt die DRL-Datei über den ApiPort des Stores (ein Pfad für Anzeige und Download). */
export function ExportStep() {
  const run = useAppStore((s) => s.run);
  const loadRun = useAppStore((s) => s.loadRunFile);
  const { status } = useSteps();
  const stale = status.export === 'veraltet';
  // Hauptaktion ist der Download im gewählten Dialekt (Parameter, Standard v2).
  const dialect: Dialect = useAppStore((s) => (s.params.dialect === 'v3' ? 'v3' : 'v2'));
  const [preview, setPreview] = useState<{ key: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  // Letzte Aktion (Vorschau oder Download), damit „Erneut versuchen“ genau sie wiederholt.
  const [lastAction, setLastAction] = useState<(() => void) | null>(null);
  // Bestätigung am Knopf: „gespeichert“ für 2 s
  const saved = useFlash();

  async function fetchDrl(partId: string, d: Dialect): Promise<string | null> {
    if (!run) return null;
    setError(null);
    try {
      return await loadRun(`parts/${partId}/program.${d}.drl`);
    } catch (e) {
      setError(`Das ${d.toUpperCase()}-Programm für ${partId} konnte nicht geladen werden. Erneut versuchen.`);
      setDetail(e instanceof Error ? e.message : String(e));
      return null;
    }
  }

  async function show(partId: string, d: Dialect) {
    setLastAction(() => () => void show(partId, d));
    const text = await fetchDrl(partId, d);
    if (text !== null) setPreview({ key: `${partId}-${d}`, text });
  }
  async function save(partId: string, d: Dialect) {
    setLastAction(() => () => void save(partId, d));
    const text = await fetchDrl(partId, d);
    if (text === null) return;
    saveText(`${run?.summary.scenario_id ?? 'lauf'}_${partId}.${d}.drl`, text);
    saved.flash(`${partId}-${d}`);
  }

  const headerLines = preview?.text.split('\n').filter((l) => l.startsWith('#')) ?? [];

  if (!run) {
    return (
      <StepLayout testid="step-export-panel" title="Export" status={exportSummary(null, false)}>
        <EmptyState
          icon={<CubeIcon size={26} />}
          title="Noch keine Programme"
          text="Die DRL-Programme entstehen beim Zerlegen und Prüfen, je Modul eines."
          action={<GotoStep step="decompose" button testid="export-empty-goto" />}
          testid="export-empty"
        />
      </StepLayout>
    );
  }

  return (
    <StepLayout
      testid="step-export-panel"
      title="Export"
      status={exportSummary(run?.summary.parts ?? null, stale)}
      footer={<ExportAll dialect={dialect} />}
    >
      <StaleBanner />
      <Alert color="orange" title="Vor dem ersten Druck" data-testid="export-dry-run-note">
        Trockenlauf mit reduzierter Geschwindigkeit vor dem ersten Druck.
      </Alert>

      <Text size="sm" c="dimmed">
        Je Modul ein DRL-Programm für den Doosan M1013. Gewählter Dialekt: {dialect} ({dialect === 'v2' ? 'Firmware 2.x' : 'Firmware 3.x'});
        der Dialekt lässt sich unter „Zerlegen & prüfen“ → Druckeinstellungen → Steuerung & Export ändern.
      </Text>
      <Stack gap="xs" data-testid="export-parts">
        {run?.summary.parts.map((p) => {
          const ok = p.status === 'machbar';
          return (
            <Paper key={p.part_id} withBorder p="xs" data-testid={`export-part-${p.part_id}`}>
              <Group justify="space-between" mb={4}>
                <Text size="sm" fw={500}>
                  {p.part_id}
                </Text>
                <Badge color={stale ? 'gray' : ok ? 'green' : 'red'} variant={stale ? 'outline' : 'filled'}>
                  {p.status}
                </Badge>
              </Group>
              {!ok ? (
                <Text size="xs" c="red" data-testid={`export-warning-${p.part_id}`}>
                  Dieses Teil ist nicht machbar. Das Programm nicht drucken, sondern erst die Ursache beheben.
                </Text>
              ) : null}
              <Group gap="xs">
                {(['v2', 'v3'] as const).map((d) => {
                  const done = saved.active === `${p.part_id}-${d}`;
                  return (
                    <Group key={d} gap={4}>
                      <Button
                        size="compact-sm"
                        variant={done ? 'light' : ok && d === dialect ? 'filled' : 'default'}
                        color={done ? 'green' : undefined}
                        leftSection={done ? <CheckIcon size={12} /> : undefined}
                        onClick={() => void save(p.part_id, d)}
                        data-testid={`download-${p.part_id}-${d}`}
                        data-saved={done}
                      >
                        {done ? `DRL ${d} gespeichert` : `DRL ${d} herunterladen`}
                      </Button>
                      <Button size="compact-sm" variant="subtle" onClick={() => void show(p.part_id, d)} data-testid={`view-${p.part_id}-${d}`}>
                        Vorschau
                      </Button>
                    </Group>
                  );
                })}
              </Group>
            </Paper>
          );
        })}
      </Stack>
      {error ? <ErrorNote message={error} detail={detail} testid="export-error" retry={lastAction ? { onClick: lastAction } : undefined} /> : null}

      {preview ? (
        <Stack gap={4}>
          <Group justify="space-between" wrap="nowrap">
            <Text size="sm" fw={600}>
              Vorschau {preview.key.replace(/-(v\d)$/, ' (Dialekt $1)')}
            </Text>
            <CopyButton text={preview.text} testid="drl-copy" />
          </Group>
          {/* Eigener Scrollkasten in beide Richtungen; das Seitenpanel läuft nicht seitlich über. */}
          <Box style={{ maxHeight: 240, overflow: 'auto', maxWidth: '100%' }}>
            <Code block data-testid="drl-preview" style={{ whiteSpace: 'pre', width: 'max-content', minWidth: '100%' }}>
              {preview.text}
            </Code>
          </Box>
          <Text size="xs" c="dimmed" data-testid="drl-header-count">
            Kopfkommentar: {headerLines.length} Zeilen
          </Text>
        </Stack>
      ) : null}

      <PointsExport />

      <Stack gap={4} data-testid="export-assumptions">
        <Text size="sm" fw={600}>
          Annahmen in diesem Lauf
        </Text>
        <List size="xs" spacing={2}>
          {run?.summary.assumptions.map((a, i) => (
            <List.Item key={i}>{a}</List.Item>
          ))}
        </List>
      </Stack>
    </StepLayout>
  );
}
