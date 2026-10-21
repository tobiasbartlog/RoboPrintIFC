import { Anchor, Button, Group, Loader, Progress, Stack, Text } from '@mantine/core';
import { useRef, useState } from 'react';
import { dialectOf, drlFileName, zipFileName } from '../state/exportPlan';
import { listing } from '../state/stepSummary';
import { useAppStore, useSteps } from '../state/storeContext';
import { zipStore, type ZipEntry } from '../state/zip';
import { ErrorNote, Reason } from './common';
import { DownloadIcon } from './icons';
import { notify } from './notify';
import { saveBlob } from './saveFile';
import { useDelayedFlag } from './timing';

/** „P12 fehlt, weil es nicht machbar ist.“ (bis drei Namen, dann „und n weitere“). */
export function missingText(bad: readonly string[]): string {
  if (bad.length === 0) return '';
  const names = listing(bad.length > 3 ? [...bad.slice(0, 3), `${bad.length - 3} weitere`] : [...bad]);
  return bad.length === 1 ? `${names} fehlt, weil es nicht machbar ist.` : `${names} fehlen, weil sie nicht machbar sind.`;
}

/**
 * Hauptaktion des Exports: die DRL-Programme aller machbaren Module im gewählten Dialekt als ein ZIP
 * (`<Szenario>_<Dialekt>.zip` mit `<Szenario>_<Modul>.<Dialekt>.drl`). Nicht machbare Module fehlen darin; die
 * Zeile darunter nennt sie. Beim Packen zählt sie die Programme mit; dauert es, lässt es sich abbrechen.
 */
export function ExportAll() {
  const run = useAppStore((s) => s.run);
  const dialect = useAppStore((s) => dialectOf(s.params));
  const loadDrl = useAppStore((s) => s.loadDrl);
  const stale = useSteps().status.export === 'veraltet';
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<{ message: string; detail: string } | null>(null);
  const cancelled = useRef(false);
  const busy = progress !== null;
  // Ladezustand erst nach 0,3 s: Ein schnelles ZIP flackert nicht.
  const showProgress = useDelayedFlag(busy);
  const parts = run?.summary.parts ?? [];
  const ok = parts.filter((p) => p.status === 'machbar').map((p) => p.part_id);
  const bad = parts.filter((p) => p.status !== 'machbar').map((p) => p.part_id);

  async function pack() {
    if (!run || busy || ok.length === 0) return;
    const scenario = run.summary.scenario_id || 'lauf';
    const enc = new TextEncoder();
    cancelled.current = false;
    setError(null);
    setProgress({ done: 0, total: ok.length });
    try {
      const entries: ZipEntry[] = [];
      for (const id of ok) {
        const text = await loadDrl(id, dialect);
        if (cancelled.current) return;
        entries.push({ name: drlFileName(scenario, id, dialect), data: enc.encode(text) });
        setProgress({ done: entries.length, total: ok.length });
      }
      const name = zipFileName(scenario, dialect);
      saveBlob(name, new Blob([zipStore(entries)], { type: 'application/zip' }));
      const n = entries.length;
      notify({
        kind: 'success',
        title: 'ZIP gespeichert',
        message: `${name}: ${n === 1 ? 'ein Programm' : `${n} Programme`} im Dialekt ${dialect}.${bad.length ? ` ${missingText(bad)}` : ''}`,
        testid: 'toast-zip',
      });
    } catch (e) {
      setError({ message: 'Die Programme konnten nicht geladen werden. Erneut versuchen.', detail: e instanceof Error ? e.message : String(e) });
    } finally {
      setProgress(null);
    }
  }

  const reason = !run ? 'Erst zerlegen & prüfen.' : ok.length === 0 ? 'Kein Modul ist machbar. Erst die Ursache in „Zerlegen & prüfen“ beheben.' : null;
  const label = ok.length > 1 ? `Alle ${ok.length} Programme herunterladen (ZIP)` : ok.length === 1 ? 'Programm herunterladen (ZIP)' : 'Programme herunterladen (ZIP)';
  return (
    <Stack gap={6}>
      <Button
        size="md"
        fullWidth
        leftSection={<DownloadIcon />}
        disabled={reason !== null || busy}
        onClick={() => void pack()}
        data-testid="export-all"
        data-busy={busy}
      >
        {label}
      </Button>
      <Reason text={reason} testid="export-all-reason" goto={reason ? 'decompose' : null} />
      {reason === null ? (
        <Stack gap={4} aria-live="polite">
          {busy && showProgress ? (
            <>
              <Progress value={(progress.done / Math.max(1, progress.total)) * 100} size="sm" aria-label="ZIP wird gepackt" data-testid="export-all-progress" />
              <Group gap={6} justify="center" wrap="nowrap">
                <Loader size={12} />
                <Text size="xs" c="dimmed" data-testid="export-all-hint" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  ZIP wird gepackt … {progress.done}/{progress.total}
                </Text>
                <Anchor
                  component="button"
                  type="button"
                  size="xs"
                  onClick={() => {
                    cancelled.current = true;
                  }}
                  data-testid="export-all-cancel"
                >
                  Abbrechen
                </Anchor>
              </Group>
            </>
          ) : (
            <Text size="xs" c="dimmed" ta="center" data-testid="export-all-hint">
              {busy
                ? 'ZIP wird gepackt …'
                : `Als ZIP, Dialekt ${dialect}.${bad.length ? ` ${missingText(bad)}` : ''}${stale ? ' Stand des letzten Laufs, ohne die Änderungen danach.' : ''}`}
            </Text>
          )}
        </Stack>
      ) : null}
      {error ? <ErrorNote message={error.message} detail={error.detail} testid="export-all-error" retry={{ onClick: () => void pack() }} /> : null}
    </Stack>
  );
}
