import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from '../App';
import { createFakeApi, type FakeMode } from '../state/fakeApi';
import { createFakePatternApi } from '../state/fakePatternApi';
import { createPatternStore } from '../state/patternStore';
import { createAppStore } from '../state/store';
import { decomposeMode } from './DecomposeStep';

// Ganze App: unter Last (parallele Testdateien) länger als die üblichen 5 s.
vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 15_000 });

function setup({
  mode = 'ok',
  polls = 2,
  pollMs = 1,
  endless = false,
  cancelFails = 0,
}: { mode?: FakeMode; polls?: number; pollMs?: number; endless?: boolean; cancelFails?: number } = {}) {
  const api = createFakeApi({ mode, polls });
  if (endless) {
    // Rechnung, die bei „Planen, Teil 2/5“ stehen bleibt, bis sie abgebrochen wird
    let cancelled = false;
    api.getJob = async () =>
      cancelled
        ? { state: 'cancelled', progress: 0.5, stage: null, message: 'Abgebrochen', run_id: null }
        : { state: 'running', progress: 0.5, stage: 'plan', message: 'Teil 2/5', run_id: null };
    api.cancelJob = async () => {
      if (cancelFails-- > 0) throw new Error('HTTP 502');
      cancelled = true;
    };
  }
  const store = createAppStore(api, { pollMs });
  const patternApi = createFakePatternApi();
  const patternStore = createPatternStore(patternApi, { debounceMs: 0 });
  render(<App store={store} patternApi={patternApi} patternStore={patternStore} />);
  return { store, patternApi, patternStore };
}

async function toDecompose() {
  fireEvent.click(await screen.findByTestId('example-demo'));
  await screen.findByTestId('wall-reason-duenn');
  fireEvent.click(screen.getByTestId('wall-select-box'));
  fireEvent.click(screen.getByTestId('to-decompose'));
}

describe('decomposeMode', () => {
  it('rechnet vor allem; mit Lauf Ergebnis, außer die Einstellungen sind aufgeklappt', () => {
    expect(decomposeMode(true, true, true)).toBe('running');
    expect(decomposeMode(false, false, false)).toBe('setup');
    expect(decomposeMode(false, true, false)).toBe('result');
    expect(decomposeMode(false, true, true)).toBe('setup');
  });
});

describe('Schritt 2: Einrichten', () => {
  it('Wand mit Maßen und Weg zum Modell; Muster als Bildkarten mit Vorschau vom Kern', async () => {
    const { store, patternApi } = setup();
    await toDecompose();
    expect(screen.getByTestId('decompose-wall')).toHaveTextContent('boxL × H × D 600 × 40 × 200 mm');
    const cards = await screen.findByTestId('pattern-choice-cards');
    expect(within(cards).getByTestId('pattern-choice-card-none')).toHaveAttribute('aria-pressed', 'true');
    // Vorschauen: „Kein Muster“ zeigt das Basismuster (nur Schalen), dazu jedes Muster des Katalogs
    await waitFor(() => expect(patternApi.requests.map((r) => r.pattern)).toEqual(expect.arrayContaining(['schalen', 'fugenwand'])));
    fireEvent.click(within(cards).getByTestId('pattern-choice-card-fugenwand'));
    expect(store.getState().patternChoice.outfill_pattern).toBe('fugenwand');
    expect(within(cards).getByTestId('pattern-choice-card-fugenwand')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('pattern-choice-select')).toHaveValue('Fugenwand (Sollbruchstellen)');
    expect(screen.getByTestId('pattern-choice-changed')).toHaveTextContent('1 geändert');
    fireEvent.click(screen.getByTestId('decompose-wall-change'));
    expect(store.getState().step).toBe('model');
  });
});

describe('Schritt 2: Rechnet', () => {
  it('Einstellungen gesperrt, Karte über der 3D-Ansicht, Abbrechen mit Rückfrage', async () => {
    const { store } = setup({ endless: true, pollMs: 5 });
    await toDecompose();
    act(() => store.getState().setParam('v_print_mm_s', 120));
    fireEvent.click(screen.getByTestId('start-job'));
    expect(screen.getByTestId('settings-locked')).toBeInTheDocument();
    expect(screen.getByTestId('run-basis')).toHaveTextContent('Druckgeschwindigkeit 100 → 120 mm/s');
    expect(screen.queryByTestId('params')).toBeNull();
    expect(screen.getByTestId('start-job')).toBeDisabled();
    expect(screen.getByTestId('start-job')).toHaveTextContent('Rechnet');

    const card = await screen.findByTestId('job-progress');
    expect(card).toHaveTextContent('Wand box wird zerlegt und geprüft');
    await waitFor(() => expect(within(card).getByTestId('job-stage-plan')).toHaveAttribute('data-state', 'active'));
    // Davor Gemeldetes gilt als erledigt; die laufende Stufe nennt das Modul
    expect(within(card).getByTestId('job-stage-load')).toHaveAttribute('data-state', 'done');
    expect(within(card).getByTestId('job-stage-export')).toHaveAttribute('data-state', 'pending');
    expect(within(card).getByTestId('job-stage')).toHaveTextContent('Planen & prüfen');
    expect(within(card).getByTestId('job-message')).toHaveTextContent('Modul 2 von 5');
    expect(within(card).getByTestId('job-percent')).toHaveTextContent('50 %');
    expect(within(card).getByTestId('job-time')).toHaveTextContent('Restzeit wird geschätzt');
    expect(within(card).getByTestId('module-progress-1')).toHaveAttribute('data-state', 'fertig');
    expect(within(card).getByTestId('module-progress-2')).toHaveAttribute('data-state', 'aktiv');
    expect(within(card).getByTestId('module-progress-5')).toHaveAttribute('data-state', 'wartet');

    // Abbrechen fragt nach; „Weiterrechnen“ lässt laufen
    fireEvent.click(within(card).getByTestId('job-cancel'));
    fireEvent.click(within(card).getByTestId('job-cancel-keep'));
    expect(store.getState().job.state?.state).toBe('running');
    fireEvent.click(within(card).getByTestId('job-cancel'));
    fireEvent.click(within(card).getByTestId('job-cancel-confirm'));
    expect(within(card).getByTestId('job-cancelling')).toHaveTextContent('Wird abgebrochen');
    expect(await screen.findByTestId('job-cancelled')).toHaveTextContent('abgebrochen');
    expect(screen.queryByTestId('job-progress')).toBeNull();
    expect(screen.getByTestId('params')).toBeInTheDocument();
  });
});

describe('Schritt 2: Ergebnis', () => {
  it('Statusbalken, Problemhinweis mit Sprung zur kritischen Stelle, Wandansicht über der 3D-Ansicht', async () => {
    const { store } = setup({ mode: 'fixture' });
    await toDecompose();
    fireEvent.click(screen.getByTestId('start-job'));
    const card = await screen.findByTestId('result-card');
    expect(within(card).getByTestId('result-bar-kollision')).toHaveAttribute('data-count', '1');
    expect(within(card).queryByTestId('result-bar-machbar')).toBeNull();
    expect(within(card).getByTestId('stat-dmin')).toHaveTextContent('−3,5 mm');
    expect(screen.getByTestId('part-cause-P01')).toHaveTextContent('P01 ist nicht machbar. Werkzeug ↔ Druckstand zu nah (−3,5 mm), erstmals bei 1:16,5 min.');
    expect(screen.getByTestId('part-status-P01')).toHaveTextContent('nicht machbar');
    expect(screen.getByTestId('module-minimap')).toBeInTheDocument();
    expect(screen.getByTestId('module-cell-P01')).toHaveAttribute('data-category', 'kollision');
    // Ein Ergebnis mit Problem: Hauptaktion bleibt „Weiter zur Simulation“
    expect(screen.queryByTestId('start-job')).toBeNull();

    fireEvent.click(screen.getByTestId('part-inspect-P01'));
    expect(screen.getByTestId('step-simulation-panel')).toBeInTheDocument();
    expect(store.getState().t).toBeCloseTo(76.5096);
    expect(store.getState().partId).toBe('P01');
  });

  it('veraltet: Kennzeichen am Ergebnis, „Neu prüfen“ wird die Hauptaktion', async () => {
    const { store } = setup();
    await toDecompose();
    fireEvent.click(screen.getByTestId('start-job'));
    await screen.findByTestId('result-card');
    expect(screen.queryByTestId('result-stale')).toBeNull();
    act(() => store.getState().setParam('v_print_mm_s', 120));
    expect(screen.getByTestId('result-stale')).toHaveTextContent('veraltet');
    expect(screen.getByTestId('stale-banner')).toHaveTextContent('Druckgeschwindigkeit 100 → 120 mm/s');
    const recheck = screen.getByTestId('start-job');
    expect(recheck).toHaveTextContent('Neu prüfen');
    expect(recheck).toBeEnabled();
    expect(recheck).toHaveAttribute('data-variant', 'filled');
    expect(screen.getByTestId('to-simulation')).toHaveAttribute('data-variant', 'default');
    // „Einstellungen ändern“ am Problem und „Ändern“ in der Zeile führen zu den Einstellungen
    fireEvent.click(screen.getByTestId('run-settings-edit'));
    expect(screen.getByTestId('params')).toBeInTheDocument();
    expect(screen.getByTestId('run-settings-close')).toHaveTextContent('Zurück zum Ergebnis');
  });
});

describe('Schritt 2: Weg in die Werkstatt', () => {
  it('„In der Werkstatt anpassen“ öffnet die Werkstatt auf dem gewählten Muster', async () => {
    const { patternStore } = setup();
    await toDecompose();
    const cards = await screen.findByTestId('pattern-choice-cards');
    fireEvent.click(within(cards).getByTestId('pattern-choice-card-fugenwand'));
    fireEvent.click(screen.getByTestId('pattern-choice-open-builder'));
    expect(screen.getByTestId('view-pattern')).toHaveAttribute('aria-pressed', 'true');
    expect(patternStore.getState().pattern).toBe('fugenwand');
  });
});

describe('Schritt 2: Abbrechen mit Tastatur und bei Fehler', () => {
  it('Fokus springt in die Rückfrage und zurück; scheitert Abbrechen, steht der Fehler in der Karte, der Knopf kommt wieder', async () => {
    const { store } = setup({ endless: true, pollMs: 5, cancelFails: 1 });
    await toDecompose();
    fireEvent.click(screen.getByTestId('start-job'));
    const card = await screen.findByTestId('job-progress');
    await waitFor(() => expect(within(card).getByTestId('job-cancel')).toBeEnabled());
    // Rückfrage: Fokus auf „Weiterrechnen“, Escape schließt sie und gibt den Fokus an den Knopf zurück
    fireEvent.click(within(card).getByTestId('job-cancel'));
    expect(within(card).getByTestId('job-cancel-keep')).toHaveFocus();
    fireEvent.keyDown(within(card).getByTestId('job-cancel-keep'), { key: 'Escape' });
    expect(within(card).queryByTestId('job-cancel-ask')).toBeNull();
    expect(within(card).getByTestId('job-cancel')).toHaveFocus();

    // Abbrechen scheitert: Fehler in der Karte, kein „Fehlschlag“ der Rechnung, Knopf wieder da und fokussiert
    fireEvent.click(within(card).getByTestId('job-cancel'));
    fireEvent.click(within(card).getByTestId('job-cancel-confirm'));
    const note = await within(card).findByTestId('job-cancel-error');
    expect(note).toHaveTextContent('Abbrechen hat nicht geklappt.');
    expect(within(card).getByTestId('job-cancel')).toHaveFocus();
    expect(store.getState().job.error).toBeNull();
    expect(screen.getByTestId('step-decompose-panel-status')).not.toHaveTextContent('fehlgeschlagen');
    // Erneut abbrechen klappt
    fireEvent.click(within(note).getByTestId('job-cancel-error-retry'));
    expect(await screen.findByTestId('job-cancelled')).toBeInTheDocument();
    expect(screen.queryByTestId('job-error')).toBeNull();
  });

  it('ungültige Einstellung bei zugeklapptem Ergebnis: Grund im Fuß mit „Einstellungen öffnen“', async () => {
    const { store } = setup();
    await toDecompose();
    fireEvent.click(screen.getByTestId('start-job'));
    await screen.findByTestId('result-card');
    act(() => store.getState().setParam('v_print_mm_s', 0));
    expect(screen.getByTestId('start-job')).toBeDisabled();
    expect(screen.getByTestId('start-job-reason')).toHaveTextContent('Erst die Druckeinstellungen korrigieren: Druckgeschwindigkeit. Einstellungen öffnen');
    fireEvent.click(screen.getByTestId('start-job-reason-goto'));
    expect(screen.getByTestId('params')).toBeInTheDocument();
  });
});

describe('Wandansicht über der 3D-Ansicht', () => {
  it('Tastaturfokus auf einer Zelle ist sichtbar (gestrichelter Rahmen), die gewählte ID steht ganz da', async () => {
    setup({ mode: 'fixture' });
    await toDecompose();
    fireEvent.click(screen.getByTestId('start-job'));
    const minimap = await screen.findByTestId('module-minimap');
    expect(within(minimap).getByTestId('module-minimap-selected')).toHaveTextContent('Gewählt: P01');
    const cell = within(minimap).getByTestId('module-cell-P01');
    expect(within(minimap).queryByTestId('module-cell-focus')).toBeNull();
    act(() => cell.focus());
    expect(cell).toHaveAttribute('data-focused', 'true');
    expect(within(minimap).getByTestId('module-cell-focus')).toBeInTheDocument();
    act(() => cell.blur());
    expect(within(minimap).queryByTestId('module-cell-focus')).toBeNull();
  });
});
