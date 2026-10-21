import { Group, Stack, Text, UnstyledButton } from '@mantine/core';
import type { PartEntry } from '../contracts';
import type { PartGroup } from '../state/partGroups';
import { CATEGORY_LABEL, moduleCategory } from '../state/runResult';
import type { RunData } from '../state/store';
import { GroupMembers } from './GroupMembers';
import { CategoryMark } from './ModuleGroups';

interface Props {
  run: RunData;
  groups: PartGroup<PartEntry>[];
  /** Gewähltes Modul (auch eine Kopie) und der Repräsentant seiner Gruppe. */
  partId: string | null;
  rep: string | null;
  stale: boolean;
  onSelect: (partId: string) => void;
}

/**
 * Modulwahl der Simulation: je Geometrie ein Chip mit Statusmarke und Anzahl gleicher Module. Darunter die Kopien
 * der gewählten Gruppe zum Einzelwählen und welches Modul gerade läuft.
 */
export function ModuleChips({ run, groups, partId, rep, stale, onSelect }: Props) {
  const parts = run.summary.parts;
  const group = groups.find((g) => g.rep.part_id === rep) ?? null;
  return (
    <Stack gap={8} component="section" aria-labelledby="sim-modules-title">
      <Text fw={600} size="sm" id="sim-modules-title">
        Modul
      </Text>
      {groups.length < parts.length ? (
        <Text size="sm" c="dimmed" data-testid="sim-group-note">
          {parts.length} Module, {groups.length} verschiedene Geometrien. Gleiche Geometrie heißt gleiche Bahn und gleiches
          Prüfergebnis.
        </Text>
      ) : null}
      <Group gap={6} role="group" aria-label="Modul" data-testid="sim-part-select">
        {groups.map((g) => {
          const id = g.rep.part_id;
          const selected = rep === id;
          const n = g.members.length;
          const category = moduleCategory(g.rep, run.trajectory[id]);
          return (
            <UnstyledButton
              key={id}
              onClick={() => onSelect(id)}
              aria-pressed={selected}
              aria-label={`${id}${n > 1 ? ` und ${n - 1} gleiche` : ''}: ${stale ? 'veraltet' : CATEGORY_LABEL[category]}`}
              title={stale ? 'Ergebnis veraltet' : CATEGORY_LABEL[category]}
              data-testid={`sim-part-${id}`}
              data-selected={selected}
              data-category={category}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 32,
                padding: '0 12px 0 7px',
                borderRadius: 16,
                fontSize: 'var(--mantine-font-size-sm)',
                fontWeight: selected ? 600 : 400,
                border: `1px solid ${selected ? 'var(--mantine-primary-color-filled)' : 'var(--mantine-color-default-border)'}`,
                boxShadow: selected ? '0 0 0 1px var(--mantine-primary-color-filled)' : undefined,
                background: selected ? 'var(--mantine-primary-color-light)' : 'var(--mantine-color-body)',
                color: selected ? 'var(--mantine-primary-color-light-color)' : undefined,
              }}
            >
              <CategoryMark category={category} stale={stale} size={18} />
              {id}
              {n > 1 ? (
                <Text span size="xs" c="dimmed" fw={400}>
                  ×{n}
                </Text>
              ) : null}
            </UnstyledButton>
          );
        })}
      </Group>
      {group && group.members.length > 1 ? <GroupMembers group={group} partId={partId} onSelect={onSelect} testid={`sim-group-${group.rep.part_id}`} /> : null}
      <Text size="sm" data-testid="sim-selected">
        Gezeigt: {partId ?? 'kein Modul'}
        {partId !== null && rep !== null && rep !== partId ? ` (gleiche Geometrie wie ${rep})` : ''}
      </Text>
    </Stack>
  );
}
