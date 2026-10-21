import { Badge, Button, FileButton, Group, Loader, Paper, Radio, Stack, Text, UnstyledButton } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { WallEntry } from '../contracts';
import { modelSummary, wallReasonText } from '../state/stepSummary';
import { useAppStore, useSteps } from '../state/storeContext';
import { ErrorNote, Reason } from './common';
import { ArrowRightIcon, CheckIcon, XIcon } from './icons';
import { StepLayout } from './StepLayout';

function dims(w: WallEntry): string {
  const n = (v: number) => Math.round(v).toLocaleString('de-DE');
  return `${n(w.length_mm)} × ${n(w.height_mm)} × ${n(w.thickness_mm)} mm`;
}

export function ModelStep() {
  const examples = useAppStore((s) => s.examples);
  const loadExamples = useAppStore((s) => s.loadExamples);
  const openExample = useAppStore((s) => s.openExample);
  const openFile = useAppStore((s) => s.openFile);
  const busy = useAppStore((s) => s.projectBusy);
  const error = useAppStore((s) => s.projectError);
  const detail = useAppStore((s) => s.projectErrorDetail);
  const project = useAppStore((s) => s.project);
  const wallId = useAppStore((s) => s.wallId);
  const selectWall = useAppStore((s) => s.selectWall);
  const setStep = useAppStore((s) => s.setStep);
  const { blocked } = useSteps();
  // Nach dem Öffnen klappt die Beispielliste ein, damit „Weiter“ ohne Scrollen sichtbar bleibt.
  const [pickOpen, setPickOpen] = useState(false);
  const showPicker = project === null || pickOpen;

  useEffect(() => {
    void loadExamples();
  }, [loadExamples]);

  const next = blocked('decompose');
  const wallName = project?.walls.find((w) => w.wall_id === wallId)?.name ?? null;
  const footer = (
    <Stack gap={6}>
      {wallName ? (
        <Text size="sm" c="dimmed" data-testid="model-selected">
          Gewählt:{' '}
          <Text span fw={700} c="var(--mantine-color-text)">
            {wallName}
          </Text>
        </Text>
      ) : null}
      <Button size="md" disabled={next !== null} onClick={() => setStep('decompose')} rightSection={<ArrowRightIcon />} data-testid="to-decompose">
        Weiter zu Zerlegen & prüfen
      </Button>
      <Reason text={next} testid="to-decompose-reason" />
    </Stack>
  );
  return (
    <StepLayout testid="step-model-panel" title="Modell" status={busy ? 'Modell wird geladen …' : modelSummary(project, wallId)} footer={footer}>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm" fw={600}>
            Beispiel öffnen oder IFC-Datei hochladen
          </Text>
          {project !== null ? (
            <Button size="compact-xs" variant="subtle" onClick={() => setPickOpen((o) => !o)} data-testid="examples-toggle">
              {pickOpen ? 'einklappen' : 'ändern'}
            </Button>
          ) : null}
        </Group>
        {showPicker && examples.map((ex) => (
          <UnstyledButton
            key={ex.id}
            disabled={busy}
            onClick={() => {
              setPickOpen(false);
              void openExample(ex.path);
            }}
            data-testid={`example-${ex.id}`}
            style={{ opacity: busy ? 0.6 : 1 }}
          >
            {/* Mehrzeilig statt abgeschnitten: Name und Beschreibung umbrechen im schmalen Panel. */}
            <Paper withBorder p="xs" px="sm">
              <Text size="sm" fw={600}>
                {ex.name}
              </Text>
              {ex.description ? (
                <Text size="xs" c="dimmed" lineClamp={1} title={ex.description}>
                  {ex.description}
                </Text>
              ) : null}
            </Paper>
          </UnstyledButton>
        ))}
        {showPicker ? (
          <FileButton accept=".ifc" onChange={(f) => {
              setPickOpen(false);
              if (f) void openFile(f);
            }}>
            {(props) => (
              <Button {...props} variant="light" disabled={busy} data-testid="upload-ifc">
                Eigene IFC-Datei hochladen
              </Button>
            )}
          </FileButton>
        ) : null}
        {busy ? <Loader size="sm" data-testid="project-loading" /> : null}
        {error ? <ErrorNote message={error} detail={detail} testid="project-error" /> : null}
      </Stack>

      {project ? (
        <Stack gap="xs" data-testid="wall-list">
          <Group justify="space-between">
            <Text size="sm" fw={600} data-testid="project-name">
              {project.name}
            </Text>
            <Text size="xs" c="dimmed">
              {project.walls.length} Wände
            </Text>
          </Group>
          <Radio.Group value={wallId ?? ''} onChange={selectWall}>
            <Stack gap="xs">
              {project.walls.map((w) => {
                const reason = wallReasonText(w);
                const selected = w.wall_id === wallId;
                return (
                <Paper
                  key={w.wall_id}
                  withBorder
                  p="xs"
                  data-testid={`wall-row-${w.wall_id}`}
                  data-eligible={w.eligible}
                  data-selected={selected}
                  style={selected ? { borderColor: 'var(--mantine-primary-color-filled)', boxShadow: 'inset 0 0 0 1px var(--mantine-primary-color-filled)' } : undefined}
                >
                  <Radio
                    value={w.wall_id}
                    disabled={!w.eligible}
                    data-testid={`wall-select-${w.wall_id}`}
                    label={
                      <Stack gap={2}>
                        <Text size="sm" fw={500}>
                          {w.name}
                        </Text>
                        <Group gap="xs">
                        <Text size="xs" c="dimmed" data-testid={`wall-dims-${w.wall_id}`}>
                          L × H × D {dims(w)}
                        </Text>
                        <Badge
                          size="sm"
                          color={w.eligible ? 'green' : 'red'}
                          variant="light"
                          leftSection={w.eligible ? <CheckIcon size={12} /> : <XIcon size={12} />}
                          data-testid={`wall-eligible-${w.wall_id}`}
                        >
                          {w.eligible ? 'geeignet' : 'ungeeignet'}
                        </Badge>
                        </Group>
                      </Stack>
                    }
                  />
                  {reason ? (
                    <Text size="xs" c={w.eligible ? 'dimmed' : 'red'} mt={4} data-testid={`wall-reason-${w.wall_id}`}>
                      {reason}
                    </Text>
                  ) : null}
                </Paper>
                );
              })}
            </Stack>
          </Radio.Group>
        </Stack>
      ) : null}
    </StepLayout>
  );
}
