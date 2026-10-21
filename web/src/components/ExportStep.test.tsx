import { MantineProvider } from '@mantine/core';
import { Notifications, notifications } from '@mantine/notifications';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createFakeApi, type FakeMode } from '../state/fakeApi';
import { createAppStore, selectStatuses, type AppStore } from '../state/store';
import { StoreProvider } from '../state/storeContext';
import { DrlPanel } from './DrlPanel';
import { ExportStep } from './ExportStep';
import { saveBlob, saveText } from './saveFile';

vi.mock('./saveFile', () => ({ saveBlob: vi.fn(), saveText: vi.fn() }));

/** Lauf über einen (Fake-)Job, damit die Basis Einstellungen trägt und „veraltet“ greifen könnte. */
async function exportStep(mode: FakeMode = 'ok'): Promise<AppStore> {
  const store = createAppStore(createFakeApi({ mode, polls: 1 }), { pollMs: 1 });
  await store.getState().openExample('fixture/run_demo');
  store.getState().selectWall('box');
  await store.getState().startJob();
  await waitFor(() => expect(store.getState().run).not.toBeNull());
  store.getState().setStep('export');
  render(
    <MantineProvider>
      <Notifications />
      <StoreProvider store={store}>
        <ExportStep />
        <div style={{ position: 'relative', height: 600 }}>
          <DrlPanel />
        </div>
      </StoreProvider>
    </MantineProvider>,
  );
  return store;
}

const preview = () => screen.getByTestId('drl-preview');

/** Inhalt eines gespeicherten Blobs (jsdom kennt FileReader, aber nicht Blob.arrayBuffer). */
function bytesOf(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(blob);
  });
}

/** Dateinamen und Texte eines ZIP (Zentralverzeichnis). */
function unzip(zip: Uint8Array): Record<string, string> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const eocd = zip.length - 22;
  const dec = new TextDecoder();
  const out: Record<string, string> = {};
  let p = v.getUint32(eocd + 16, true);
  for (let i = 0; i < v.getUint16(eocd + 10, true); i++) {
    const size = v.getUint32(p + 24, true);
    const nameLen = v.getUint16(p + 28, true);
    const local = v.getUint32(p + 42, true);
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    out[dec.decode(zip.subarray(p + 46, p + 46 + nameLen))] = dec.decode(zip.subarray(start, start + size));
    p += 46 + nameLen;
  }
  return out;
}

afterEach(() => {
  vi.mocked(saveBlob).mockClear();
  vi.mocked(saveText).mockClear();
  act(() => notifications.clean());
});

describe('Export: Dialekt, Programme, Vorschau', () => {
  it('Dialekt hier wählen: Vorschau, Download und ZIP folgen; der Lauf bleibt aktuell', async () => {
    const store = await exportStep();
    expect(screen.queryByText(/Druckeinstellungen → Steuerung/)).toBeNull();
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v2'));
    expect(screen.getByTestId('drl-title')).toHaveTextContent('Vorschau P01 · Dialekt v2');
    expect(screen.getByTestId('drl-header-count')).toHaveTextContent('Kopfkommentar: 2 Zeilen');
    expect(screen.getByTestId('download-P01-v2')).toBeEnabled();

    fireEvent.click(within(screen.getByTestId('export-dialect')).getByText('v3 · Firmware 3.x'));
    expect(store.getState().params.dialect).toBe('v3');
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v3'));
    expect(screen.getByTestId('download-P01-v3')).toBeInTheDocument();
    expect(screen.queryByTestId('download-P01-v2')).toBeNull();
    expect(screen.getByTestId('export-all-hint')).toHaveTextContent('Als ZIP, Dialekt v3.');
    expect(selectStatuses(store.getState()).export).toBe('aktuell');
    expect(screen.queryByTestId('stale-banner')).toBeNull();

    // Dieselbe Wahl im Kopf der Vorschau („view-<Modul>-<Dialekt>“)
    fireEvent.click(screen.getByTestId('view-P01-v2'));
    expect(store.getState().params.dialect).toBe('v2');
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v2'));
  });

  it('Einzeldownload und Vorschau-Download speichern <Szenario>_<Modul>.<Dialekt>.drl, mit Bestätigung am Knopf', async () => {
    await exportStep();
    fireEvent.click(screen.getByTestId('download-P01-v2'));
    await waitFor(() => expect(saveText).toHaveBeenCalledTimes(1));
    expect(vi.mocked(saveText).mock.calls[0]![0]).toBe('fixture_run_demo_P01.v2.drl');
    expect(vi.mocked(saveText).mock.calls[0]![1]).toContain('Dialekt v2');
    expect(screen.getByTestId('download-P01-v2')).toHaveAttribute('data-saved', 'true');

    await waitFor(() => expect(screen.getByTestId('drl-download')).toBeEnabled());
    fireEvent.click(screen.getByTestId('drl-download'));
    expect(vi.mocked(saveText).mock.calls[1]![0]).toBe('fixture_run_demo_P01.v2.drl');
    expect(screen.getByTestId('drl-download')).toHaveTextContent('Gespeichert');
  });

  it('nicht machbar: ansehen ja, herunterladen nein; der Grund steht in der Zeile, mit Weg in die Simulation', async () => {
    const store = await exportStep('fixture');
    expect(screen.getByTestId('export-status-P01')).toHaveTextContent('Kollision');
    expect(screen.getByTestId('download-P01-v2')).toBeDisabled();
    expect(screen.getByTestId('export-warning-P01')).toHaveTextContent(/^Nicht drucken: .*zu nah/);
    expect(screen.getByTestId('export-all')).toBeDisabled();
    expect(screen.getByTestId('export-all-reason')).toHaveTextContent('Kein Modul ist machbar');
    await waitFor(() => expect(preview()).toHaveTextContent('PLATZHALTER'));
    expect(screen.getByTestId('drl-blocked')).toHaveTextContent('Nicht drucken');
    expect(screen.getByTestId('drl-download')).toBeDisabled();
    fireEvent.click(screen.getByTestId('export-inspect-P01'));
    expect(store.getState().step).toBe('simulation');
    expect(store.getState().partId).toBe('P01');
    expect(store.getState().playing).toBe(false);
  });

  it('Vorschau wählt ein Modul; ein Ladefehler steht in der Hauptfläche mit „Erneut versuchen“', async () => {
    const store = await exportStep();
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v2'));
    expect(screen.getByTestId('preview-P01')).toHaveAttribute('aria-pressed', 'true');
    const api = createFakeApi({ mode: 'ok' });
    let fail = true;
    act(() => {
      store.setState({
        loadDrl: async (partId, d) => {
          if (fail) throw new Error('HTTP 500');
          return api.loadRun('run_demo', `parts/${partId}/program.${d}.drl`);
        },
      });
      store.getState().setParam('dialect', 'v3');
    });
    expect(await screen.findByTestId('drl-error')).toHaveTextContent('Das v3-Programm für P01 konnte nicht geladen werden.');
    fail = false;
    fireEvent.click(screen.getByTestId('drl-error-retry'));
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v3'));
    expect(screen.queryByTestId('drl-error')).toBeNull();
  });

  it('Kopieren bestätigt am Knopf', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await exportStep();
    await waitFor(() => expect(screen.getByTestId('drl-copy')).toBeEnabled());
    fireEvent.click(screen.getByTestId('drl-copy'));
    await waitFor(() => expect(screen.getByTestId('drl-copy')).toHaveTextContent('Kopiert'));
    expect(writeText.mock.calls[0]).toEqual([expect.stringContaining('Dialekt v2')]);
  });
});

describe('Export: ZIP und „Vor dem ersten Druck“', () => {
  it('ZIP enthält je machbarem Modul <Szenario>_<Modul>.<Dialekt>.drl und meldet den Erfolg', async () => {
    await exportStep();
    expect(screen.getByTestId('export-all')).toHaveTextContent('Programm herunterladen (ZIP)');
    fireEvent.click(screen.getByTestId('export-all'));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledTimes(1));
    const [name, blob] = vi.mocked(saveBlob).mock.calls[0]!;
    expect(name).toBe('fixture_run_demo_v2.zip');
    const files = unzip(await bytesOf(blob));
    expect(Object.keys(files)).toEqual(['fixture_run_demo_P01.v2.drl']);
    expect(files['fixture_run_demo_P01.v2.drl']).toContain('Dialekt v2');
    expect(await screen.findByTestId('toast-zip')).toHaveTextContent('fixture_run_demo_v2.zip: ein Programm im Dialekt v2.');
    expect(screen.getByTestId('export-all')).toBeEnabled();
  });

  it('Haken gelten für die Sitzung; der Firmware-Haken hängt am Dialekt', async () => {
    const store = await exportStep();
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v2'));
    expect(screen.getByTestId('export-dry-run-note')).toHaveTextContent('Trockenlauf');
    expect(screen.getByTestId('export-checklist-count')).toHaveTextContent('0 von 5 erledigt');
    fireEvent.click(screen.getByTestId('export-check-dry-run'));
    fireEvent.click(screen.getByTestId('export-check-firmware-v2'));
    expect(screen.getByTestId('export-checklist-count')).toHaveTextContent('2 von 5 erledigt');
    expect(store.getState().exportChecks).toEqual({ 'dry-run': true, 'firmware-v2': true });
    act(() => store.getState().setParam('dialect', 'v3'));
    expect(screen.getByTestId('export-check-firmware-v3')).not.toBeChecked();
    expect(screen.getByTestId('export-checklist-count')).toHaveTextContent('1 von 5 erledigt');
    expect(screen.getByTestId('export-assumptions')).toHaveTextContent('Schichthöhe 10 mm');
    await waitFor(() => expect(preview()).toHaveTextContent('Dialekt v3'));
  });
});
