import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createFakeApi } from '../state/fakeApi';
import { splitMessage } from '../state/stepSummary';
import { createAppStore, isJobRunning, type AppStore } from '../state/store';
import { StoreProvider } from '../state/storeContext';
import { CopyButton, ErrorNote, Reason } from './common';
import { StaleBanner } from './StaleBanner';

function wrap(children: ReactNode, store?: AppStore) {
  return <MantineProvider>{store ? <StoreProvider store={store}>{children}</StoreProvider> : children}</MantineProvider>;
}

async function withRun(): Promise<AppStore> {
  const store = createAppStore(createFakeApi({ mode: 'ok', polls: 2 }), { pollMs: 1 });
  await store.getState().openExample('fixture/run_demo');
  store.getState().selectWall('box');
  await store.getState().startJob();
  await waitFor(() => expect(store.getState().run).not.toBeNull());
  return store;
}

describe('ErrorNote: Klartext, Handlung, Rohtext nur ausklappbar', () => {
  it('erster Satz ist die Überschrift, der Rest die Handlung', () => {
    expect(splitMessage('Das Modell konnte nicht geöffnet werden. Andere Datei versuchen.')).toEqual({
      title: 'Das Modell konnte nicht geöffnet werden.',
      text: 'Andere Datei versuchen.',
    });
    expect(splitMessage('Abbrechen hat nicht geklappt.')).toEqual({ title: 'Abbrechen hat nicht geklappt.', text: null });
    // Nach Abkürzungen endet kein Satz
    expect(splitMessage('Wand ist z. B. zu dünn. Andere Wand wählen.')).toEqual({ title: 'Wand ist z. B. zu dünn.', text: 'Andere Wand wählen.' });
    expect(splitMessage('Ist er gestartet? Danach neu laden.').title).toBe('Ist er gestartet?');
    expect(splitMessage('Wand ist 24 mm dick, braucht 60 mm. Andere Wand wählen.').text).toBe('Andere Wand wählen.');
  });

  it('Details erst auf Klick, Erneut versuchen ruft die Handlung', () => {
    const retry = vi.fn();
    render(wrap(<ErrorNote message="Die Schicht konnte nicht geladen werden. Lauf neu rechnen." detail="HTTP 500: Traceback" testid="e" retry={{ onClick: retry }} />));
    expect(screen.getByTestId('e')).toHaveTextContent('Die Schicht konnte nicht geladen werden. Lauf neu rechnen.');
    const toggle = screen.getByTestId('e-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('Details anzeigen');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('Details ausblenden');
    expect(screen.getByTestId('e-detail')).toHaveTextContent('HTTP 500: Traceback');
    fireEvent.click(screen.getByTestId('e-retry'));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('Reason: Grund mit Weg dorthin', () => {
  it('ohne Ziel nur Text; mit Ziel führt der Link in den Schritt', () => {
    const store = createAppStore(createFakeApi());
    store.getState().setStep('decompose');
    const { rerender } = render(wrap(<Reason text="Erst eine Wand wählen." testid="r" />, store));
    expect(screen.queryByTestId('r-goto')).toBeNull();
    rerender(wrap(<Reason text="Erst eine Wand wählen." testid="r" goto="model" />, store));
    expect(screen.getByTestId('r')).toHaveTextContent('Erst eine Wand wählen. Zum Modell');
    fireEvent.click(screen.getByTestId('r-goto'));
    expect(store.getState().step).toBe('model');
  });
});

describe('StaleBanner: was sich geändert hat, Neu prüfen, Zurücknehmen', () => {
  it('nennt die Änderung mit Einheit und nimmt sie zurück', async () => {
    const store = await withRun();
    store.getState().setStep('simulation');
    render(wrap(<StaleBanner />, store));
    expect(screen.queryByTestId('stale-banner')).toBeNull();
    act(() => store.getState().setParam('v_print_mm_s', 120));
    expect(screen.getByTestId('stale-banner')).toHaveTextContent('Ergebnis gehört zu alten Einstellungen');
    expect(screen.getByTestId('stale-change-v_print_mm_s')).toHaveTextContent('Druckgeschwindigkeit 100 → 120 mm/s');
    fireEvent.click(screen.getByTestId('stale-revert'));
    expect(store.getState().params.v_print_mm_s).toBe(100);
    expect(screen.queryByTestId('stale-banner')).toBeNull();
  });

  it('Neu prüfen startet die Rechnung und führt zu „Zerlegen & prüfen“; dort steht es nur im Fuß', async () => {
    const store = await withRun();
    store.getState().setStep('export');
    render(wrap(<StaleBanner />, store));
    act(() => store.getState().selectWall('duenn'));
    expect(screen.getByTestId('stale-change-wall')).toHaveTextContent('Wand: box → Wand 2 (dünn)');
    act(() => store.getState().selectWall('box'));
    act(() => store.getState().setParam('shells', 3));
    fireEvent.click(screen.getByTestId('stale-recheck'));
    expect(store.getState().step).toBe('decompose');
    expect(isJobRunning(store.getState())).toBe(true);
    expect(screen.queryByTestId('stale-recheck')).toBeNull();
  });

  it('ungültige Einstellung: „Neu prüfen“ gesperrt wie im Fuß von Schritt 2, der Weg öffnet die Einstellungen', async () => {
    const store = await withRun();
    store.getState().setStep('simulation');
    render(wrap(<StaleBanner />, store));
    act(() => store.getState().setParam('v_print_mm_s', 0));
    expect(screen.getByTestId('stale-recheck')).toBeDisabled();
    expect(screen.getByTestId('stale-recheck-reason')).toHaveTextContent('Erst die Druckeinstellungen korrigieren: Druckgeschwindigkeit. Zu Zerlegen & prüfen');
    fireEvent.click(screen.getByTestId('stale-recheck-reason-goto'));
    expect(store.getState()).toMatchObject({ step: 'decompose', settingsOpen: true });
    expect(isJobRunning(store.getState())).toBe(false);
  });
});

describe('CopyButton: „Kopiert“ am Knopf', () => {
  it('bestätigt das Kopieren und meldet, wenn es nicht geht', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(wrap(<CopyButton text="movel(...)" testid="c" />));
    fireEvent.click(screen.getByTestId('c'));
    await waitFor(() => expect(screen.getByTestId('c')).toHaveTextContent('Kopiert'));
    expect(writeText).toHaveBeenCalledWith('movel(...)');
    writeText.mockRejectedValueOnce(new Error('verweigert'));
    fireEvent.click(screen.getByTestId('c'));
    await waitFor(() => expect(screen.getByTestId('c')).toHaveTextContent('Kopieren nicht möglich'));
  });
});
