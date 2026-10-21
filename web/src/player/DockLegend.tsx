import { Box, Button, Divider, Group, Kbd, Popover, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { KeyboardIcon } from '../components/icons';
import type { Kind, Status } from './clock';
import { KIND_COLOR, KIND_LABEL, STATUS_COLOR, STATUS_LABEL } from './labels';
import { LANE_LABEL_W, TRACK_BG } from './Timeline';

/** Bewegungsarten: erst die mit Pumpe (Druck, Verbinder), dann die ohne; Paare teilen eine Farbe. */
const LEGEND_KINDS: readonly (readonly [Kind, string])[] = [
  ['print', KIND_LABEL.print],
  ['link', KIND_LABEL.link],
  ['approach', 'An-/Abfahrt'],
  ['lift', 'Heben/Senken'],
  ['transfer', KIND_LABEL.transfer],
];

/** Status in der Reihenfolge der Schwere; „frei“ ist die leere Spur. */
const LEGEND_STATUS: readonly Status[] = ['ok', 'warn', 'collision', 'unreachable'];

function Swatch({ background, label, testid }: { background: string; label: string; testid: string }) {
  return (
    <Group gap={5} wrap="nowrap" data-testid={testid}>
      <Box aria-hidden w={10} h={10} style={{ background, borderRadius: 2, flexShrink: 0, boxShadow: 'inset 0 0 0 1px var(--mantine-color-default-border)' }} />
      <Text size="xs">{label}</Text>
    </Group>
  );
}

/** Eine Zeile der Tastenhilfe: Tasten links, Wirkung rechts (zwei Spalten des umgebenden Gitters). */
function Keys({ keys, children }: { keys: string[]; children: ReactNode }) {
  return (
    <>
      <Group gap={4} wrap="nowrap">
        {keys.map((k) => (
          <Kbd key={k} size="xs">
            {k}
          </Kbd>
        ))}
      </Group>
      <Text size="xs">{children}</Text>
    </>
  );
}

/** Tastenkürzel der Wiedergabe, auf Klick. */
function KeyHelp() {
  return (
    <Popover position="top-start" withArrow shadow="md" width={290}>
      <Popover.Target>
        <Button variant="subtle" size="compact-xs" color="gray" leftSection={<KeyboardIcon size={14} />} data-testid="player-keys">
          Tasten
        </Button>
      </Popover.Target>
      <Popover.Dropdown data-testid="player-keys-help">
        <Stack gap={8}>
          <Box style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 12, rowGap: 6, alignItems: 'center' }}>
            <Keys keys={['Leertaste']}>Abspielen oder pausieren</Keys>
            <Keys keys={['←', '→']}>einen Bahnpunkt zurück oder vor</Keys>
            <Keys keys={['Umschalt', '←', '→']}>eine Schicht zurück oder vor</Keys>
            <Keys keys={['Pos1', 'Ende']}>Anfang oder Ende</Keys>
          </Box>
          <Text size="xs" c="dimmed">
            Gilt, solange kein Eingabefeld den Fokus hat. Auf einem Knopf löst die Leertaste den Knopf aus.
          </Text>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

/**
 * Legende unter den Spuren: Farben der Bewegungsarten und des Status in der Spalte der Spuren, die Tastenkürzel in
 * der Spalte der Spurnamen (so passt alles bis 1280 px in eine Zeile).
 */
export function DockLegend() {
  return (
    <Box style={{ display: 'grid', gridTemplateColumns: `${LANE_LABEL_W}px minmax(0, 1fr)`, columnGap: 10, alignItems: 'center' }} data-testid="timeline-legend">
      <Box style={{ justifySelf: 'start', marginLeft: -6 }}>
        <KeyHelp />
      </Box>
      <Group gap="md" wrap="wrap" style={{ rowGap: 4 }}>
        <Group gap={12} wrap="wrap" style={{ rowGap: 4 }} aria-label="Bewegung">
          {LEGEND_KINDS.map(([k, label]) => (
            <Swatch key={k} background={KIND_COLOR[k]} label={label} testid={`timeline-legend-${k}`} />
          ))}
        </Group>
        <Divider orientation="vertical" />
        <Group gap={12} wrap="wrap" style={{ rowGap: 4 }} aria-label="Status">
          {LEGEND_STATUS.map((s) => (
            <Swatch key={s} background={s === 'ok' ? TRACK_BG : STATUS_COLOR[s]} label={STATUS_LABEL[s]} testid={`timeline-legend-status-${s}`} />
          ))}
        </Group>
      </Group>
    </Box>
  );
}
