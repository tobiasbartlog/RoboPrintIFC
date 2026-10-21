import { Button, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { listing } from '../state/stepSummary';
import { useAppStore } from '../state/storeContext';
import { zipStore } from '../state/zip';
import { ErrorNote, Reason } from './common';
import { DownloadIcon } from './icons';
import { saveBlob } from './saveFile';
import { useFlash } from './timing';

export type Dialect = 'v2' | 'v3';

/**
 * Hauptaktion des Exports: die DRL-Programme aller machbaren Module im gewählten Dialekt als ein ZIP.
 * Nicht machbare Module fehlen darin; die Zeile darunter nennt sie.
 */
export function ExportAll({ dialect }: { dialect: Dialect }) {
  const run = useAppStore((s) => s.run);
  const loadRun = useAppStore((s) => s.loadRunFile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; detail: string } | null>(null);
  // Bestätigung im Fuß: Name der gespeicherten Datei für 3 s
  const saved = useFlash(3000);
  const parts = run?.summary.parts ?? [];
  const ok = parts.filter((p) => p.status === 'machbar').map((p) => p.part_id);
  const bad = parts.filter((p) => p.status !== 'machbar').map((p) => p.part_id);

  async function pack() {
    if (!run) return;
    setBusy(true);
    setError(null);
    const enc = new TextEncoder();
    // Szenario-IDs können Pfade sein (`verify/S1`); im Dateinamen keine Ordner.
    const scenario = (run.summary.scenario_id || 'lauf').replace(/[\\/:*?"<>|]+/g, '_');
    try {
      const entries = [];
      for (const id of ok) {
        const text = await loadRun(`parts/${id}/program.${dialect}.drl`);
        entries.push({ name: `${scenario}_${id}.${dialect}.drl`, data: enc.encode(text) });
      }
      const name = `${scenario}_drl_${dialect}.zip`;
      saveBlob(name, new Blob([zipStore(entries)], { type: 'application/zip' }));
      saved.flash(name);
    } catch (e) {
      setError({ message: 'Die Programme konnten nicht geladen werden. Erneut versuchen.', detail: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  const reason = !run ? 'Erst zerlegen & prüfen.' : ok.length === 0 ? 'Kein Modul ist machbar. Erst die Ursache in „Zerlegen & prüfen“ beheben.' : null;
  const label = ok.length > 1 ? `Alle ${ok.length} Programme herunterladen (ZIP)` : ok.length === 1 ? 'Programm herunterladen (ZIP)' : 'Programme herunterladen (ZIP)';
  const missing = bad.length === 0 ? '' : ` ${listing(bad.length > 3 ? [...bad.slice(0, 3), `${bad.length - 3} weitere`] : bad)} ${bad.length === 1 ? 'fehlt, weil es' : 'fehlen, weil sie'} nicht machbar ${bad.length === 1 ? 'ist' : 'sind'}.`;
  return (
    <Stack gap={6}>
      <Button size="md" fullWidth leftSection={<DownloadIcon />} disabled={reason !== null} loading={busy} onClick={() => void pack()} data-testid="export-all">
        {label}
      </Button>
      <Reason text={reason} testid="export-all-reason" goto={reason ? 'decompose' : null} />
      {reason === null ? (
        <Text size="xs" c={saved.active && !busy ? 'var(--mantine-color-green-text)' : 'dimmed'} ta="center" data-testid="export-all-hint" aria-live="polite">
          {busy ? 'ZIP wird gepackt …' : saved.active ? `Gespeichert: ${saved.active}` : `Dialekt ${dialect}.${missing}`}
        </Text>
      ) : null}
      {error ? <ErrorNote message={error.message} detail={error.detail} testid="export-all-error" retry={{ onClick: () => void pack() }} /> : null}
    </Stack>
  );
}
