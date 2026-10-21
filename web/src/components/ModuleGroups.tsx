import { Box, Button, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import type { ReactNode } from 'react';
import type { PartEntry } from '../contracts';
import { formatDuration } from '../state/moduleView';
import type { PartGroup } from '../state/partGroups';
import { distanceText, moduleCategory, type ModuleCategory } from '../state/runResult';
import type { RunData } from '../state/store';
import { GroupMembers } from './GroupMembers';
import { AlertIcon, CheckIcon, ChevronIcon, PlayIcon, WarningIcon, XIcon } from './icons';
import { LayerPreview } from './LayerPreview';
import { PartPatternStats } from './PartPatternStats';

const num = (n: number) => n.toLocaleString('de-DE');

const MARK: Record<ModuleCategory, { bg: string; fg: string; icon: ReactNode }> = {
  machbar: { bg: 'var(--mantine-color-green-9)', fg: 'var(--mantine-color-white)', icon: <CheckIcon size={12} /> },
  warnung: { bg: 'var(--mantine-color-yellow-5)', fg: 'var(--mantine-color-black)', icon: <WarningIcon size={12} /> },
  kollision: { bg: 'var(--mantine-color-red-8)', fg: 'var(--mantine-color-white)', icon: <XIcon size={12} /> },
  unerreichbar: { bg: 'var(--mantine-color-gray-7)', fg: 'var(--mantine-color-white)', icon: <AlertIcon size={12} /> },
  nicht_machbar: { bg: 'var(--mantine-color-orange-8)', fg: 'var(--mantine-color-white)', icon: <XIcon size={12} /> },
};

/** Runde Statusmarke eines Moduls (Haken, Warnung, Kreuz); veraltet grau. */
export function CategoryMark({ category, stale, size = 22 }: { category: ModuleCategory; stale: boolean; size?: number }) {
  const m = MARK[category];
  return (
    <Box
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        background: stale ? 'var(--mantine-color-gray-5)' : m.bg,
        color: stale ? 'var(--mantine-color-white)' : m.fg,
      }}
    >
      {m.icon}
    </Box>
  );
}

interface RowProps {
  group: PartGroup<PartEntry>;
  run: RunData;
  stale: boolean;
  partId: string | null;
  expanded: boolean;
  onSelect: (partId: string) => void;
  onPlay: (partId: string) => void;
}

/** Eine Geometrie: Kopfzeile (Status, Name, Kurzbefund) klappt Details, Musterkennzahlen und Schichtvorschau auf. */
function GroupRow({ group: g, run, stale, partId, expanded, onSelect, onPlay }: RowProps) {
  const p = g.rep;
  const art = run.parts[p.part_id];
  const tr = run.trajectory[p.part_id];
  const cat = moduleCategory(p, tr);
  const ok = p.status === 'machbar';
  const copies = g.members.length - 1;
  const border = expanded ? '2px solid var(--mantine-primary-color-filled)' : `1px solid ${!ok && !stale ? 'var(--mantine-color-red-outline)' : 'var(--mantine-color-default-border)'}`;
  return (
    <Box data-testid={`part-row-${p.part_id}`} data-category={cat} style={{ border, borderRadius: 'var(--mantine-radius-md)', overflow: 'hidden' }}>
      <UnstyledButton
        onClick={() => onSelect(p.part_id)}
        aria-expanded={expanded}
        data-testid={`part-view-${p.part_id}`}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: expanded ? '8px 11px' : '9px 12px',
          background: expanded ? 'var(--mantine-primary-color-light)' : undefined,
        }}
      >
        <CategoryMark category={cat} stale={stale} />
        <Box style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" fw={600} lh={1.3}>
            {p.part_id}
            {copies > 0 ? (
              <Text span size="sm" fw={400} c="dimmed">
                {' '}
                und {copies} {copies === 1 ? 'gleiches' : 'gleiche'}
              </Text>
            ) : null}
          </Text>
          <Text size="xs" c={ok || stale ? 'dimmed' : 'var(--mantine-color-red-text)'} lh={1.35} style={{ fontVariantNumeric: 'tabular-nums' }}>
            <span data-testid={`part-status-${p.part_id}`}>{p.status}</span>
            {' · '}
            <span data-testid={`part-dmin-${p.part_id}`}>min. {distanceText(p.d_min_mm)}</span>
            {art ? ` · ${num(art.n_layers)} Schichten` : ''}
          </Text>
        </Box>
        <Text span c="dimmed">
          <ChevronIcon direction={expanded ? 'up' : 'down'} />
        </Text>
      </UnstyledButton>
      {expanded ? (
        <Stack gap="xs" p="sm" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          {tr ? (
            <Text size="xs" c="dimmed" data-testid={`part-samples-${p.part_id}`}>
              Druckzeit {formatDuration(tr.dauer_s)} · {num(tr.n)} Bahnpunkte: {num(tr.n_ok)} frei, {num(tr.n_warn)} unter Sollabstand, {num(tr.n_collision)} Kollision,{' '}
              {num(tr.n_unreachable)} unerreichbar
            </Text>
          ) : null}
          <Stack gap="xs" data-testid={`part-pattern-${p.part_id}`}>
            <PartPatternStats partId={p.part_id} />
            <LayerPreview partId={p.part_id} />
          </Stack>
          <Group gap="xs" wrap="wrap" align="center">
            <Button size="compact-sm" variant="default" leftSection={<PlayIcon size={12} />} onClick={() => onPlay(partId && g.members.some((m) => m.part_id === partId) ? partId : p.part_id)} data-testid={`part-play-${p.part_id}`}>
              Abspielen
            </Button>
            {copies > 0 ? <GroupMembers group={g} partId={partId} onSelect={onSelect} testid={`part-group-${p.part_id}`} /> : null}
          </Group>
        </Stack>
      ) : null}
    </Box>
  );
}

/**
 * „Module nach Geometrie“: je Gruppe gleicher Geometrie eine Zeile. Aufgeklappt ist die Gruppe des in 3D gezeigten
 * Moduls; ein Klick auf eine andere wählt deren Repräsentanten.
 */
export function ModuleGroups({
  run,
  groups,
  stale,
  partId,
  shownRep,
  onSelect,
  onPlay,
}: {
  run: RunData;
  groups: PartGroup<PartEntry>[];
  stale: boolean;
  partId: string | null;
  shownRep: string | null;
  onSelect: (partId: string) => void;
  onPlay: (partId: string) => void;
}) {
  const samples = Object.values(run.trajectory).reduce((a, t) => a + t.n, 0);
  const grouped = groups.length < run.summary.parts.length;
  return (
    <Stack gap="xs" component="section" aria-labelledby="part-list-title" data-testid="part-list" data-stale={stale}>
      <Group justify="space-between" align="baseline" gap="xs">
        <Text fw={600} id="part-list-title">
          {grouped ? `Module nach Geometrie (${groups.length})` : `Module (${run.summary.parts.length})`}
        </Text>
        <Text size="xs" c="dimmed" data-testid="samples-count">
          {num(samples)} Bahnpunkte geprüft
        </Text>
      </Group>
      {groups.map((g) => (
        <GroupRow key={g.rep.part_id} group={g} run={run} stale={stale} partId={partId} expanded={shownRep === g.rep.part_id} onSelect={onSelect} onPlay={onPlay} />
      ))}
    </Stack>
  );
}
