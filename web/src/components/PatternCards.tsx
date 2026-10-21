import { Anchor, Box, SimpleGrid, Skeleton, Text, UnstyledButton } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import type { PatternPreview } from '../contracts';
import { patternCards, visibleCards, type PatternCard } from '../state/patternChoice';
import { usePatternStore, usePatternStoreApi } from '../state/patternContext';
import { segmentStyle } from '../state/patterns';

/** So viele Karten (zwei Reihen) stehen ohne „Alle zeigen“ da. */
const VISIBLE = 6;
const THUMB_H = 34;

const flip = (pts: readonly (readonly number[])[]) => pts.map((p) => `${p[0] ?? 0},${-(p[1] ?? 0)}`).join(' ');

/**
 * Kleine Vorschau eines Musters im Querschnitt (vom Kern gerechnet, Standardregler): Umriss blass, Bahn in den
 * Farben der Segmentarten wie in der Werkstatt.
 */
function Thumb({ preview }: { preview: PatternPreview | 'error' | undefined }) {
  if (preview === undefined) return <Skeleton h={THUMB_H} radius="sm" />;
  if (preview === 'error') {
    return (
      <svg viewBox="0 0 96 34" width="100%" height={THUMB_H} aria-hidden="true" style={{ display: 'block' }}>
        <rect x={2} y={2} width={92} height={30} rx={4} fill="none" strokeWidth={2} style={{ stroke: 'var(--mantine-color-default-border)' }} />
      </svg>
    );
  }
  const [x0, y0, x1, y1] = preview.outline.bounds;
  const pad = Math.max(x1 - x0, y1 - y0) * 0.03;
  return (
    <svg
      viewBox={`${x0 - pad} ${-y1 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`}
      width="100%"
      height={THUMB_H}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block' }}
    >
      {preview.outline.polygons.map((poly, i) => (
        <polygon key={`o${i}`} points={flip(poly.exterior)} fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" style={{ stroke: 'var(--mantine-color-default-border)' }} />
      ))}
      {preview.paths.flatMap((path, i) =>
        path.segments.map((s) => (
          <polyline
            key={`${i}-${s.index}`}
            points={flip(s.closed && s.points[0] ? [...s.points, s.points[0]] : s.points)}
            fill="none"
            strokeWidth={1.75}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ stroke: segmentStyle(s.kind).color }}
          />
        )),
      )}
    </svg>
  );
}

function Card({ card, selected, preview, onSelect }: { card: PatternCard; selected: boolean; preview: PatternPreview | 'error' | undefined; onSelect: () => void }) {
  return (
    <UnstyledButton
      onClick={onSelect}
      aria-pressed={selected}
      title={`${card.label} · ${card.role}`}
      data-testid={`pattern-choice-card-${card.selection === 'none' ? 'none' : card.thumb}`}
      data-selected={selected}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: selected ? 5 : 6,
        borderRadius: 'var(--mantine-radius-md)',
        border: selected ? '2px solid var(--mantine-primary-color-filled)' : '1px solid var(--mantine-color-default-border)',
        background: selected ? 'var(--mantine-primary-color-light)' : 'var(--mantine-color-body)',
        minWidth: 0,
      }}
    >
      <Thumb preview={preview} />
      <Box style={{ minWidth: 0 }}>
        <Text size="xs" fw={600} lh={1.25} lineClamp={2}>
          {card.short}
        </Text>
        <Text fz={11} c="dimmed" lh={1.25} truncate="end">
          {card.role}
        </Text>
      </Box>
    </UnstyledButton>
  );
}

/**
 * Musterwahl als Bildkarten: „Kein Muster“ und die Muster des Katalogs, jedes mit einer kleinen Vorschau. Zwei
 * Reihen sind sichtbar (die gewählte Karte immer), der Rest hinter „Alle n Muster zeigen“. Gespeicherte Vorlagen
 * stehen in der Auswahlliste darunter.
 */
export function PatternCards({ selection, onSelect }: { selection: string; onSelect: (selection: string) => void }) {
  const catalog = usePatternStore((s) => s.catalog);
  const thumbs = usePatternStore((s) => s.thumbs);
  const store = usePatternStoreApi();
  const [all, setAll] = useState(false);
  const cards = useMemo(() => patternCards(catalog), [catalog]);
  const shown = all ? cards : visibleCards(cards, selection, VISIBLE);
  const wanted = shown.map((c) => c.thumb).join('|');

  useEffect(() => {
    if (catalog) store.getState().loadThumbs(wanted.split('|'));
  }, [catalog, wanted, store]);

  if (!catalog) {
    return (
      <SimpleGrid cols={3} spacing={8} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} h={THUMB_H + 44} radius="md" />
        ))}
      </SimpleGrid>
    );
  }
  const hidden = cards.length - shown.length;
  return (
    <Box>
      <SimpleGrid cols={3} spacing={8} role="group" aria-label="Muster" data-testid="pattern-choice-cards">
        {shown.map((c) => (
          <Card key={c.selection} card={c} selected={c.selection === selection} preview={thumbs[c.thumb]} onSelect={() => c.selection !== selection && onSelect(c.selection)} />
        ))}
      </SimpleGrid>
      {cards.length > VISIBLE ? (
        <Anchor component="button" type="button" size="xs" mt={6} onClick={() => setAll((a) => !a)} aria-expanded={all} data-testid="pattern-choice-more">
          {all ? 'Weniger zeigen' : `Alle ${cards.length - 1} Muster zeigen (${hidden} weitere)`}
        </Anchor>
      ) : null}
    </Box>
  );
}
