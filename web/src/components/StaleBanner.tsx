import { Box, Button, Group, Paper, Stack, Text } from '@mantine/core';
import { usePatternStoreOptional } from '../state/patternContext';
import { canRevert, staleChanges } from '../state/staleDiff';
import { startBlock } from '../state/store';
import { useAppStore, useSteps } from '../state/storeContext';
import { Reason } from './common';
import { RefreshIcon } from './icons';

/** Höchstens so viele Änderungen einzeln, der Rest als „und n weitere“. */
const MAX_SHOWN = 4;

/**
 * Veraltet: nennt, was sich seit der letzten Rechnung geändert hat („Druckgeschwindigkeit 100 → 120 mm/s“), und
 * bietet „Neu prüfen“ und „Änderungen zurücknehmen“ an (stellt Wand, Muster und Einstellungen des Laufs wieder
 * her). In „Zerlegen & prüfen“ steht „Neu prüfen“ schon im Fuß; dort zeigt das Banner nur das Zurücknehmen.
 */
export function StaleBanner() {
  const { status } = useSteps();
  const basis = useAppStore((s) => s.run?.basis ?? null);
  const project = useAppStore((s) => s.project);
  const wallId = useAppStore((s) => s.wallId);
  const params = useAppStore((s) => s.params);
  const pattern = useAppStore((s) => s.patternChoice);
  const step = useAppStore((s) => s.step);
  const startJob = useAppStore((s) => s.startJob);
  const revert = useAppStore((s) => s.revertToRun);
  const setStep = useAppStore((s) => s.setStep);
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen);
  // Dieselbe Vorbedingung wie der Fuß von „Zerlegen & prüfen“ (laufende Rechnung, Wand, ungültige Einstellungen)
  const reason = useAppStore((s) => startBlock(s)?.text ?? null);
  const goto = useAppStore((s) => startBlock(s)?.goto ?? null);
  const toSettings = useAppStore((s) => startBlock(s)?.settings === true);
  const catalog = usePatternStoreOptional((s) => s.catalog, null);
  if (status.decompose !== 'veraltet' || !basis) return null;

  const projectId = project?.project_id ?? null;
  const changes = staleChanges(
    basis,
    { projectId, wallId, params, pattern },
    { wallName: (id) => project?.walls.find((w) => w.wall_id === id)?.name ?? null, catalog },
  );
  const shown = changes.slice(0, MAX_SHOWN);
  const more = changes.length - shown.length;
  const revertable = canRevert(basis, projectId);
  const recheck = step !== 'decompose';

  return (
    <Paper
      role="status"
      p="sm"
      data-testid="stale-banner"
      style={{ background: 'var(--mantine-color-orange-light)', border: '1px solid color-mix(in srgb, var(--mantine-color-orange-filled) 40%, transparent)' }}
    >
      <Group wrap="nowrap" align="flex-start" gap="sm">
        <Box c="var(--mantine-color-orange-text)" mt={1}>
          <RefreshIcon size={20} />
        </Box>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" fw={700} c="var(--mantine-color-orange-text)">
            Ergebnis gehört zu alten Einstellungen
          </Text>
          {shown.length ? (
            <Stack gap={2} data-testid="stale-changes">
              {shown.map((c) => (
                <Text size="sm" key={c.key} data-testid={`stale-change-${c.key}`} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {c.text}
                </Text>
              ))}
              {more > 0 ? (
                <Text size="sm" c="dimmed">
                  und {more} weitere
                </Text>
              ) : null}
            </Stack>
          ) : (
            <Text size="sm">Wand, Muster oder Einstellungen wurden nach der letzten Rechnung geändert.</Text>
          )}
          {recheck || revertable ? (
            <Group gap="xs" mt={4}>
              {recheck ? (
                <Button
                  size="compact-sm"
                  leftSection={<RefreshIcon size={14} />}
                  disabled={reason !== null}
                  onClick={() => {
                    void startJob();
                    setStep('decompose');
                  }}
                  data-testid="stale-recheck"
                >
                  Neu prüfen
                </Button>
              ) : null}
              {revertable ? (
                <Button size="compact-sm" variant="default" onClick={revert} data-testid="stale-revert">
                  Änderungen zurücknehmen
                </Button>
              ) : null}
            </Group>
          ) : null}
          {recheck ? <Reason text={reason} testid="stale-recheck-reason" goto={goto} onGo={toSettings ? () => setSettingsOpen(true) : undefined} /> : null}
        </Stack>
      </Group>
    </Paper>
  );
}
