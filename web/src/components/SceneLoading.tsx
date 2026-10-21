import { Box, Group, Loader, Paper, Stack, Text } from '@mantine/core';
import { useAppStore } from '../state/storeContext';
import { useDelayedFlag } from './timing';

const num = (n: number) => n.toLocaleString('de-DE');

/**
 * Ladeanzeige über der 3D-Ansicht, erst nach 0,3 s: im Schritt „Modell“, solange das Modell gelesen wird, sonst
 * solange die Bahn eines Moduls lädt. Die Szene bleibt gedimmt sichtbar, Klicks gehen durch.
 */
export function SceneLoading() {
  const step = useAppStore((s) => s.step);
  const projectBusy = useAppStore((s) => s.projectBusy);
  const projectName = useAppStore((s) => s.projectBusyName);
  const playbackLoading = useAppStore((s) => s.playbackLoading);
  const partId = useAppStore((s) => s.partId);
  const samples = useAppStore((s) => (s.partId ? (s.run?.trajectory[s.partId]?.n ?? null) : null));
  const kind = step === 'model' ? (projectBusy ? 'model' : null) : playbackLoading && partId ? 'trajectory' : null;
  const show = useDelayedFlag(kind !== null);
  if (!show || kind === null) return null;
  const title = kind === 'model' ? 'Modell wird gelesen' : `Bahn ${partId} wird geladen`;
  const sub = kind === 'model' ? projectName : samples !== null ? `${num(samples)} Bahnpunkte` : null;
  return (
    <Box
      data-testid="scene-loading"
      data-kind={kind}
      aria-busy
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        pointerEvents: 'none',
        background: 'color-mix(in srgb, var(--mantine-color-body) 45%, transparent)',
      }}
    >
      <Paper withBorder shadow="md" px="md" py="sm" role="status">
        <Group gap="sm" wrap="nowrap">
          <Loader size={20} />
          <Stack gap={0}>
            <Text fw={600}>{title}</Text>
            {sub ? (
              <Text size="xs" c="dimmed">
                {sub}
              </Text>
            ) : null}
          </Stack>
        </Group>
      </Paper>
    </Box>
  );
}
