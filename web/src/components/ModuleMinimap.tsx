import { Paper, Stack, Text } from '@mantine/core';
import { isJobRunning } from '../state/store';
import { useAppStore, useSteps } from '../state/storeContext';
import { BreakableId } from './common';
import { ModuleRaster } from './ModuleRaster';

/**
 * Wandansicht als kleine Übersicht oben rechts über der 3D-Ansicht in „Zerlegen & prüfen“: alle Module nach Stand
 * gefärbt, das gezeigte umrandet; ein Klick wählt ein anderes. Während gerechnet wird, liegt dort die
 * Fortschrittskarte.
 */
export function ModuleMinimap() {
  const step = useAppStore((s) => s.step);
  const run = useAppStore((s) => s.run);
  const running = useAppStore(isJobRunning);
  const partId = useAppStore((s) => s.partId);
  const selectPart = useAppStore((s) => s.selectPart);
  const { status } = useSteps();
  if (step !== 'decompose' || !run || running) return null;
  return (
    <Paper
      withBorder
      shadow="sm"
      p="xs"
      component="section"
      aria-labelledby="module-minimap-title"
      data-testid="module-minimap"
      style={{ position: 'absolute', top: 12, right: 12, zIndex: 10, width: 196, opacity: 0.97 }}
    >
      {/* Die gewählte ID ganz, in eigener Zeile (lange IDs wie house_right_front_r0_c0 brechen an den Unterstrichen). */}
      <Stack gap={0} mb={6}>
        <Text size="xs" fw={700} id="module-minimap-title">
          Wandansicht
        </Text>
        {partId ? (
          <Text size="xs" c="dimmed" lh={1.3} style={{ overflowWrap: 'anywhere' }} data-testid="module-minimap-selected">
            Gewählt: <BreakableId id={partId} />
          </Text>
        ) : null}
      </Stack>
      <ModuleRaster run={run} stale={status.decompose === 'veraltet'} partId={partId} onSelect={selectPart} compact />
    </Paper>
  );
}
