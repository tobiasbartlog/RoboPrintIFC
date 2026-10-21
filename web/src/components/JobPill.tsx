import { ActionIcon, Box, Group, Loader, Progress, Text, UnstyledButton, VisuallyHidden } from '@mantine/core';
import type { ReactNode } from 'react';
import { outcomeText, type OutcomeTone } from '../state/jobOutcome';
import { stageLabel } from '../state/moduleView';
import { isJobRunning } from '../state/store';
import { useAppStore } from '../state/storeContext';
import { AlertIcon, CheckIcon, WarningIcon, XIcon } from './icons';

const TONE_COLOR: Record<OutcomeTone | 'busy', string> = { busy: 'blue', ok: 'green', warn: 'orange', error: 'red', info: 'gray' };

/** Rahmen der Pille: getönte Fläche und Rand in der Farbe des Stands, nur Theme-Variablen. */
function Shell({ tone, state, children }: { tone: keyof typeof TONE_COLOR; state: string; children: ReactNode }) {
  const c = TONE_COLOR[tone];
  return (
    <Group
      gap={4}
      wrap="nowrap"
      data-testid="job-pill"
      data-state={state}
      data-tone={tone}
      style={{
        height: 36,
        paddingLeft: 12,
        paddingRight: 4,
        borderRadius: 18,
        border: `1px solid color-mix(in srgb, var(--mantine-color-${c}-filled) 40%, transparent)`,
        background: `var(--mantine-color-${c}-light)`,
        flexShrink: 0,
      }}
    >
      {children}
    </Group>
  );
}

function DoneMark({ tone }: { tone: OutcomeTone }) {
  if (tone === 'ok') {
    return (
      <Box
        aria-hidden
        style={{ width: 18, height: 18, borderRadius: 9, display: 'grid', placeItems: 'center', background: 'var(--mantine-color-green-9)', color: 'var(--mantine-color-white)', flexShrink: 0 }}
      >
        <CheckIcon size={11} />
      </Box>
    );
  }
  return <Box style={{ color: `var(--mantine-color-${TONE_COLOR[tone]}-text)`, flexShrink: 0 }}>{tone === 'error' ? <AlertIcon size={18} /> : <WarningIcon size={18} />}</Box>;
}

/**
 * Laufende oder gerade beendete Rechnung in der Kopfzeile. Läuft sie: Stufe, Prozent, schmaler Balken,
 * Abbrechen; ein Klick führt zu „Zerlegen & prüfen“. Fertig: „Fertig: x von n machbar · Ergebnis ansehen“
 * (Orange bei Problemen), bis man sie anklickt oder wegklickt. Fehlgeschlagen: Rot mit „Details“.
 * `hideRunning`: Im Schritt „Zerlegen & prüfen“ steht der Fortschritt groß im Schritt selbst.
 */
export function JobPill({ onOpen, hideRunning }: { onOpen: () => void; hideRunning: boolean }) {
  const running = useAppStore(isJobRunning);
  const job = useAppStore((s) => s.job);
  const outcome = useAppStore((s) => s.jobOutcome);
  const cancel = useAppStore((s) => s.cancelJob);
  const dismiss = useAppStore((s) => s.dismissJobOutcome);

  let content: ReactNode = null;
  if (running && job.state && !hideRunning) {
    const pct = Math.round(job.state.progress * 100);
    const stage = stageLabel(job.state.stage);
    content = (
      <Shell tone="busy" state="running">
        <UnstyledButton onClick={onOpen} title={`Zerlegen & prüfen läuft: ${stage}. Zum Fortschritt.`} data-testid="job-pill-open" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Loader size={14} aria-hidden />
          <VisuallyHidden>Zerlegen & prüfen läuft.</VisuallyHidden>
          <Text size="sm" fw={600} visibleFrom="xl" aria-hidden style={{ whiteSpace: 'nowrap' }}>
            {stage}
          </Text>
          <Progress value={pct} w={72} size={6} aria-label="Fortschritt der Rechnung" />
          <Text size="sm" fw={600} aria-hidden style={{ fontVariantNumeric: 'tabular-nums', minWidth: 36, textAlign: 'right' }}>
            {pct} %
          </Text>
        </UnstyledButton>
        <ActionIcon variant="subtle" color="gray" radius="xl" size={28} aria-label="Rechnung abbrechen" onClick={() => void cancel()} disabled={!job.jobId} data-testid="job-pill-cancel">
          <XIcon size={14} />
        </ActionIcon>
      </Shell>
    );
  } else if (!running && outcome && !outcome.dismissed && outcome.kind !== 'cancelled') {
    const t = outcomeText(outcome);
    const link = outcome.kind === 'failed' ? 'Details' : 'Ergebnis ansehen';
    content = (
      <Shell tone={t.tone} state={outcome.kind}>
        <UnstyledButton
          onClick={() => {
            dismiss();
            onOpen();
          }}
          title={`${t.title}. ${link}.`}
          data-testid="job-pill-open"
          style={{ display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <DoneMark tone={t.tone} />
          <Text size="sm" fw={600} style={{ whiteSpace: 'nowrap' }}>
            {t.short}
          </Text>
          {/* Unter 1408 px nur die Kurzform, sonst kürzt die Kopfzeile die Schrittnamen; der Weg steht im Titel. */}
          <Text size="sm" fw={600} c="var(--mantine-color-anchor)" visibleFrom="xl" style={{ whiteSpace: 'nowrap' }}>
            {link}
          </Text>
        </UnstyledButton>
        <ActionIcon variant="subtle" color="gray" radius="xl" size={28} aria-label="Meldung ausblenden" onClick={dismiss} data-testid="job-pill-dismiss">
          <XIcon size={14} />
        </ActionIcon>
      </Shell>
    );
  }
  // Immer vorhanden, damit Bildschirmleser Start und Ende der Rechnung ansagen.
  return (
    <Box aria-live="polite" data-testid="job-pill-region" style={{ display: 'flex', flexShrink: 0 }}>
      {content}
    </Box>
  );
}
