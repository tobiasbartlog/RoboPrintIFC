import { ActionIcon, Box, Button, Group, Title, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import type { StepId } from '../state/stepper';
import { useAppStore } from '../state/storeContext';
import type { View } from '../state/viewContext';
import { MoonIcon, PatternIcon, Svg, SunIcon } from './icons';
import { JobPill } from './JobPill';
import { StepNav } from './StepNav';

/** Höhe der Kopfzeile in px; die Hauptfläche rechnet damit. */
export const HEADER_HEIGHT = 60;

function ColorSchemeToggle() {
  const { setColorScheme } = useMantineColorScheme();
  const computed = useComputedColorScheme('light');
  return (
    <ActionIcon
      variant="default"
      size="input-sm"
      aria-label="Hell- und Dunkelmodus wechseln"
      onClick={() => setColorScheme(computed === 'light' ? 'dark' : 'light')}
      data-testid="color-scheme-toggle"
    >
      {computed === 'light' ? <MoonIcon /> : <SunIcon />}
    </ActionIcon>
  );
}

/** Bildmarke: gedruckte Schichten auf der Primärfarbe. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Box
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size / 4,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        background: 'var(--mantine-primary-color-filled)',
        color: 'var(--mantine-primary-color-contrast)',
      }}
    >
      <Svg size={Math.round(size * 0.7)} strokeWidth={2.2}>
        <path d="M5 8h14M5 12h14M5 16h14" />
      </Svg>
    </Box>
  );
}

/**
 * Kopfzeile, immer sichtbar: Titel, die vier Schritte mit Stand, laufende Rechnung, Musterwerkstatt und
 * Hell/Dunkel. Die Musterwerkstatt ist ein Werkzeug, kein Schritt: ein Umschaltknopf (`aria-pressed`). Ein Klick
 * auf einen Schritt führt aus der Werkstatt zurück in den Ablauf.
 */
export function AppHeader({ view, onView, onStep }: { view: View; onView: (v: View) => void; onStep: (step: StepId) => void }) {
  const step = useAppStore((s) => s.step);
  const inPattern = view === 'pattern';
  // In „Zerlegen & prüfen“ steht der Fortschritt groß im Schritt selbst; die Pille gilt den anderen Ansichten.
  const hideRunning = !inPattern && step === 'decompose';
  return (
    <Group h="100%" px="md" gap="md" wrap="nowrap">
      <Group gap={10} wrap="nowrap" style={{ flexShrink: 0 }}>
        <Logo />
        <Title order={1} size="h4" style={{ whiteSpace: 'nowrap' }}>
          RoboPrintIFC
        </Title>
      </Group>
      <StepNav current={inPattern ? null : step} onSelect={onStep} />
      <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
        <JobPill hideRunning={hideRunning} onOpen={() => onStep('decompose')} />
        <Button
          variant={inPattern ? 'filled' : 'default'}
          leftSection={<PatternIcon />}
          aria-pressed={inPattern}
          onClick={() => onView(inPattern ? 'flow' : 'pattern')}
          data-testid="view-pattern"
        >
          Musterwerkstatt
        </Button>
        <ColorSchemeToggle />
      </Group>
    </Group>
  );
}
