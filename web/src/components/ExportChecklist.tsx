import { Checkbox, Group, List, Stack, Text } from '@mantine/core';
import { countAssumptions, dialectOf, preflightItems } from '../state/exportPlan';
import { DEFAULT_PARAMS } from '../state/params';
import { useAppStore } from '../state/storeContext';

/**
 * „Vor dem ersten Druck“: Punkte aus dem Programmkopf und SPEC §13 zum Abhaken. Die Haken gelten für diese Sitzung
 * (Store, nicht gespeichert) und sperren nichts; sie sind eine Gedächtnisstütze am Gerät.
 */
export function ExportChecklist() {
  const run = useAppStore((s) => s.run);
  const dialect = useAppStore((s) => dialectOf(s.params));
  const checks = useAppStore((s) => s.exportChecks);
  const setCheck = useAppStore((s) => s.setExportCheck);
  if (!run) return null;
  const tcp = String(run.summary.params?.tcp_name ?? DEFAULT_PARAMS.tcp_name);
  const items = preflightItems(dialect, tcp, countAssumptions(run.summary.assumptions));
  const done = items.filter((i) => checks[i.id]).length;
  const all = done === items.length;
  return (
    <Stack gap={8} component="section" aria-labelledby="export-checklist-title" data-testid="export-checklist">
      <Group justify="space-between" gap="xs">
        <Text component="h3" id="export-checklist-title" fw={600} size="sm" m={0}>
          Vor dem ersten Druck
        </Text>
        <Text size="xs" c={all ? 'var(--mantine-color-green-text)' : 'dimmed'} data-testid="export-checklist-count" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {all ? 'alles erledigt' : `${done} von ${items.length} erledigt`}
        </Text>
      </Group>
      {items.map((it) => (
        <Checkbox
          key={it.id}
          checked={checks[it.id] === true}
          onChange={(e) => setCheck(it.id, e.currentTarget.checked)}
          label={it.label}
          description={it.hint}
          data-testid={`export-check-${it.id}`}
          wrapperProps={it.id === 'dry-run' ? { 'data-testid': 'export-dry-run-note' } : undefined}
        />
      ))}
    </Stack>
  );
}

/** Annahmen des Laufs (SPEC §10), wie sie auch im Kopf jedes Programms stehen. */
export function ExportAssumptions() {
  const assumptions = useAppStore((s) => s.run?.summary.assumptions ?? []);
  if (assumptions.length === 0) return null;
  return (
    <Stack gap={4} component="section" aria-labelledby="export-assumptions-title" data-testid="export-assumptions">
      <Text component="h3" id="export-assumptions-title" fw={600} size="sm" m={0}>
        Annahmen in diesem Lauf
      </Text>
      <Text size="xs" c="dimmed">
        Werte mit A sind vorläufig und am Gerät zu bestätigen. Sie stehen auch im Kopf jedes Programms.
      </Text>
      <List size="xs" spacing={2}>
        {assumptions.map((a, i) => (
          <List.Item key={i}>{a}</List.Item>
        ))}
      </List>
    </Stack>
  );
}
