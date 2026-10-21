import { Box, Button, Code, Collapse, Group, Loader, Paper, Stack, Text, Title, UnstyledButton } from '@mantine/core';
import { useEffect, useState, type ReactNode } from 'react';
import { useAppStore, useAppStoreApi } from '../state/storeContext';
import { Logo } from './AppHeader';
import { ServerIcon } from './icons';
import { useDelayedFlag } from './timing';

/** Abstand der automatischen Wiederholung, solange der Rechenkern nicht antwortet (ms). */
export const RETRY_MS = 5000;

/** Adresse derselben Seite im Fake-Betrieb (`?fake=1`, Beispieldaten ohne Rechenkern); andere Parameter bleiben. */
export function fakeUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.set('fake', '1');
  return url.toString();
}

function Frame({ testid, children }: { testid: string; children: ReactNode }) {
  return (
    <Box data-testid={testid} style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16, background: 'var(--mantine-color-body)' }}>
      <Stack gap="lg" w="100%" maw={440}>
        <Group gap={10} wrap="nowrap">
          <Logo size={32} />
          <Title order={1} size="h3">
            RoboPrintIFC
          </Title>
        </Group>
        {children}
      </Stack>
    </Box>
  );
}

/** Erst nach 0,3 s sichtbar: Antwortet der Rechenkern schnell, erscheint die App ohne Zwischenbild. */
function Splash() {
  const show = useDelayedFlag(true);
  if (!show) return <Box style={{ minHeight: '100vh', background: 'var(--mantine-color-body)' }} />;
  return (
    <Frame testid="app-splash">
      <Group gap={10} wrap="nowrap" role="status">
        <Loader size={18} />
        <Text>Rechenkern wird verbunden …</Text>
      </Group>
    </Frame>
  );
}

function Down() {
  const busy = useAppStore((s) => s.connectionBusy);
  const error = useAppStore((s) => s.connectionError);
  const check = useAppStore((s) => s.checkConnection);
  const [open, setOpen] = useState(false);
  // Von selbst erneut versuchen, solange die Seite offen ist; ein Klick auf „Erneut versuchen“ geht sofort.
  useEffect(() => {
    if (busy) return;
    const timer = setTimeout(() => void check(), RETRY_MS);
    return () => clearTimeout(timer);
  }, [busy, check]);
  return (
    <Frame testid="connection-down">
      <Paper withBorder p="lg" role="alert">
        <Stack gap="sm" align="flex-start">
          <Box
            aria-hidden
            style={{ width: 40, height: 40, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'var(--mantine-color-red-light)', color: 'var(--mantine-color-red-text)' }}
          >
            <ServerIcon size={22} />
          </Box>
          <Text fw={700} size="lg">
            Rechenkern nicht erreichbar
          </Text>
          <Text size="sm">
            Die Oberfläche läuft, aber der Rechenkern (API auf Port 8765) antwortet nicht. Im Projektordner <Code>scripts/dev.ps1</Code> starten
            (Linux und macOS: <Code>scripts/dev.sh</Code>), dann erneut versuchen.
          </Text>
          <Group gap="xs">
            <Button onClick={() => void check()} loading={busy} data-testid="connection-retry">
              Erneut versuchen
            </Button>
            <Button variant="default" component="a" href={fakeUrl(window.location.href)} data-testid="connection-fake">
              Mit Beispieldaten weiter
            </Button>
          </Group>
          <Text size="xs" c="dimmed">
            Neuer Versuch automatisch alle {RETRY_MS / 1000} s. Die Beispieldaten zeigen einen fertigen Lauf ohne Rechenkern.
          </Text>
          {error ? (
            <>
              <UnstyledButton onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="connection-detail-toggle">
                <Text size="xs" c="dimmed" td="underline">
                  {open ? 'Details ausblenden' : 'Details anzeigen'}
                </Text>
              </UnstyledButton>
              <Collapse in={open}>
                <Code block data-testid="connection-detail">
                  {error}
                </Code>
              </Collapse>
            </>
          ) : null}
        </Stack>
      </Paper>
    </Frame>
  );
}

/**
 * Startprüfung: Die App erscheint erst, wenn der Rechenkern antwortet. Dauert das länger als 0,3 s, steht ein
 * ruhiger Startbildschirm da; antwortet er nicht, eine Seite mit Startbefehl, „Erneut versuchen“ und dem Weg zu
 * den Beispieldaten. Fällt der Rechenkern später aus, melden die einzelnen Schritte das selbst.
 */
export function ConnectionGate({ children }: { children: ReactNode }) {
  const connection = useAppStore((s) => s.connection);
  const store = useAppStoreApi();
  useEffect(() => {
    // Nur beim Start; spätere Prüfungen löst die Fehlerseite aus.
    if (store.getState().connection === 'unknown') void store.getState().checkConnection();
  }, [store]);
  if (connection === 'ok') return <>{children}</>;
  return connection === 'down' ? <Down /> : <Splash />;
}
