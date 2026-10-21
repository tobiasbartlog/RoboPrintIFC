import { Badge, Box, Button, Collapse, Group, Paper, Stack, Text, UnstyledButton } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import type { PartEntry } from '../contracts';
import { groupOf, groupParts, type PartGroup } from '../state/partGroups';
import { usePatternStoreApiOptional, usePatternStoreOptional } from '../state/patternContext';
import { categoryCounts, CATEGORY_HINT, CATEGORY_LABEL, countsText, problemOf, settingsLine } from '../state/runResult';
import type { RunData } from '../state/store';
import { useAppStore } from '../state/storeContext';
import { WarningIcon } from './icons';
import { CATEGORY_BG, RunStats } from './ModuleRaster';
import { ModuleGroups } from './ModuleGroups';

/** Statusbalken: ein Abschnitt je Kategorie, Breite nach Anzahl der Module, darunter die Legende mit Zahlen. */
function StatusBar({ run, stale }: { run: RunData; stale: boolean }) {
  const counts = categoryCounts(run.summary.parts, run.trajectory);
  return (
    <Stack gap={6}>
      <Box role="img" aria-label={countsText(counts)} data-testid="result-bar" style={{ display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden', opacity: stale ? 0.45 : 1 }}>
        {counts.map((c) => (
          <Box key={c.category} data-testid={`result-bar-${c.category}`} data-count={c.count} style={{ flex: c.count, background: CATEGORY_BG[c.category] }} />
        ))}
      </Box>
      <Group gap="md" wrap="wrap" data-testid="result-legend">
        {counts.map((c) => (
          <Group key={c.category} gap={6} wrap="nowrap" title={CATEGORY_HINT[c.category]}>
            <Box component="span" aria-hidden style={{ width: 10, height: 10, borderRadius: 2, background: CATEGORY_BG[c.category], flexShrink: 0 }} />
            <Text size="xs" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {c.count.toLocaleString('de-DE')} {CATEGORY_LABEL[c.category]}
            </Text>
          </Group>
        ))}
      </Group>
    </Stack>
  );
}

/** Kopf des Ergebnisses: Statusbalken und Kennzahlen; veraltet gedämpft mit Kennzeichen. */
function ResultCard({ run, stale }: { run: RunData; stale: boolean }) {
  return (
    <Paper withBorder p="sm" component="section" aria-labelledby="result-title" data-testid="result-card" data-stale={stale}>
      <Stack gap="sm">
        <Group justify="space-between" gap="xs">
          <Text fw={700} id="result-title">
            Ergebnis
          </Text>
          {stale ? (
            <Badge color="orange" variant="light" data-testid="result-stale">
              veraltet
            </Badge>
          ) : null}
        </Group>
        <StatusBar run={run} stale={stale} />
        <RunStats run={run} />
      </Stack>
    </Paper>
  );
}

/** Höchstens so viele Problemhinweise, der Rest steht in der Liste darunter. */
const MAX_PROBLEMS = 3;

/** Je nicht machbarer Geometrie ein Hinweis: Ursache in Klartext, „In der Simulation ansehen“, „Einstellungen ändern“. */
function Problems({ run, groups }: { run: RunData; groups: PartGroup<PartEntry>[] }) {
  const inspect = useAppStore((s) => s.inspectPart);
  const openSettings = useAppStore((s) => s.setSettingsOpen);
  const [open, setOpen] = useState<string | null>(null);
  const bad = groups.filter((g) => g.rep.status !== 'machbar');
  if (!bad.length) return null;
  const shown = bad.slice(0, MAX_PROBLEMS);
  return (
    <Stack gap="xs" data-testid="result-problems">
      {shown.map((g) => {
        const id = g.rep.part_id;
        const pr = problemOf(g.rep, g.members.length - 1, run.trajectory[id], run.parts[id]?.cause);
        return (
          <Paper
            key={id}
            p="sm"
            component="section"
            aria-label={`Problem ${id}`}
            data-testid={`part-cause-${id}`}
            data-category={pr.category}
            style={{ background: 'var(--mantine-color-red-light)', border: '1px solid color-mix(in srgb, var(--mantine-color-red-filled) 35%, transparent)' }}
          >
            <Stack gap={8}>
              <Group gap="sm" wrap="nowrap" align="flex-start">
                <Box c="var(--mantine-color-red-text)" mt={1}>
                  <WarningIcon size={18} />
                </Box>
                <Text size="sm" style={{ minWidth: 0 }}>
                  <Text span fw={700} c="var(--mantine-color-red-text)">
                    {pr.title}
                  </Text>{' '}
                  {pr.text}
                </Text>
              </Group>
              {/* Knöpfe über die volle Breite: eingerückt passten beide in 340 px nicht in eine Zeile. */}
              <Group gap="xs" wrap="wrap">
                <Button size="compact-sm" color="red" onClick={() => inspect(id, pr.t)} data-testid={`part-inspect-${id}`}>
                  In der Simulation ansehen
                </Button>
                <Button size="compact-sm" color="red" variant="outline" onClick={() => openSettings(true)} data-testid={`part-settings-${id}`}>
                  Einstellungen ändern
                </Button>
                {pr.detail ? (
                  <UnstyledButton onClick={() => setOpen((o) => (o === id ? null : id))} aria-expanded={open === id} data-testid={`part-cause-${id}-toggle`}>
                    <Text size="xs" c="dimmed" td="underline">
                      {open === id ? 'Details ausblenden' : 'Details anzeigen'}
                    </Text>
                  </UnstyledButton>
                ) : null}
              </Group>
              {pr.detail ? (
                <Collapse in={open === id}>
                  <Text size="xs" c="dimmed" ff="monospace" data-testid={`part-cause-${id}-detail`} style={{ wordBreak: 'break-word' }}>
                    {pr.detail}
                  </Text>
                </Collapse>
              ) : null}
            </Stack>
          </Paper>
        );
      })}
      {bad.length > shown.length ? (
        <Text size="xs" c="dimmed">
          und {bad.length - shown.length} weitere nicht machbare Geometrien, siehe Liste unten.
        </Text>
      ) : null}
    </Stack>
  );
}

/** „Einstellungen dieses Laufs“ in einer Zeile, „Ändern“ klappt Muster und Druckeinstellungen auf. */
function RunSettings({ run }: { run: RunData }) {
  const openSettings = useAppStore((s) => s.setSettingsOpen);
  const catalog = usePatternStoreOptional((s) => s.catalog, null);
  const b = run.basis;
  const line = b.direct || !b.params ? `Gespeicherter Lauf (${run.summary.scenario_id})` : settingsLine(b.params, b.pattern, catalog);
  return (
    <Paper withBorder px="sm" py={8} component="section" aria-label="Einstellungen dieses Laufs" data-testid="run-settings">
      <Group gap="sm" wrap="nowrap">
        <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
          <Text size="xs" c="dimmed">
            Einstellungen dieses Laufs
          </Text>
          <Text size="sm" fw={600} data-testid="run-settings-line">
            {line}
          </Text>
        </Stack>
        <Button variant="subtle" size="compact-sm" onClick={() => openSettings(true)} data-testid="run-settings-edit">
          Ändern
        </Button>
      </Group>
    </Paper>
  );
}

/**
 * Ergebnis von „Zerlegen & prüfen“: Statusbalken und Kennzahlen, Problemhinweise mit Sprung in die Simulation,
 * Module nach Geometrie und die Einstellungen des Laufs in einer Zeile.
 */
export function RunResult({ run, stale }: { run: RunData; stale: boolean }) {
  const partId = useAppStore((s) => s.partId);
  const selectPart = useAppStore((s) => s.selectPart);
  const inspect = useAppStore((s) => s.inspectPart);
  const patternStore = usePatternStoreApiOptional();
  const groups = useMemo(() => groupParts(run.summary.parts), [run.summary.parts]);
  const shownRep = groupOf(groups, partId)?.rep.part_id ?? null;

  // Der Musterkatalog liefert die Namen in der Einstellungszeile.
  useEffect(() => {
    if (patternStore && patternStore.getState().catalog === null) void patternStore.getState().loadCatalog();
  }, [patternStore]);

  return (
    <>
      <ResultCard run={run} stale={stale} />
      <Problems run={run} groups={groups} />
      <ModuleGroups run={run} groups={groups} stale={stale} partId={partId} shownRep={shownRep} onSelect={selectPart} onPlay={(id) => inspect(id)} />
      <RunSettings run={run} />
    </>
  );
}
