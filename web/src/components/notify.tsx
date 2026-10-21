/**
 * Meldungen unten rechts (Mantine Notifications) nach einer Regel: nur für Ereignisse, die nicht dort passieren,
 * wo man gerade hinschaut (eine Rechnung endet, während man in einem anderen Schritt ist; eine Aktion wechselt
 * die Ansicht). Erfolg und Hinweis schließen sich selbst, Warnungen später, Fehler bleiben stehen. Jede Meldung
 * sagt, was passiert ist, und bietet den nächsten Handgriff an; Rohtext nur ausklappbar.
 */
import { Box, Button, Collapse, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import { notifications, type NotificationData } from '@mantine/notifications';
import { useState, type ReactNode } from 'react';
import { AlertIcon, CheckIcon, InfoIcon, WarningIcon } from './icons';

export type ToastKind = 'success' | 'warning' | 'error' | 'info';

/** Anzeigedauer je Art (ms); `false` = bleibt, bis man sie schließt. */
export const TOAST_AUTO_CLOSE: Record<ToastKind, number | false> = { success: 5000, info: 5000, warning: 8000, error: false };

const COLOR: Record<ToastKind, string> = { success: 'green', info: 'blue', warning: 'orange', error: 'red' };

const ICON: Record<ToastKind, ReactNode> = {
  success: <CheckIcon size={14} />,
  info: <InfoIcon size={16} />,
  warning: <WarningIcon size={14} />,
  error: <AlertIcon size={16} />,
};

export interface ToastAction {
  label: string;
  onClick: () => void;
  /** Meldung bleibt nach dem Klick stehen, z. B. „Jetzt versuchen“, solange der Zustand andauert. */
  keep?: boolean;
}

export interface ToastSpec {
  /** Feste Kennung, z. B. je Job; ohne Angabe eine neue. */
  id?: string;
  kind: ToastKind;
  title: string;
  message?: string | null;
  /** Rohe Meldung (API, Server), nur ausklappbar. */
  detail?: string | null;
  /** Nächster Handgriff, z. B. „Ergebnis ansehen“ oder „Rückgängig“. */
  action?: ToastAction;
  /** Erneut versuchen (bei Fehlern). */
  retry?: ToastAction;
  /** Testkennung des Inhalts; Standard `toast-<kind>`. */
  testid?: string;
}

let counter = 0;

function ToastBody({ id, spec }: { id: string; spec: ToastSpec }) {
  const [open, setOpen] = useState(false);
  const run = (a: ToastAction) => () => {
    if (!a.keep) notifications.hide(id);
    a.onClick();
  };
  const testid = spec.testid ?? `toast-${spec.kind}`;
  const hasRow = spec.action || spec.retry || spec.detail;
  return (
    <Stack gap={6} data-testid={testid} data-kind={spec.kind}>
      {spec.message ? (
        <Text size="sm" c="dimmed" data-testid={`${testid}-message`}>
          {spec.message}
        </Text>
      ) : null}
      {hasRow ? (
        <Group gap="xs" wrap="wrap">
          {spec.action ? (
            <Button size="compact-sm" variant="light" color={COLOR[spec.kind]} onClick={run(spec.action)} data-testid={`${testid}-action`}>
              {spec.action.label}
            </Button>
          ) : null}
          {spec.retry ? (
            <Button size="compact-sm" variant="default" onClick={run(spec.retry)} data-testid={`${testid}-retry`}>
              {spec.retry.label}
            </Button>
          ) : null}
          {spec.detail ? (
            <UnstyledButton onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid={`${testid}-toggle`}>
              <Text size="xs" c="dimmed" td="underline">
                {open ? 'Details ausblenden' : 'Details anzeigen'}
              </Text>
            </UnstyledButton>
          ) : null}
        </Group>
      ) : null}
      {spec.detail ? (
        <Collapse in={open}>
          <Box component="pre" m={0} p={6} fz="xs" ff="monospace" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', borderRadius: 4, background: 'var(--mantine-color-default-hover)' }}>
            {spec.detail}
          </Box>
        </Collapse>
      ) : null}
    </Stack>
  );
}

/** Daten für `notifications.show` nach der Regel oben (rein, testbar). */
export function toastData(spec: ToastSpec): NotificationData & { id: string } {
  const id = spec.id ?? `toast-${++counter}`;
  return {
    id,
    title: spec.title,
    message: <ToastBody id={id} spec={spec} />,
    color: COLOR[spec.kind],
    icon: ICON[spec.kind],
    autoClose: TOAST_AUTO_CLOSE[spec.kind],
    withCloseButton: true,
    closeButtonProps: { 'aria-label': 'Meldung schließen' },
    // Mehrzeilige Meldungen: Symbol und Schließen stehen an der Überschrift, nicht in der Mitte.
    styles: { icon: { alignSelf: 'flex-start', marginTop: 2 }, closeButton: { alignSelf: 'flex-start' } },
  };
}

/** Zeigt eine Meldung und liefert ihre Kennung. */
export function notify(spec: ToastSpec): string {
  const data = toastData(spec);
  notifications.show(data);
  return data.id;
}
