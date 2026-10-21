import { Box, Loader, UnstyledButton } from '@mantine/core';
import { Fragment, type CSSProperties } from 'react';
import { STEP_IDS, STEP_LABELS, stepLine, type StepId, type StepLine, type StepStatus } from '../state/stepper';
import { isJobRunning } from '../state/store';
import { useAppStore, useSteps } from '../state/storeContext';
import { STATUS_COLOR } from './common';
import { CheckIcon } from './icons';

/** Schriftfarbe je Tonlage, nur Theme-Variablen (Kontrast siehe `theme.ts`). */
const TONE_COLOR: Record<StepLine['tone'], string> = {
  ok: `var(--mantine-color-${STATUS_COLOR.aktuell}-text)`,
  stale: `var(--mantine-color-${STATUS_COLOR.veraltet}-text)`,
  busy: 'var(--mantine-color-blue-text)',
  missing: 'var(--mantine-color-dimmed)',
};

const MARK: CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: '50%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  boxSizing: 'border-box',
  fontSize: 12,
  fontWeight: 700,
};

/** Kreis vor dem Schrittnamen: Haken für „aktuell“, sonst die Nummer; gestrichelt, wenn gesperrt. */
function StepMark({ n, status, blocked, busy }: { n: number; status: StepStatus; blocked: boolean; busy: boolean }) {
  if (busy) return <Loader size={20} aria-hidden />;
  if (status === 'aktuell') {
    return (
      <Box style={{ ...MARK, background: `var(--mantine-color-${STATUS_COLOR.aktuell}-9)`, color: 'var(--mantine-color-white)' }}>
        <CheckIcon size={14} />
      </Box>
    );
  }
  const color = status === 'veraltet' ? TONE_COLOR.stale : 'var(--mantine-color-dimmed)';
  return <Box style={{ ...MARK, border: `1.5px ${blocked ? 'dashed' : 'solid'} ${color}`, color }}>{n}</Box>;
}

/**
 * Die vier Schritte in der Kopfzeile: je Schritt Nummer oder Haken, Name und eine kurze Statuszeile (aktuell,
 * veraltet, fehlt mit Grund). Der ganze Satz steht im Tooltip. Gesperrte Schritte bleiben per Tastatur erreichbar
 * (`aria-disabled`), damit der Grund lesbar ist. `current` ist null, solange die Musterwerkstatt offen ist.
 */
export function StepNav({ current, onSelect }: { current: StepId | null; onSelect: (step: StepId) => void }) {
  const { status, block } = useSteps();
  const progress = useAppStore((s) => (isJobRunning(s) ? (s.job.state?.progress ?? 0) : null));
  return (
    <Box
      component="nav"
      aria-label="Schritte"
      data-testid="stepper"
      style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', display: 'flex', alignItems: 'stretch', justifyContent: 'center', gap: 2 }}
    >
      {STEP_IDS.map((id, i) => {
        const b = block(id);
        const line = stepLine(id, status[id], b, progress);
        const active = current === id;
        return (
          <Fragment key={id}>
            {i > 0 ? (
              <Box aria-hidden visibleFrom="xl" style={{ width: 16, flexShrink: 1, height: 1, alignSelf: 'center', background: 'var(--mantine-color-default-border)' }} />
            ) : null}
            <UnstyledButton
              onClick={() => {
                if (!b) onSelect(id);
              }}
              aria-disabled={b ? true : undefined}
              aria-current={active ? 'step' : undefined}
              title={line.title}
              data-testid={`step-${id}`}
              data-status={status[id]}
              data-active={active}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minWidth: 0,
                padding: '0 10px',
                borderTop: '3px solid transparent',
                borderBottom: `3px solid ${active ? 'var(--mantine-primary-color-filled)' : 'transparent'}`,
                color: b ? 'var(--mantine-color-dimmed)' : 'var(--mantine-color-text)',
                cursor: b ? 'not-allowed' : 'pointer',
              }}
            >
              <StepMark n={i + 1} status={status[id]} blocked={b !== null} busy={line.tone === 'busy'} />
              <Box component="span" style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.25, textAlign: 'left' }}>
                <Box component="span" style={{ fontSize: 14, fontWeight: active ? 700 : 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {STEP_LABELS[id]}
                </Box>
                <Box
                  component="span"
                  data-testid={`step-${id}-status`}
                  data-tone={line.tone}
                  style={{ fontSize: 12, color: TONE_COLOR[line.tone], whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontVariantNumeric: 'tabular-nums' }}
                >
                  {line.text}
                </Box>
              </Box>
            </UnstyledButton>
          </Fragment>
        );
      })}
    </Box>
  );
}
