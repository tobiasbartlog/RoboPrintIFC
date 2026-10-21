import { Alert, Anchor, Box, Button, Collapse, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { GOTO_LABEL, type StepId, type StepStatus } from '../state/stepper';
import { splitMessage } from '../state/stepSummary';
import { useAppStore } from '../state/storeContext';
import { useSetView } from '../state/viewContext';
import { AlertIcon, CheckIcon, CopyIcon } from './icons';
import { useFlash } from './timing';

/** Theme-Farbe je Schritt-Stand (Grün nur für „aktuell“); Schriftkontrast siehe `theme.ts`. */
export const STATUS_COLOR: Record<StepStatus, string> = { aktuell: 'green', veraltet: 'orange', fehlt: 'gray' };

export interface RetryProps {
  onClick: () => void;
  label?: string;
  /** Testkennung des Knopfs; Standard `<testid>-retry`. */
  testid?: string;
}

/**
 * Fehler in Nutzersprache: fett, was passiert ist; darunter, was zu tun ist; daneben „Erneut versuchen“, wenn das
 * hilft. Die rohe Meldung (API, Server) liegt nur ausklappbar darunter. Ohne `title` gilt der erste Satz von
 * `message` als Überschrift.
 */
export function ErrorNote({
  message,
  title,
  detail,
  testid,
  retry,
}: {
  message: string;
  title?: string;
  detail?: string | null;
  testid: string;
  retry?: RetryProps;
}) {
  const [open, setOpen] = useState(false);
  const parts = title ? { title, text: message } : splitMessage(message);
  return (
    <Alert color="red" variant="light" icon={<AlertIcon size={20} />} data-testid={testid} styles={{ icon: { marginTop: 1 } }}>
      <Stack gap={6}>
        <Text size="sm" fw={700} c="var(--mantine-color-red-text)">
          {parts.title}
        </Text>{' '}
        {parts.text ? <Text size="sm">{parts.text}</Text> : null}
        {retry || detail ? (
          <Group gap="sm" wrap="wrap">
            {retry ? (
              <Button size="compact-sm" variant="outline" color="red" onClick={retry.onClick} data-testid={retry.testid ?? `${testid}-retry`}>
                {retry.label ?? 'Erneut versuchen'}
              </Button>
            ) : null}
            {detail ? (
              <UnstyledButton onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid={`${testid}-toggle`}>
                <Text size="xs" c="dimmed" td="underline">
                  {open ? 'Details ausblenden' : 'Details anzeigen'}
                </Text>
              </UnstyledButton>
            ) : null}
          </Group>
        ) : null}
        {detail ? (
          <Collapse in={open}>
            <Box
              component="pre"
              m={0}
              p={8}
              fz="xs"
              ff="monospace"
              data-testid={`${testid}-detail`}
              style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', borderRadius: 6, border: '1px solid var(--mantine-color-default-border)', background: 'var(--mantine-color-body)' }}
            >
              {detail}
            </Box>
          </Collapse>
        ) : null}
      </Stack>
    </Alert>
  );
}

/**
 * Weg zu einem Schritt, z. B. neben einem Sperrgrund („Erst eine Wand wählen. Zum Modell“) oder als Knopf in
 * einem Leerzustand (`button`). `onGo` läuft nach dem Wechsel (z. B. Einstellungen aufklappen).
 */
export function GotoStep({ step, testid, button = false, onGo }: { step: StepId; testid: string; button?: boolean; onGo?: () => void }) {
  const setStep = useAppStore((s) => s.setStep);
  const setView = useSetView();
  const go = () => {
    setView('flow');
    setStep(step);
    onGo?.();
  };
  if (button) {
    return (
      <Button onClick={go} data-testid={testid}>
        {GOTO_LABEL[step]}
      </Button>
    );
  }
  return (
    <Anchor component="button" type="button" size="xs" fw={600} onClick={go} data-testid={testid}>
      {GOTO_LABEL[step]}
    </Anchor>
  );
}

/**
 * Deaktivierter Knopf nennt seinen Grund sichtbar daneben. `goto`: der Schritt, in dem das Fehlende zu
 * erledigen ist; dann steht der Weg dorthin direkt hinter dem Grund (`onGo` läuft danach). `action`: ein Weg
 * innerhalb des Schritts statt `goto`, z. B. „Einstellungen öffnen“.
 */
export function Reason({
  text,
  testid,
  goto,
  onGo,
  action,
}: {
  text: string | null;
  testid: string;
  goto?: StepId | null;
  onGo?: () => void;
  action?: { label: string; onClick: () => void };
}) {
  if (!text) return null;
  return (
    <Text size="xs" c="dimmed" data-testid={testid}>
      {text}
      {action ? (
        <>
          {' '}
          <Anchor component="button" type="button" size="xs" fw={600} onClick={action.onClick} data-testid={`${testid}-goto`}>
            {action.label}
          </Anchor>
        </>
      ) : goto ? (
        <>
          {' '}
          <GotoStep step={goto} testid={`${testid}-goto`} onGo={onGo} />
        </>
      ) : null}
    </Text>
  );
}

/** Modul-ID mit Umbruchstellen nach jedem Unterstrich (lange IDs wie house_right_front_r0_c0). */
export function BreakableId({ id }: { id: string }) {
  const parts = id.split('_');
  return <>{parts.map((p, i) => (i < parts.length - 1 ? [p, '_', <wbr key={i} />] : p))}</>;
}

/** Leerzustand: sagt, was fehlt und wohin es geht. */
export function EmptyState({ icon, title, text, action, testid }: { icon: ReactNode; title: string; text: string; action?: ReactNode; testid: string }) {
  return (
    <Stack align="center" gap={8} py="lg" ta="center" data-testid={testid}>
      <Box
        aria-hidden
        style={{ width: 48, height: 48, borderRadius: 12, display: 'grid', placeItems: 'center', background: 'var(--mantine-color-default-hover)', color: 'var(--mantine-color-dimmed)' }}
      >
        {icon}
      </Box>
      <Text fw={700}>{title}</Text>
      <Text size="sm" c="dimmed" maw={320}>
        {text}
      </Text>
      {action}
    </Stack>
  );
}

/** Kopieren mit Bestätigung am Knopf („Kopiert“ für 2 s). */
export function CopyButton({
  text,
  testid,
  label = 'Kopieren',
  size = 'compact-xs',
  variant = 'subtle',
  disabled = false,
}: {
  text: string;
  testid: string;
  label?: string;
  size?: string;
  variant?: 'subtle' | 'default';
  disabled?: boolean;
}) {
  const { active, flash } = useFlash();
  const done = active === 'ok';
  const failed = active === 'fail';
  return (
    <Button
      size={size}
      disabled={disabled}
      variant={done ? 'light' : variant}
      color={done ? 'green' : failed ? 'red' : undefined}
      leftSection={done ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
      onClick={() => {
        // Ohne sicheren Kontext fehlt `navigator.clipboard`; der Fehler landet dann in `catch`.
        Promise.resolve()
          .then(() => navigator.clipboard.writeText(text))
          .then(() => flash('ok'))
          .catch(() => flash('fail'));
      }}
      aria-live="polite"
      data-testid={testid}
      data-state={active ?? 'idle'}
    >
      {done ? 'Kopiert' : failed ? 'Kopieren nicht möglich' : label}
    </Button>
  );
}
