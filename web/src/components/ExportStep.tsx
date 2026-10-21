import { SegmentedControl, Stack, Text } from '@mantine/core';
import { DIALECT_LABEL, DIALECTS, dialectOf, type Dialect } from '../state/exportPlan';
import { exportSummary } from '../state/stepSummary';
import { useAppStore, useSteps } from '../state/storeContext';
import { EmptyState, GotoStep } from './common';
import { ExportAll } from './ExportAll';
import { ExportAssumptions, ExportChecklist } from './ExportChecklist';
import { ExportTable } from './ExportTable';
import { CubeIcon } from './icons';
import { PointsExport } from './PointsExport';
import { StaleBanner } from './StaleBanner';
import { StepLayout } from './StepLayout';

/**
 * Dialekt der Steuerung, direkt im Export gewählt. Jeder Lauf enthält beide Programme; die Wahl braucht deshalb
 * keine neue Rechnung und macht den Lauf nicht veraltet (`params.ts`, `exportOnly`).
 */
function DialectChoice() {
  const dialect = useAppStore((s) => dialectOf(s.params));
  const setParam = useAppStore((s) => s.setParam);
  return (
    <Stack gap={6} component="section" aria-labelledby="export-dialect-title">
      <Text component="h3" id="export-dialect-title" fw={600} size="sm" m={0}>
        Steuerung
      </Text>
      <SegmentedControl
        fullWidth
        value={dialect}
        onChange={(v) => setParam('dialect', v as Dialect)}
        data={DIALECTS.map((d) => ({ value: d, label: DIALECT_LABEL[d] }))}
        aria-labelledby="export-dialect-title"
        data-testid="export-dialect"
      />
      <Text size="xs" c="dimmed">
        Firmware-Version am Teach Pendant ablesen. Jeder Lauf enthält beide Programme; ein Wechsel braucht keine neue
        Rechnung.
      </Text>
    </Stack>
  );
}

/**
 * Schritt 4, Seitenleiste: Dialekt, Programme je Modul (Vorschau in der Hauptfläche, `DrlPanel`), Punkte für
 * Grasshopper, „Vor dem ersten Druck“ und die Annahmen. Hauptaktion im Fuß: alle Programme als ZIP.
 */
export function ExportStep() {
  const run = useAppStore((s) => s.run);
  const { status } = useSteps();
  const stale = status.export === 'veraltet';

  if (!run) {
    return (
      <StepLayout testid="step-export-panel" title="Export" status={exportSummary(null, false)}>
        <EmptyState
          icon={<CubeIcon size={26} />}
          title="Noch keine Programme"
          text="Die DRL-Programme entstehen beim Zerlegen und Prüfen, je Modul eines."
          action={<GotoStep step="decompose" button testid="export-empty-goto" />}
          testid="export-empty"
        />
      </StepLayout>
    );
  }

  return (
    <StepLayout testid="step-export-panel" title="Export" status={exportSummary(run.summary.parts, stale)} footer={<ExportAll />}>
      <StaleBanner />
      <DialectChoice />
      <ExportTable stale={stale} />
      <PointsExport />
      <ExportChecklist />
      <ExportAssumptions />
    </StepLayout>
  );
}
