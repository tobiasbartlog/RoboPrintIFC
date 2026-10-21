import { Box, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { useId, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { fmt } from '../player/labels';
import { groupParts } from '../state/partGroups';
import { CATEGORY_HINT, CATEGORY_LABEL, distanceText, moduleCategory, type ModuleCategory } from '../state/runResult';
import type { RunData } from '../state/store';
import { formatDuration, minDistance, moduleProgress, partRectInWall, tallestModuleMm, totalPrintTimeS } from '../state/moduleView';

const v = (c: string) => `var(--mantine-color-${c})`;

/** Flächenfarbe je Kategorie (Raster, Statusbalken, Legende); unerreichbar ist grau und schraffiert. */
export const CATEGORY_FILL: Record<ModuleCategory, string> = {
  machbar: v('green-6'),
  warnung: v('yellow-5'),
  kollision: v('red-6'),
  unerreichbar: v('gray-6'),
  nicht_machbar: v('orange-6'),
};

/** CSS-Hintergrund je Kategorie: wie `CATEGORY_FILL`, unerreichbar schraffiert (Leitbild). */
export const CATEGORY_BG: Record<ModuleCategory, string> = {
  ...CATEGORY_FILL,
  unerreichbar: `repeating-linear-gradient(45deg, ${v('gray-6')} 0 3px, ${v('gray-3')} 3px 6px)`,
};

function Stat({ label, value, extra, tone, testid }: { label: string; value: ReactNode; extra?: string; tone?: 'bad'; testid: string }) {
  return (
    <Stack gap={0} data-testid={testid} style={{ minWidth: 0 }}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text fz="lg" fw={700} lh={1.3} c={tone === 'bad' ? 'var(--mantine-color-red-text)' : undefined} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
        {extra ? (
          <Text span size="sm" fw={400} c="dimmed">
            {' '}
            · {extra}
          </Text>
        ) : null}
      </Text>
    </Stack>
  );
}

/** Kennzahlen des Laufs: Anzahl Module (und Geometrien), Druckzeit, kleinster Abstand, höchstes Modul (mit Grenze). */
export function RunStats({ run }: { run: RunData }) {
  const parts = run.summary.parts;
  const dmin = minDistance(parts);
  const tallest = tallestModuleMm(run.parts);
  const limit = run.summary.params.module_height_max_mm;
  const geometries = groupParts(parts).length;
  return (
    <SimpleGrid cols={2} spacing="md" verticalSpacing="xs" data-testid="run-stats">
      <Stat
        label="Module"
        value={String(parts.length)}
        extra={geometries < parts.length ? `${geometries} ${geometries === 1 ? 'Geometrie' : 'Geometrien'}` : undefined}
        testid="stat-count"
      />
      <Stat label="Druckzeit gesamt" value={formatDuration(totalPrintTimeS(run.trajectory))} testid="stat-time" />
      <Stat label="kleinster Abstand" value={distanceText(dmin)} tone={dmin !== null && dmin < 0 ? 'bad' : undefined} testid="stat-dmin" />
      {tallest !== null ? (
        <Stat label="höchstes Modul" value={`${fmt(tallest, 0)} mm`} extra={typeof limit === 'number' ? `Grenze ${fmt(limit, 0)}` : undefined} testid="stat-tallest" />
      ) : null}
    </SimpleGrid>
  );
}

interface RasterProps {
  run: RunData;
  stale: boolean;
  partId: string | null;
  onSelect: (partId: string) => void;
  /** Klein und ohne Rahmen (Übersicht über der 3D-Ansicht). */
  compact?: boolean;
}

/** Fokus per Tastatur (nicht nach Mausklick): wie `:focus-visible`; ohne Unterstützung zählt jeder Fokus. */
function keyboardFocus(e: FocusEvent<Element>): boolean {
  try {
    return e.currentTarget.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * Module in Wandansicht (Ebene x–z von L), gefärbt nach Kategorie; unerreichbar grau schraffiert, veraltet grau.
 * Klick oder Enter wählt das Modul. Die Zelle mit Tastaturfokus trägt einen gestrichelten Rahmen in Textfarbe,
 * verschieden vom durchgezogenen Rahmen der Auswahl (Primärfarbe).
 */
export function ModuleRaster({ run, stale, partId, onSelect, compact = false }: RasterProps) {
  const parts = run.summary.parts;
  const wallIds = [...new Set(parts.map((p) => p.wall_id))];
  const hatch = `rp-hatch-${useId().replace(/:/g, '')}`;
  const [focused, setFocused] = useState<string | null>(null);
  return (
    <Stack gap="xs" data-testid="module-raster">
      {wallIds.map((wid) => {
        const wall = run.summary.walls.find((w) => w.wall_id === wid);
        const inWall = parts.filter((p) => p.wall_id === wid);
        const rects = inWall.map((p) => ({ p, r: run.parts[p.part_id] ? partRectInWall(run.parts[p.part_id]!) : null }));
        // Ohne Wandmaß (Direkteinstieg) bestimmt die Hülle der Module den Ausschnitt.
        const W = wall?.length_mm ?? Math.max(1, ...rects.map((x) => x.r?.x1 ?? 0));
        const H = wall?.height_mm ?? Math.max(1, ...rects.map((x) => x.r?.z1 ?? 0));
        const pad = Math.max(W, H) * 0.02;
        const svg = (
          <svg
            viewBox={`${-pad} ${-pad} ${W + 2 * pad} ${H + 2 * pad}`}
            role="group"
            aria-label={`Module in Wandansicht${wall ? ` ${wall.name}` : ''}, Klick wählt`}
            style={{ width: '100%', maxHeight: compact ? 180 : 220, display: 'block' }}
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <pattern id={hatch} width={pad * 2} height={pad * 2} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width={pad * 2} height={pad * 2} style={{ fill: v('gray-3') }} />
                <rect width={pad} height={pad * 2} style={{ fill: v('gray-6') }} />
              </pattern>
            </defs>
            <rect x={0} y={0} width={W} height={H} style={{ fill: 'var(--mantine-color-default-hover)', stroke: 'var(--mantine-color-default-border)' }} strokeWidth={pad / 3} />
            {rects.map(({ p, r }) => {
              if (!r) return null;
              const cat = moduleCategory(p, run.trajectory[p.part_id]);
              const fill = stale ? v('gray-5') : cat === 'unerreichbar' ? `url(#${hatch})` : CATEGORY_FILL[cat];
              const selected = p.part_id === partId;
              const onKey = (e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(p.part_id);
                }
              };
              return (
                <g
                  key={p.part_id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${p.part_id}: ${CATEGORY_HINT[cat]}${selected ? ', gewählt' : ''}`}
                  aria-pressed={selected}
                  onClick={() => onSelect(p.part_id)}
                  onKeyDown={onKey}
                  onFocus={(e) => setFocused(keyboardFocus(e) ? p.part_id : null)}
                  onBlur={() => setFocused((f) => (f === p.part_id ? null : f))}
                  style={{ cursor: 'pointer', outline: 'none' }}
                  data-testid={`module-cell-${p.part_id}`}
                  data-status={p.status}
                  data-category={cat}
                  data-selected={selected}
                  data-focused={focused === p.part_id}
                >
                  <rect
                    x={r.x0}
                    y={H - r.z1}
                    width={r.x1 - r.x0}
                    height={r.z1 - r.z0}
                    style={{ fill, stroke: selected ? 'var(--mantine-primary-color-filled)' : 'var(--mantine-color-body)', fillOpacity: 0.85 }}
                    strokeWidth={selected ? pad / 1.2 : pad / 4}
                  />
                  <title>{`${p.part_id}: ${CATEGORY_LABEL[cat]}`}</title>
                </g>
              );
            })}
            {/* Fokusrahmen zuletzt, damit ihn keine Nachbarzelle überdeckt */}
            {rects.map(({ p, r }) =>
              r && focused === p.part_id ? (
                <rect
                  key={`focus-${p.part_id}`}
                  x={r.x0 - pad * 0.6}
                  y={H - r.z1 - pad * 0.6}
                  width={r.x1 - r.x0 + pad * 1.2}
                  height={r.z1 - r.z0 + pad * 1.2}
                  style={{ fill: 'none', stroke: 'var(--mantine-color-text)', pointerEvents: 'none' }}
                  strokeWidth={pad / 2.5}
                  strokeDasharray={`${pad * 1.2} ${pad * 0.8}`}
                  data-testid="module-cell-focus"
                />
              ) : null,
            )}
          </svg>
        );
        if (compact) return <Box key={wid}>{svg}</Box>;
        return (
          <Paper withBorder p="xs" key={wid} data-testid={`module-raster-${wid}`}>
            <Text size="xs" c="dimmed" mb={4}>
              Wandansicht{wall ? `: ${wall.name}` : ''}
            </Text>
            {svg}
          </Paper>
        );
      })}
    </Stack>
  );
}

const PROGRESS_COLOR = { fertig: v('green-6'), aktiv: 'var(--mantine-primary-color-filled)', wartet: 'var(--mantine-color-default-border)' } as const;
const PROGRESS_TEXT = { fertig: 'fertig', aktiv: 'wird geprüft', wartet: 'wartet' } as const;

function Dot({ color }: { color: string }) {
  return <Box component="span" aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: color, flexShrink: 0 }} />;
}

/** Raster mit einer Zelle je Modul während der Rechnung (aus „Teil i/n“ der Job-Meldung), mit Legende. */
export function ModuleProgress({ stage, message, caption }: { stage: string | null; message: string | null; caption?: string }) {
  const cells = moduleProgress(stage, message);
  if (!cells) return null;
  const done = cells.filter((c) => c === 'fertig').length;
  const active = cells.filter((c) => c === 'aktiv').length;
  const waiting = cells.length - done - active;
  const cols = Math.min(cells.length, cells.length > 24 ? 8 : 6);
  return (
    <Stack gap={8} data-testid="module-progress">
      {caption ? (
        <Text size="xs" c="dimmed" component="figcaption">
          {caption}
        </Text>
      ) : null}
      <Box
        role="img"
        aria-label={`${cells.length} Module: ${done} fertig, ${active} in Prüfung, ${waiting} warten`}
        style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 18px)`, gap: 3 }}
      >
        {cells.map((c, k) => (
          <Box
            key={k}
            title={`Modul ${k + 1}: ${PROGRESS_TEXT[c]}`}
            data-testid={`module-progress-${k + 1}`}
            data-state={c}
            style={{ height: 14, borderRadius: 3, background: PROGRESS_COLOR[c] }}
          />
        ))}
      </Box>
      <Group gap="sm" wrap="wrap">
        <Group gap={4} wrap="nowrap">
          <Dot color={PROGRESS_COLOR.fertig} />
          <Text size="xs">fertig {done}</Text>
        </Group>
        {active ? (
          <Group gap={4} wrap="nowrap">
            <Dot color={PROGRESS_COLOR.aktiv} />
            <Text size="xs">wird geprüft</Text>
          </Group>
        ) : null}
        {waiting ? (
          <Group gap={4} wrap="nowrap">
            <Dot color={PROGRESS_COLOR.wartet} />
            <Text size="xs">wartet {waiting}</Text>
          </Group>
        ) : null}
      </Group>
    </Stack>
  );
}
