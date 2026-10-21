import { Alert, Box, Button, Group, Paper, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { usePatternStoreOptional } from '../state/patternContext';
import { choiceSummary } from '../state/patternChoice';
import { changedFromDefault } from '../state/runResult';
import { wallDims } from '../state/stepSummary';
import { useAppStore } from '../state/storeContext';
import { LockIcon } from './icons';
import { ParamsPanel } from './ParamsPanel';
import { PatternChoice } from './PatternChoice';

/** Gewählte Wand mit Maßen; „Ändern“ führt in den Schritt Modell. */
function WallChip() {
  const wall = useAppStore((s) => s.project?.walls.find((w) => w.wall_id === s.wallId) ?? null);
  const direct = useAppStore((s) => s.run?.basis.direct === true);
  const setStep = useAppStore((s) => s.setStep);
  return (
    <Paper withBorder px="sm" py={8} component="section" aria-label="Wand" data-testid="decompose-wall">
      <Group gap="sm" wrap="nowrap">
        <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
          <Text size="xs" c="dimmed">
            Wand
          </Text>
          <Text size="sm" fw={600}>
            {wall ? wall.name : direct ? 'keine (Lauf direkt geöffnet)' : 'noch keine gewählt'}
          </Text>
          {wall ? (
            <Text size="xs" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
              L × H × D {wallDims(wall)}
            </Text>
          ) : null}
        </Stack>
        <Button variant="subtle" size="compact-sm" onClick={() => setStep('model')} data-testid="decompose-wall-change">
          {wall ? 'Ändern' : 'Wählen'}
        </Button>
      </Group>
    </Paper>
  );
}

/** „Einrichten“: Wand, Druckmuster und Druckeinstellungen für den nächsten Lauf. */
export function SettingsEditor() {
  return (
    <>
      <WallChip />
      <PatternChoice />
      <ParamsPanel />
    </>
  );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <Text component="dt" size="sm" c="dimmed">
        {term}
      </Text>
      <Box component="dd" m={0} style={{ minWidth: 0 }}>
        {children}
      </Box>
    </>
  );
}

/** „Rechnet“: Die Einstellungen sind gesperrt; gezeigt wird, womit gerade gerechnet wird. */
export function SettingsLocked() {
  const wall = useAppStore((s) => s.project?.walls.find((w) => w.wall_id === s.wallId) ?? null);
  const params = useAppStore((s) => s.params);
  const pattern = useAppStore((s) => s.patternChoice);
  const catalog = usePatternStoreOptional((s) => s.catalog, null);
  const changed = changedFromDefault(params);
  const height = params.module_height_max_mm;
  return (
    <>
      <Alert color="gray" variant="light" icon={<LockIcon size={18} />} data-testid="settings-locked">
        <Text size="sm">Die Einstellungen sind gesperrt, solange gerechnet wird. Nach dem Ende oder Abbruch lassen sie sich wieder ändern.</Text>
      </Alert>
      <Stack gap={6} component="section" aria-labelledby="run-basis-title" data-testid="run-basis">
        <Text fw={600} id="run-basis-title">
          Dieser Lauf
        </Text>
        <Box component="dl" m={0} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 16, rowGap: 6 }}>
          <Row term="Wand">
            <Text size="sm">{wall ? wall.name : '–'}</Text>
            {wall ? (
              <Text size="xs" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
                L × H × D {wallDims(wall)}
              </Text>
            ) : null}
          </Row>
          <Row term="Muster">
            <Text size="sm">{choiceSummary(pattern, catalog)}</Text>
          </Row>
          <Row term="Geändert">
            {changed.length ? (
              <Stack gap={2}>
                {changed.map((c) => (
                  <Text size="sm" key={c} style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {c}
                  </Text>
                ))}
              </Stack>
            ) : (
              <Text size="sm">nichts, alle Druckeinstellungen auf Standard</Text>
            )}
          </Row>
          {typeof height === 'number' ? (
            <Row term="Module">
              <Text size="sm">bis {height.toLocaleString('de-DE')} mm hoch</Text>
            </Row>
          ) : null}
          <Row term="Dialekt">
            <Text size="sm">DRL {String(params.dialect)}</Text>
          </Row>
        </Box>
      </Stack>
    </>
  );
}
