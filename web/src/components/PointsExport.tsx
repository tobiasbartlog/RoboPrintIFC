import { Button, Group, Paper, SegmentedControl, Select, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import type { PointsFrame } from '../state/apiPort';
import { useAppStore } from '../state/storeContext';
import { CheckIcon, DownloadIcon } from './icons';
import { useFlash } from './timing';

const FRAMES: { value: PointsFrame; label: string; note: string }[] = [
  { value: 'L', label: 'Wand', note: 'Lage in der Wand, Ursprung an der Wandecke. Alle Module zusammen ergeben die Wand.' },
  { value: 'P', label: 'Modul', note: 'Ursprung in der Mitte der Modulunterseite, Achsen wie die Wand.' },
  { value: 'W', label: 'Arbeitsplatz', note: 'Lage am Doosantisch in den Koordinaten des Tischmodells, Boden bei z = 0.' },
  { value: 'B', label: 'Roboter', note: 'Koordinaten der Roboterbasis, wie die Posen im DRL-Programm.' },
];
const ALL = '*';

/** Bahnpunkte als CSV für Grasshopper: Koordinaten und Modul wählen, Download direkt von der API. */
export function PointsExport() {
  const run = useAppStore((s) => s.run);
  const csvUrl = useAppStore((s) => s.pointsCsvUrl);
  const scriptUrl = useAppStore((s) => s.grasshopperScriptUrl);
  const [frame, setFrame] = useState<PointsFrame>('L');
  const [part, setPart] = useState(ALL);
  // Der Browser lädt direkt von der API; die Bestätigung sagt, dass der Download angestoßen ist.
  const started = useFlash();
  if (!run) return null;

  const parts = run.summary.parts.map((p) => p.part_id);
  const partId = parts.includes(part) ? part : null;
  const stacked = partId === null && frame !== 'L' && parts.length > 1;
  return (
    <Paper withBorder p="sm" component="section" aria-labelledby="points-title" data-testid="export-points">
      <Stack gap="xs">
        <Stack gap={2}>
          <Text component="h3" id="points-title" size="sm" fw={600} m={0}>
            Punkte für Grasshopper
          </Text>
          <Text size="xs" c="dimmed">
            Wegpunkte als CSV: x, y, z in mm mit Modul, Strang, Schicht, Ring, Schale und Art. Das Grasshopper-Skript
            macht daraus Punkte, Ringe und Stränge.
          </Text>
        </Stack>
        <Stack gap={2}>
          <Text size="xs" id="points-frame-label">
            Koordinaten
          </Text>
          <SegmentedControl
            fullWidth
            size="xs"
            data={FRAMES.map(({ value, label }) => ({ value, label }))}
            value={frame}
            onChange={(v) => setFrame(v as PointsFrame)}
            aria-labelledby="points-frame-label"
            data-testid="points-frame"
          />
          <Text size="xs" c="dimmed" data-testid="points-frame-note">
            {FRAMES.find((f) => f.value === frame)?.note}
            {stacked ? ' Alle Module liegen hier übereinander; für die ganze Wand „Wand“ wählen.' : null}
          </Text>
        </Stack>
        <Select
          label="Module"
          size="xs"
          allowDeselect={false}
          searchable
          data={[{ value: ALL, label: `Alle Module (${parts.length})` }, ...parts.map((p) => ({ value: p, label: p }))]}
          value={partId ?? ALL}
          onChange={(v) => setPart(v ?? ALL)}
          comboboxProps={{ withinPortal: true }}
          data-testid="points-part"
        />
        <Group gap="xs">
          <Button
            component="a"
            href={csvUrl(frame, partId)}
            download
            size="compact-sm"
            variant={started.active === 'csv' ? 'light' : 'default'}
            color={started.active === 'csv' ? 'green' : undefined}
            leftSection={started.active === 'csv' ? <CheckIcon size={12} /> : <DownloadIcon size={14} />}
            onClick={() => started.flash('csv')}
            data-testid="points-download"
          >
            {started.active === 'csv' ? 'Download gestartet' : partId ? `CSV, ${partId}` : 'CSV, alle Module'}
          </Button>
          <Button
            component="a"
            href={scriptUrl()}
            download
            size="compact-sm"
            variant={started.active === 'script' ? 'light' : 'subtle'}
            color={started.active === 'script' ? 'green' : undefined}
            leftSection={started.active === 'script' ? <CheckIcon size={12} /> : undefined}
            onClick={() => started.flash('script')}
            data-testid="points-script"
          >
            {started.active === 'script' ? 'Download gestartet' : 'Grasshopper-Skript'}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
