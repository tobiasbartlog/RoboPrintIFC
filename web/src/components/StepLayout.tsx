import { Box, Stack, Text, Title } from '@mantine/core';
import { useEffect, useRef, type ReactNode } from 'react';

const RULE = '1px solid var(--mantine-color-default-border)';

/**
 * Seitenleiste eines Schritts: Kopf (Titel und eine Statuszeile), Inhalt, der allein scrollt, und ein Fuß mit
 * der Hauptaktion, der immer sichtbar bleibt. Der Grund eines deaktivierten Knopfs steht im Fuß direkt darunter.
 */
export function StepLayout({
  testid,
  title,
  status,
  top,
  footer,
  scrollKey,
  children,
}: {
  testid: string;
  title: string;
  /** Ein Satz zum Stand des Schritts. */
  status?: ReactNode;
  /** Über dem Titel, z. B. ein Rückweg. */
  top?: ReactNode;
  footer?: ReactNode;
  /** Wechselt der Inhalt grundlegend (z. B. Ergebnis → Einstellungen), beginnt er wieder oben. */
  scrollKey?: string;
  children: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [scrollKey]);
  return (
    <Box data-testid={testid} style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Box component="header" px="lg" pt="md" pb="sm" style={{ flexShrink: 0, borderBottom: RULE }}>
        <Stack gap={4}>
          {top}
          <Title order={2} size="h3">
            {title}
          </Title>
          {status ? (
            <Text size="sm" c="dimmed" data-testid={`${testid}-status`}>
              {status}
            </Text>
          ) : null}
        </Stack>
      </Box>
      {/* Nur senkrecht scrollen: breite Inhalte (DRL-Vorschau) scrollen in ihrem eigenen Kasten. */}
      <Box ref={body} px="lg" py="md" data-testid={`${testid}-body`} style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        <Stack gap="md">{children}</Stack>
      </Box>
      {footer ? (
        <Box component="footer" px="lg" pt="sm" pb="md" data-testid={`${testid}-footer`} style={{ flexShrink: 0, borderTop: RULE, background: 'var(--mantine-color-body)' }}>
          {footer}
        </Box>
      ) : null}
    </Box>
  );
}
