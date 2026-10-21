import { ActionIcon, Badge, Box, Group, Loader, Select, Stack, Text } from '@mantine/core';
import { useId, useRef, type ReactNode } from 'react';
import { ErrorNote } from '../components/common';
import { AlertIcon, CheckIcon, PauseIcon, PlayIcon, SkipBackIcon, SkipForwardIcon, WarningIcon, XIcon } from '../components/icons';
import { useDelayedFlag } from '../components/timing';
import { useAppStore } from '../state/storeContext';
import { duration, sampleAt, type Status } from './clock';
import { DockLegend } from './DockLegend';
import { layerOf, statusText } from './findings';
import { STATUS_BADGE, clock } from './labels';
import { Timeline, TimelineSkeleton } from './Timeline';
import { useDockHeightVar, useLayerCount, usePlayerKeys, useShownTrajectory } from './usePlayer';

const SPEEDS = ['0.25', '0.5', '1', '2', '5', '10', '25'];

const STATUS_ICON: Record<Status, ReactNode> = {
  ok: <CheckIcon size={14} />,
  warn: <WarningIcon size={14} />,
  collision: <XIcon size={14} />,
  unreachable: <AlertIcon size={14} />,
};

/** Rahmen des Docks: über die volle Breite der Hauptfläche, oben abgesetzt, eigener leicht getönter Grund. */
function Frame({ ready, children }: { ready: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useDockHeightVar(ref);
  return (
    <Box
      ref={ref}
      component="section"
      aria-label="Wiedergabe"
      data-testid="player-panel"
      data-ready={ready}
      px="md"
      pt="sm"
      pb="sm"
      style={{ borderTop: '1px solid var(--mantine-color-default-border)', background: 'var(--app-dock-bg)' }}
    >
      {children}
    </Box>
  );
}

/**
 * Ohne Bahn: Fehler mit „Erneut versuchen“, sonst das Dock in voller Höhe mit Platzhaltern (lädt: Hinweis erst
 * nach 0,3 s; groß zeigt es die Szene). So springt die 3D-Ansicht beim Modulwechsel nicht.
 */
function Waiting() {
  const loading = useAppStore((s) => s.playbackLoading);
  const error = useAppStore((s) => s.playbackError);
  const errorDetail = useAppStore((s) => s.playbackErrorDetail);
  const partId = useAppStore((s) => s.partId);
  const runId = useAppStore((s) => s.run?.runId ?? null);
  const loadPlayback = useAppStore((s) => s.loadPlayback);
  const showLoading = useDelayedFlag(loading);
  if (error) {
    return <ErrorNote message={error} detail={errorDetail} testid="player-error" retry={runId && partId ? { onClick: () => void loadPlayback(runId, partId) } : undefined} />;
  }
  return (
    <Stack gap={8}>
      <Group gap="sm" wrap="nowrap">
        <Group gap={8} wrap="nowrap" aria-hidden>
          <ActionIcon variant="default" size={34} disabled tabIndex={-1}>
            <SkipBackIcon />
          </ActionIcon>
          <ActionIcon variant="filled" size={42} radius="xl" disabled tabIndex={-1}>
            <PlayIcon size={18} />
          </ActionIcon>
          <ActionIcon variant="default" size={34} disabled tabIndex={-1}>
            <SkipForwardIcon />
          </ActionIcon>
        </Group>
        <Group gap="xs" wrap="nowrap" data-testid="player-waiting">
          {loading ? (
            showLoading ? (
              <>
                <Loader size="xs" />
                <Text size="sm" c="dimmed">
                  Bahn {partId} wird geladen …
                </Text>
              </>
            ) : null
          ) : (
            <Text size="sm" c="dimmed">
              Erst rechts ein Modul wählen, dann hier abspielen.
            </Text>
          )}
        </Group>
      </Group>
      <TimelineSkeleton animate={loading} />
      <DockLegend />
    </Stack>
  );
}

/**
 * Wiedergabe-Dock unter der 3D-Ansicht: Transport, Zeit, Tempo und Befund zum Zeitpunkt, darunter Zeitleiste mit
 * Spuren und Legende. Alles kommt aus `sampleAt(t_s, t)`; es gibt keine zweite Zeitabbildung.
 */
export function PlayerPanel() {
  const t = useAppStore((s) => s.t);
  const playing = useAppStore((s) => s.playing);
  const speed = useAppStore((s) => s.speed);
  const play = useAppStore((s) => s.play);
  const pause = useAppStore((s) => s.pause);
  const setSpeed = useAppStore((s) => s.setSpeed);
  const scrub = useAppStore((s) => s.scrub);
  const selectCollision = useAppStore((s) => s.selectCollision);
  const tr = useShownTrajectory();
  const layers = useLayerCount(tr);
  const speedId = useId();
  usePlayerKeys(tr !== null);

  if (!tr) {
    return (
      <Frame ready={false}>
        <Waiting />
      </Frame>
    );
  }

  const end = duration(tr);
  const i = sampleAt(tr.t_s, t);
  const status = tr.status[i] ?? 'ok';

  return (
    <Frame ready>
      <Stack gap={8}>
        <Group gap="sm" wrap="wrap" style={{ rowGap: 6 }}>
          <Group gap={8} wrap="nowrap">
            <ActionIcon variant="default" size={34} aria-label="Zum Anfang" title="Zum Anfang (Pos1)" onClick={() => scrub(0)} data-testid="player-start">
              <SkipBackIcon />
            </ActionIcon>
            {/* Ein Knopf für beide Zustände: Der Fokus bleibt nach dem Klick auf ihm. */}
            <ActionIcon
              variant="filled"
              size={42}
              radius="xl"
              aria-label={playing ? 'Pause' : 'Abspielen'}
              title={playing ? 'Pause (Leertaste)' : 'Abspielen (Leertaste)'}
              onClick={playing ? pause : play}
              data-testid={playing ? 'player-pause' : 'player-play'}
            >
              {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </ActionIcon>
            <ActionIcon variant="default" size={34} aria-label="Zum Ende" title="Zum Ende (Ende)" onClick={() => scrub(end)} data-testid="player-end">
              <SkipForwardIcon />
            </ActionIcon>
          </Group>
          <Text size="sm" ff="monospace" style={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }} data-testid="player-time">
            {clock(t)} / {clock(end)} min
          </Text>
          <Group gap={6} wrap="nowrap">
            <Text component="label" htmlFor={speedId} size="sm" c="dimmed">
              Tempo
            </Text>
            <Select
              id={speedId}
              size="xs"
              w={84}
              data={SPEEDS.map((v) => ({ value: v, label: `${v.replace('.', ',')}×` }))}
              value={String(speed)}
              onChange={(v) => v && setSpeed(Number(v))}
              allowDeselect={false}
              comboboxProps={{ position: 'top' }}
              data-testid="player-speed"
            />
          </Group>
          <Box style={{ flex: 1 }} />
          <Group gap="sm" wrap="nowrap">
            <Badge size="lg" variant="light" color={STATUS_BADGE[status]} tt="none" leftSection={STATUS_ICON[status]} data-testid="dock-status" data-status={status}>
              {statusText(status, tr.d_mm[i])}
            </Badge>
            <Text size="sm" c="dimmed" style={{ whiteSpace: 'nowrap' }} data-testid="dock-layer">
              {layerOf(tr.layer[i] ?? 0, layers)}
            </Text>
          </Group>
        </Group>
        <Timeline trajectory={tr} t={t} layers={layers} onSeek={scrub} onCollision={selectCollision} />
        <DockLegend />
      </Stack>
    </Frame>
  );
}
