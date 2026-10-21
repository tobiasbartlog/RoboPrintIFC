import { Box, Skeleton, Slider, Text, UnstyledButton } from '@mantine/core';
import { Fragment, memo, useMemo, useRef, type CSSProperties, type MouseEvent, type Ref } from 'react';
import type { Trajectory } from '../contracts';
import { collisionRanges, duration, kindSegments, layerSegments, statusSegments, type CollisionRange, type Kind, type Segment, type Status } from './clock';
import { layerSpan } from './findings';
import { KIND_COLOR, KIND_LABEL, STATUS_COLOR, STATUS_LABEL, clock, linkLabel, mm, obstacleLabel } from './labels';

interface TimelineProps {
  trajectory: Trajectory;
  t: number;
  /** Schichten des Moduls, für die Beschriftung der Marken. */
  layers: number;
  /** Klick oder Ziehen auf Zeitleiste und Spuren: setzt die Uhr. */
  onSeek: (t: number) => void;
  /** Klick auf eine Kollisionsmarke: pausiert beim kritischsten Sample (wie die Liste). */
  onCollision: (c: CollisionRange) => void;
}

/** Breite der Spurbeschriftung (px); Spuren, Regler und Cursor teilen sich die zweite Spalte. */
export const LANE_LABEL_W = 76;
const LANE_GAP = 10;
const TRACK_H = 14;
const MARK_H = 14;
const SCRUB_H = 20;
/** Hintergrund der Spuren: Bahn ohne Befund („frei“). */
export const TRACK_BG = 'var(--mantine-color-default-border)';

function TrackImpl<V>({
  testid,
  row,
  segs,
  end,
  color,
  title,
  laneRef,
}: {
  testid: string;
  row: number;
  segs: Segment<V>[];
  end: number;
  color: (v: V, idx: number) => string;
  title: (s: Segment<V>) => string;
  laneRef?: Ref<HTMLDivElement>;
}) {
  return (
    <Box
      ref={laneRef}
      data-testid={testid}
      data-lane
      style={{ gridRow: row, gridColumn: 2, position: 'relative', height: TRACK_H, background: TRACK_BG, borderRadius: 3, overflow: 'hidden', cursor: 'pointer' }}
    >
      {segs.map((s, k) => (
        <div
          key={k}
          title={title(s)}
          data-value={String(s.value)}
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${(s.t0 / end) * 100}%`,
            // Mindestbreite, damit kurze Bereiche (einzelne Samples) sichtbar bleiben.
            width: `max(3px, ${((s.t1 - s.t0) / end) * 100}%)`,
            background: color(s.value, k),
          }}
        />
      ))}
    </Box>
  );
}

// Die Balken hängen nur an der Trajektorie, nicht an t: memoisiert, damit ein Uhrschritt bei
// zehntausenden Samples nur den Cursor bewegt.
const Track = memo(TrackImpl) as typeof TrackImpl;

const range = (s: { t0: number; t1: number }) => `${clock(s.t0)}–${clock(s.t1)} min`;
const kindColor = (v: Segment<Kind>['value']) => KIND_COLOR[v];
const kindTitle = (s: Segment<Kind>) => `${KIND_LABEL[s.value]} ${range(s)}`;
const statusColor = (v: Status) => STATUS_COLOR[v];
const statusTitle = (s: Segment<Status>) => `${STATUS_LABEL[s.value]} ${range(s)}`;
const layerColor = (v: number) => (v % 2 === 0 ? 'var(--mantine-color-gray-4)' : 'var(--mantine-color-gray-6)');
const layerTitle = (s: Segment<number>) => `Schicht ${s.value} fertig ${range(s)}`;

function Label({ row, children }: { row: number; children: string }) {
  return (
    <Text size="xs" c="dimmed" style={{ gridRow: row, gridColumn: 1 }}>
      {children}
    </Text>
  );
}

/** Marken der Kollisionsbereiche über den Spuren; ein Klick pausiert dort wie ein Eintrag der Liste. */
const Markers = memo(function Markers({ ranges, end, layers, row, onCollision }: { ranges: CollisionRange[]; end: number; layers: number; row: number; onCollision: (c: CollisionRange) => void }) {
  return (
    <Box data-testid="timeline-markers" data-count={ranges.length} style={{ gridRow: row, gridColumn: 2, position: 'relative', height: MARK_H }}>
      {ranges.length === 0 ? (
        <Text size="xs" c="dimmed" lh={`${MARK_H}px`}>
          keine
        </Text>
      ) : null}
      {ranges.map((c, k) => {
        const what = `Kollision ${linkLabel(c.link)} ↔ ${obstacleLabel(c.obstacle)}, ${layerSpan(c.layer, c.layer, layers)}, min. ${mm(c.dMin)}, bei ${clock(c.tMin)} min`;
        return (
          <UnstyledButton
            key={k}
            onClick={() => onCollision(c)}
            aria-label={`${what}: hinspringen und pausieren`}
            title={what}
            data-testid={`timeline-collision-${k}`}
            data-t={c.tMin}
            style={{ position: 'absolute', left: `${(c.tMin / end) * 100}%`, top: 0, width: 16, height: MARK_H, marginLeft: -8, display: 'grid', placeItems: 'center', borderRadius: 3 }}
          >
            <svg width="12" height="10" viewBox="0 0 12 10" aria-hidden="true">
              <path d="M1 1h10l-5 8z" fill="var(--mantine-color-red-filled)" stroke="var(--mantine-color-body)" strokeWidth="1" strokeLinejoin="round" />
            </svg>
          </UnstyledButton>
        );
      })}
    </Box>
  );
});

/**
 * Zeitleiste über die volle Breite: Regler „Zeit“, Kollisionsmarken, dann Bereichs-Balken für Bewegungsart,
 * auffällige Status-Bereiche (warn, collision, unreachable) und eine Spur je Schicht. Ein Klick in eine Spur
 * setzt die Uhr; der Cursor läuft über alle Spuren.
 */
export function Timeline({ trajectory, t, layers, onSeek, onCollision }: TimelineProps) {
  const end = Math.max(duration(trajectory), 1e-9);
  const kinds = useMemo(() => kindSegments(trajectory), [trajectory]);
  const status = useMemo(() => statusSegments(trajectory), [trajectory]);
  const layerSegs = useMemo(() => layerSegments(trajectory), [trajectory]);
  const collisions = useMemo(() => collisionRanges(trajectory), [trajectory]);
  const lane = useRef<HTMLDivElement>(null);

  // Die Zeile der Kollisionsmarken steht immer, damit das Dock beim Modulwechsel nicht springt.
  const markerRow = 2;
  const first = 3;

  function click(e: MouseEvent<HTMLDivElement>) {
    if (!(e.target instanceof Element) || !e.target.closest('[data-lane]') || !lane.current) return;
    const r = lane.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / Math.max(1, r.width);
    if (x >= 0 && x <= 1) onSeek(x * end);
  }

  const frac = Math.min(1, Math.max(0, t / end));
  const grid: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `${LANE_LABEL_W}px minmax(0, 1fr)`,
    columnGap: LANE_GAP,
    rowGap: 5,
    alignItems: 'center',
  };

  return (
    <Box data-testid="timeline" style={grid} onClick={click}>
      <Label row={1}>Zeit</Label>
      <Box style={{ gridRow: 1, gridColumn: 2, height: SCRUB_H, display: 'flex', alignItems: 'center' }}>
        <Slider
          style={{ flex: 1 }}
          size="sm"
          min={0}
          max={end}
          step={Math.max(end / 4000, 0.001)}
          value={Math.min(t, end)}
          onChange={onSeek}
          label={(v) => `${clock(v)} min`}
          aria-label="Zeit"
          data-testid="player-scrubber"
        />
      </Box>
      <Label row={markerRow}>Kollision</Label>
      <Markers ranges={collisions} end={end} layers={layers} row={markerRow} onCollision={onCollision} />
      <Label row={first}>Bewegung</Label>
      <Track testid="timeline-kind" row={first} segs={kinds} end={end} color={kindColor} title={kindTitle} laneRef={lane} />
      <Label row={first + 1}>Status</Label>
      <Track testid="timeline-status" row={first + 1} segs={status} end={end} color={statusColor} title={statusTitle} />
      <Label row={first + 2}>Schicht</Label>
      <Track testid="timeline-layer" row={first + 2} segs={layerSegs} end={end} color={layerColor} title={layerTitle} />
      {/* Cursor über die drei Spuren: eigenes Gitterfeld, Klicks gehen durch. */}
      <Box aria-hidden style={{ gridRow: `${first} / ${first + 3}`, gridColumn: 2, alignSelf: 'stretch', position: 'relative', pointerEvents: 'none' }}>
        <div
          data-testid="timeline-cursor"
          style={{ position: 'absolute', top: -3, bottom: -3, left: `calc(${frac * 100}% - 1px)`, width: 2, borderRadius: 1, background: 'var(--mantine-color-text)' }}
        />
      </Box>
    </Box>
  );
}

const LANES = ['Bewegung', 'Status', 'Schicht'] as const;

/** Platzhalter in derselben Höhe wie die Zeitleiste, solange die Bahn lädt: Das Dock springt nicht. */
export function TimelineSkeleton({ animate }: { animate: boolean }) {
  const grid: CSSProperties = { display: 'grid', gridTemplateColumns: `${LANE_LABEL_W}px minmax(0, 1fr)`, columnGap: LANE_GAP, rowGap: 5, alignItems: 'center' };
  return (
    <Box data-testid="timeline-skeleton" style={grid} aria-hidden>
      <Label row={1}>Zeit</Label>
      <Box style={{ gridRow: 1, gridColumn: 2, height: SCRUB_H, display: 'flex', alignItems: 'center' }}>
        <Skeleton height={4} radius={2} animate={animate} />
      </Box>
      <Label row={2}>Kollision</Label>
      <Box style={{ gridRow: 2, gridColumn: 2, height: MARK_H }} />
      {LANES.map((l, k) => (
        <Fragment key={l}>
          <Label row={3 + k}>{l}</Label>
          <Skeleton style={{ gridRow: 3 + k, gridColumn: 2 }} height={TRACK_H} radius={3} animate={animate} />
        </Fragment>
      ))}
    </Box>
  );
}
