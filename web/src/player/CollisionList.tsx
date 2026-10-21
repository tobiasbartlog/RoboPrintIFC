import { Box, Button, Stack, Text, UnstyledButton } from '@mantine/core';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { ChevronIcon } from '../components/icons';
import type { Trajectory } from '../contracts';
import { useAppStore } from '../state/storeContext';
import { collisionRanges, sampleAt, type CollisionRange } from './clock';
import { layerSpan, percent, unreachableRanges, warnGroups, type UnreachableRange, type WarnGroup } from './findings';
import { STATUS_COLOR, clock, linkLabel, mm, obstacleLabel } from './labels';

/** So viele Einträge je Liste sind sofort sichtbar; der Rest hinter „Alle n zeigen“. */
const CAP = 5;

type Tone = 'red' | 'yellow' | 'gray';
const ACCENT: Record<Tone, string> = { red: STATUS_COLOR.collision, yellow: STATUS_COLOR.warn, gray: STATUS_COLOR.unreachable };

interface ItemProps {
  title: string;
  text: string;
  tone: Tone;
  active: boolean;
  onClick: () => void;
  testid: string;
  data?: Record<`data-${string}`, string | number>;
}

/** Ein Befund als Knopf: Farbbalken, Ursache, eine Zeile Details; ein Klick springt hin und pausiert. */
const Item = memo(function Item({ title, text, tone, active, onClick, testid, data }: ItemProps) {
  return (
    <UnstyledButton
      onClick={onClick}
      data-testid={testid}
      data-active={active}
      aria-current={active || undefined}
      title="Hinspringen und pausieren"
      {...data}
      style={{
        display: 'flex',
        alignItems: 'stretch',
        gap: 10,
        width: '100%',
        padding: '8px 10px 8px 8px',
        borderRadius: 'var(--mantine-radius-md)',
        border: `1px solid ${active ? `var(--mantine-color-${tone}-outline)` : 'var(--mantine-color-default-border)'}`,
        background: active ? `var(--mantine-color-${tone}-light)` : 'var(--mantine-color-body)',
      }}
    >
      <Box aria-hidden w={4} style={{ borderRadius: 2, background: ACCENT[tone], flexShrink: 0 }} />
      <Box style={{ flex: 1, minWidth: 0 }}>
        <Text size="sm" fw={600}>
          {title}
        </Text>
        <Text size="xs" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {text}
        </Text>
      </Box>
      <Box style={{ alignSelf: 'center', color: 'var(--mantine-color-dimmed)' }}>
        <ChevronIcon size={14} />
      </Box>
    </UnstyledButton>
  );
});

/** Überschrift mit Anzahl, optionaler Satz, Einträge (gekappt) und „Alle n zeigen“. */
function Section({ testid, title, count, note, items }: { testid: string; title: string; count: number; note?: ReactNode; items: ReactNode[] }) {
  const [all, setAll] = useState(false);
  return (
    <Stack gap={6} component="section" data-testid={testid} data-count={count} aria-label={title}>
      <Text fw={600} size="sm" data-testid={`${testid.replace(/-list$/, '')}-title`}>
        {title} ({count})
      </Text>
      {note}
      {all ? items : items.slice(0, CAP)}
      {items.length > CAP ? (
        <Button variant="subtle" size="compact-sm" onClick={() => setAll((a) => !a)} data-testid={`${testid}-more`} style={{ alignSelf: 'flex-start' }}>
          {all ? 'Weniger zeigen' : `Alle ${items.length} zeigen`}
        </Button>
      ) : null}
    </Stack>
  );
}

/** Index des Bereichs, der t enthält (Bereiche sind nach t0 sortiert), sonst −1. */
function activeRange(ranges: readonly { t0: number; t1: number }[], t: number): number {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const r = ranges[mid]!;
    if (t < r.t0) hi = mid - 1;
    else if (t >= r.t1) lo = mid + 1;
    else return mid;
  }
  return -1;
}

interface ListProps {
  trajectory: Trajectory;
  layers: number;
}

/** Liste „Kollisionen (n)“: ein Eintrag je zusammenhängendem Kollisionsbereich, in Zeitfolge. */
export function CollisionList({ trajectory: tr, layers, onSelect }: ListProps & { onSelect: (c: CollisionRange) => void }) {
  const ranges = useMemo(() => collisionRanges(tr), [tr]);
  const activeIdx = useAppStore((s) => activeRange(ranges, s.t));
  const items = ranges.map((c, k) => (
    <Item
      key={k}
      title={`${linkLabel(c.link)} ↔ ${obstacleLabel(c.obstacle)}`}
      text={`${layerSpan(tr.layer[c.i0] ?? 0, tr.layer[c.i1] ?? 0, layers)} · min. ${mm(c.dMin)} · ${clock(c.t0)}–${clock(c.t1)} min`}
      tone="red"
      active={k === activeIdx}
      onClick={() => onSelect(c)}
      testid={`collision-item-${k}`}
      data={{ 'data-link': c.link, 'data-obstacle': c.obstacle, 'data-t': c.tMin }}
    />
  ));
  return (
    <Section
      testid="collision-list"
      title="Kollisionen"
      count={ranges.length}
      note={
        ranges.length === 0 ? (
          <Text size="sm" c="dimmed">
            Keine Kollision in diesem Modul.
          </Text>
        ) : null
      }
      items={items}
    />
  );
}

type Jump = (t: number, focus: [number, number, number] | null) => void;

/** Liste „Unter dem Sollabstand (n)“: je Ursache ein Eintrag, die häufigste zuerst. Nur, wenn es welche gibt. */
export function WarnList({ trajectory: tr, layers, onSelect }: ListProps & { onSelect: Jump }) {
  const groups = useMemo(() => warnGroups(tr), [tr]);
  // Aktiv ist die Ursache, deren Paar das Sample zu t trägt, solange es unter dem Sollabstand liegt.
  const activeKey = useAppStore((s) => {
    const i = sampleAt(tr.t_s, s.t);
    const p = tr.pair[i];
    return tr.status[i] === 'warn' && p ? `${p[0]}|${p[1]}` : null;
  });
  if (groups.length === 0) return null;
  const ranges = (g: WarnGroup) => (g.ranges === 1 ? '' : ` · ${g.ranges} Bereiche`);
  const items = groups.map((g, k) => (
    <Item
      key={`${g.link}|${g.obstacle}`}
      title={`${linkLabel(g.link)} ↔ ${obstacleLabel(g.obstacle)}`}
      text={`${layerSpan(g.layer0, g.layer1, layers)} · min. ${mm(g.dMin)} · ${clock(g.t0)}–${clock(g.t1)} min${ranges(g)}`}
      tone="yellow"
      active={activeKey === `${g.link}|${g.obstacle}`}
      onClick={() => onSelect(g.tMin, g.focus)}
      testid={`warn-item-${k}`}
      data={{ 'data-link': g.link, 'data-obstacle': g.obstacle, 'data-t': g.tMin }}
    />
  ));
  return <Section testid="warn-list" title="Unter dem Sollabstand" count={groups.length} items={items} />;
}

/** Liste „Unerreichbar (n)“: Bereiche ohne gültige Gelenklösung, mit ihrem Anteil an der Bahn. Nur, wenn es welche gibt. */
export function UnreachableList({ trajectory: tr, layers, onSelect }: ListProps & { onSelect: Jump }) {
  const { ranges, share } = useMemo(() => unreachableRanges(tr), [tr]);
  const activeIdx = useAppStore((s) => activeRange(ranges, s.t));
  if (ranges.length === 0) return null;
  const points = (r: UnreachableRange) => (r.samples === 1 ? '1 Bahnpunkt' : `${r.samples.toLocaleString('de-DE')} Bahnpunkte`);
  const items = ranges.map((r, k) => (
    <Item
      key={k}
      title={layerSpan(r.layer0, r.layer1, layers)}
      text={`${points(r)} · ${clock(r.t0)}–${clock(r.t1)} min`}
      tone="gray"
      active={k === activeIdx}
      onClick={() => onSelect(r.t0, r.focus)}
      testid={`unreachable-item-${k}`}
      data={{ 'data-t': r.t0 }}
    />
  ));
  return (
    <Section
      testid="unreachable-list"
      title="Unerreichbar"
      count={ranges.length}
      note={
        <Text size="sm" c="dimmed" data-testid="unreachable-share">
          {percent(share)} der Bahn hat keine gültige Armstellung. Unerreichbar zählt weder als Kollision noch als frei.
        </Text>
      }
      items={items}
    />
  );
}
