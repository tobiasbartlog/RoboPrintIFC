import { ActionIcon, Anchor, Badge, Button, Group, Stack, Table, Text, Tooltip } from '@mantine/core';
import { useMemo, useState } from 'react';
import { formatDuration } from '../state/moduleView';
import { dialectOf, drlFileName, previewPart, programRows, visibleRows, type ProgramRow } from '../state/exportPlan';
import { CATEGORY_LABEL, type ModuleCategory } from '../state/runResult';
import { useAppStore } from '../state/storeContext';
import { BreakableId, ErrorNote } from './common';
import { CheckIcon, DownloadIcon, EyeIcon, PlayIcon } from './icons';
import { saveText } from './saveFile';
import { useFlash } from './timing';

const BADGE_COLOR: Record<ModuleCategory, string> = {
  machbar: 'green',
  warnung: 'yellow',
  kollision: 'red',
  unerreichbar: 'gray',
  nicht_machbar: 'orange',
};

/**
 * Gewählte Zeile: Balken links in der Primärfarbe und ein Hauch davon als Grund. Kein volles Primär-Hell: Darauf
 * fallen rote Badges und Links unter 4,5 : 1 (siehe theme.test.ts).
 */
const SELECTED_BG = 'color-mix(in srgb, var(--mantine-primary-color-filled) 5%, transparent)';
const SELECTED_BAR = 'inset 3px 0 0 var(--mantine-primary-color-filled)';

/** Hook für die Programme des Laufs: Zeilen, Modul der Vorschau und die Wahl dafür. */
export function useProgramRows(): { rows: ProgramRow[]; current: string | null; choose: (partId: string) => void } {
  const run = useAppStore((s) => s.run);
  const exportPart = useAppStore((s) => s.exportPart);
  const partId = useAppStore((s) => s.partId);
  const choose = useAppStore((s) => s.setExportPart);
  const rows = useMemo(() => {
    if (!run) return [];
    const causes = Object.fromEntries(Object.entries(run.parts).map(([id, p]) => [id, p.cause ?? null]));
    return programRows(run.summary.parts, run.trajectory, causes);
  }, [run]);
  return { rows, current: previewPart(rows, exportPart, partId), choose };
}

/**
 * „Programme je Modul“: Modul, Status, Druckzeit, Vorschau (in der Hauptfläche) und Herunterladen im gewählten
 * Dialekt. Nicht machbare Module lassen sich ansehen, aber nicht herunterladen; der Grund steht in der Zeile
 * darunter, mit dem Weg in die Simulation.
 */
export function ExportTable({ stale }: { stale: boolean }) {
  const run = useAppStore((s) => s.run);
  const dialect = useAppStore((s) => dialectOf(s.params));
  const loadDrl = useAppStore((s) => s.loadDrl);
  const inspectPart = useAppStore((s) => s.inspectPart);
  const { rows, current, choose } = useProgramRows();
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<{ message: string; detail: string; retry: () => void } | null>(null);
  // Bestätigung am Knopf: „gespeichert“ für 2 s
  const saved = useFlash();
  if (!run) return null;
  const { shown, hidden } = visibleRows(rows, expanded, current);
  const scenario = run.summary.scenario_id || 'lauf';

  async function save(partId: string) {
    setError(null);
    try {
      const text = await loadDrl(partId, dialect);
      saveText(drlFileName(scenario, partId, dialect), text);
      saved.flash(partId);
    } catch (e) {
      setError({
        message: `Das ${dialect}-Programm für ${partId} konnte nicht geladen werden. Erneut versuchen.`,
        detail: e instanceof Error ? e.message : String(e),
        retry: () => void save(partId),
      });
    }
  }

  return (
    <Stack gap={6} component="section" aria-labelledby="export-programs-title">
      <Group justify="space-between" gap="xs">
        <Text component="h3" id="export-programs-title" fw={600} size="sm" m={0}>
          Programme je Modul
        </Text>
        {hidden > 0 || expanded ? (
          <Button variant="subtle" size="compact-xs" onClick={() => setExpanded((e) => !e)} data-testid="export-parts-more" aria-expanded={expanded}>
            {expanded ? 'weniger zeigen' : `alle ${rows.length} zeigen`}
          </Button>
        ) : null}
      </Group>
      <Table
        verticalSpacing={6}
        horizontalSpacing={8}
        fz="sm"
        data-testid="export-parts"
        data-stale={stale}
        aria-labelledby="export-programs-title"
        styles={{ th: { fontWeight: 600, whiteSpace: 'nowrap' } }}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Modul und Status</Table.Th>
            <Table.Th>Druckzeit</Table.Th>
            <Table.Th ta="right">Programm</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {shown.map((r) => {
            const selected = r.partId === current;
            const done = saved.active === r.partId;
            const rowBg = selected ? SELECTED_BG : undefined;
            const bar = selected ? { boxShadow: SELECTED_BAR } : undefined;
            return [
              <Table.Tr
                key={r.partId}
                data-testid={`export-part-${r.partId}`}
                data-selected={selected}
                data-printable={r.printable}
                style={{ background: rowBg, borderBottom: r.reason ? 0 : undefined }}
              >
                <Table.Td style={bar}>
                  {/* Lange IDs (house_right_front_r0_c0) brechen an den Unterstrichen, der Status steht darunter. */}
                  <Text size="sm" fw={selected ? 700 : 600} style={{ overflowWrap: 'anywhere' }}>
                    <BreakableId id={r.partId} />
                  </Text>
                  <Badge
                    size="sm"
                    tt="none"
                    mt={2}
                    variant={stale ? 'outline' : 'light'}
                    color={stale ? 'gray' : BADGE_COLOR[r.category]}
                    data-testid={`export-status-${r.partId}`}
                    data-category={r.category}
                  >
                    {CATEGORY_LABEL[r.category]}
                  </Badge>
                </Table.Td>
                <Table.Td style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{r.durationS === null ? '–' : formatDuration(r.durationS)}</Table.Td>
                <Table.Td>
                  <Group gap={2} justify="flex-end" wrap="nowrap">
                    <ActionIcon
                      variant={selected ? 'light' : 'subtle'}
                      color={selected ? undefined : 'gray'}
                      aria-label={`Vorschau ${r.partId}`}
                      aria-pressed={selected}
                      onClick={() => choose(r.partId)}
                      data-testid={`preview-${r.partId}`}
                    >
                      <EyeIcon />
                    </ActionIcon>
                    <Tooltip label={`Gespeichert: ${drlFileName(scenario, r.partId, dialect)}`} opened={done} withArrow position="top-end">
                      <ActionIcon
                        variant={done ? 'light' : 'subtle'}
                        color={done ? 'green' : 'gray'}
                        aria-label={done ? `${r.partId} gespeichert` : `${r.partId} herunterladen (Dialekt ${dialect})`}
                        disabled={!r.printable}
                        onClick={() => void save(r.partId)}
                        data-testid={`download-${r.partId}-${dialect}`}
                        data-saved={done}
                      >
                        {done ? <CheckIcon /> : <DownloadIcon />}
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Table.Td>
              </Table.Tr>,
              r.reason ? (
                <Table.Tr key={`${r.partId}-reason`} style={{ background: rowBg }}>
                  <Table.Td colSpan={3} pt={0} style={bar}>
                    <Text size="xs" c="var(--mantine-color-red-text)" data-testid={`export-warning-${r.partId}`}>
                      {r.reason}{' '}
                      <Anchor
                        component="button"
                        type="button"
                        size="xs"
                        fw={600}
                        onClick={() => inspectPart(r.partId, r.t)}
                        data-testid={`export-inspect-${r.partId}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, verticalAlign: 'bottom' }}
                      >
                        <PlayIcon size={10} />
                        In der Simulation ansehen
                      </Anchor>
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : null,
            ];
          })}
        </Table.Tbody>
      </Table>
      {error ? <ErrorNote message={error.message} detail={error.detail} testid="export-error" retry={{ onClick: error.retry }} /> : null}
    </Stack>
  );
}
