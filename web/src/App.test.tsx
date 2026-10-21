import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import { createFakeApi } from './state/fakeApi';
import { createFakePatternApi } from './state/fakePatternApi';
import { createPatternStore } from './state/patternStore';
import { createAppStore } from './state/store';

describe('App', () => {
  it('zeigt den Titel und die Schritte in der Kopfzeile', async () => {
    render(<App api={createFakeApi()} />);
    await screen.findByTestId('example-demo');
    expect(screen.getByRole('heading', { name: 'RoboPrintIFC' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Schritte' })).toBeInTheDocument();
    expect(screen.getByTestId('step-model')).toHaveAttribute('data-status', 'fehlt');
    expect(screen.getByTestId('step-model')).toHaveAttribute('aria-current', 'step');
    // Gesperrt: Kurzgrund sichtbar, ganzer Satz im Tooltip, per Tastatur erreichbar (aria-disabled statt disabled)
    const exp = screen.getByTestId('step-export');
    expect(screen.getByTestId('step-export-status')).toHaveTextContent('fehlt: erst zerlegen');
    expect(exp).toHaveAttribute('title', 'Erst zerlegen & prüfen.');
    expect(exp).toHaveAttribute('aria-disabled', 'true');
    expect(exp).not.toHaveAttribute('disabled');
    fireEvent.click(exp);
    expect(screen.getByTestId('step-model-panel')).toBeInTheDocument();
  });

  it('führt vom Beispiel bis zur Teileliste', async () => {
    const store = createAppStore(createFakeApi({ mode: 'ok', polls: 2 }), { pollMs: 1 });
    render(<App store={store} />);

    fireEvent.click(await screen.findByTestId('example-demo'));
    expect(await screen.findByTestId('wall-reason-duenn')).toHaveTextContent('24 mm');
    fireEvent.click(screen.getByTestId('wall-select-box'));
    expect(screen.getByTestId('step-model-status')).toHaveTextContent('aktuell');
    expect(screen.getByTestId('model-selected')).toHaveTextContent('Gewählt: box');
    fireEvent.click(screen.getByTestId('to-decompose'));
    expect(screen.getByTestId('step-decompose')).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByTestId('start-job'));
    await waitFor(() => expect(screen.getByTestId('part-status-P01')).toHaveTextContent('machbar'), { timeout: 10_000 });
    expect(screen.getByTestId('step-decompose')).toHaveAttribute('data-status', 'aktuell');
    expect(screen.getByTestId('step-decompose-panel-status')).toHaveTextContent('1 von 1 Modul ist machbar.');
    // Ergebnis: eine Hauptaktion im Fuß (weiter zur Simulation); neu prüfen lohnt erst nach einer Änderung
    expect(screen.getByTestId('result-card')).toBeInTheDocument();
    expect(screen.getByTestId('run-settings-line')).toHaveTextContent('Kein Muster · Standard-Einstellungen');
    expect(screen.queryByTestId('start-job')).toBeNull();
    expect(screen.getByTestId('to-simulation')).toBeEnabled();
    // „Ändern“ klappt die Einstellungen auf; „Neu prüfen“ steht gesperrt mit Grund da, bis sich etwas ändert
    fireEvent.click(screen.getByTestId('run-settings-edit'));
    expect(screen.getByTestId('params')).toBeInTheDocument();
    expect(screen.getByTestId('start-job')).toHaveTextContent('Neu prüfen');
    expect(screen.getByTestId('start-job')).toBeDisabled();
    expect(screen.getByTestId('start-job-reason')).toHaveTextContent('Seit dem Lauf ist nichts geändert');
    fireEvent.click(screen.getByTestId('run-settings-close'));
    expect(screen.getByTestId('part-list')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('to-simulation'));
    expect(screen.getByTestId('step-simulation-panel')).toBeInTheDocument();
    // Wiedergabe-Dock unter der 3D-Ansicht (Hauptfläche), nicht in der Seitenleiste; nur in Schritt 3.
    const dock = await screen.findByTestId('player-panel');
    expect(screen.getByTestId('side-panel')).not.toContainElement(dock);
    expect(screen.getByTestId('side-panel')).toContainElement(screen.getByTestId('collision-title'));
    fireEvent.click(screen.getByTestId('to-export'));
    expect(screen.queryByTestId('player-panel')).toBeNull();
    // Export: das Programm in der Hauptfläche statt der 3D-Ansicht; Tabelle und ZIP in der Seitenleiste.
    const drl = await screen.findByTestId('drl-panel');
    expect(screen.getByTestId('side-panel')).not.toContainElement(drl);
    expect(screen.getByTestId('side-panel')).toContainElement(screen.getByTestId('export-parts'));
    await waitFor(() => expect(screen.getByTestId('drl-preview')).toHaveTextContent('Dialekt v2'));
  });

  it('Musterwerkstatt ist ein Werkzeug: Knopf öffnet sie, Schritt oder Rückweg führt in den Ablauf', async () => {
    const patternApi = createFakePatternApi();
    render(<App api={createFakeApi()} patternApi={patternApi} patternStore={createPatternStore(patternApi, { debounceMs: 0 })} />);
    await screen.findByTestId('example-demo');
    const tool = screen.getByTestId('view-pattern');
    expect(tool).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(tool);
    expect(tool).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByTestId('pattern-panel')).toBeInTheDocument();
    // Die Schritte bleiben sichtbar, keiner ist „aktuell gezeigt“
    expect(screen.getByTestId('step-model')).not.toHaveAttribute('aria-current');
    expect(screen.getByTestId('view-flow')).toHaveTextContent('Zurück zum Modell');

    fireEvent.click(screen.getByTestId('step-model'));
    expect(tool).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('step-model-panel')).toBeInTheDocument();
    await screen.findByTestId('example-demo');

    fireEvent.click(tool);
    fireEvent.click(await screen.findByTestId('view-flow'));
    expect(screen.getByTestId('step-model-panel')).toBeInTheDocument();
    await screen.findByTestId('example-demo');
  });
});
