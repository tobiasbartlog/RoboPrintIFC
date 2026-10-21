import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PartEntry, Summary } from '../contracts';
import { createFakeApi } from '../state/fakeApi';
import { createAppStore, type AppStore } from '../state/store';
import { StoreProvider } from '../state/storeContext';
import { SimulationStep } from './SimulationStep';

const entry = (part_id: string, same_as: string | null = null): PartEntry => ({
  part_id,
  same_as,
  wall_id: 'w',
  status: 'machbar',
  d_min_mm: 12,
  n_collision: 0,
  n_unreachable: 0,
});

function show(store: AppStore) {
  render(
    <MantineProvider>
      <StoreProvider store={store}>
        <SimulationStep />
      </StoreProvider>
    </MantineProvider>,
  );
}

function setup(parts: PartEntry[], partId: string | null = null): AppStore {
  const store = createAppStore(createFakeApi());
  const summary = { parts, walls: [], scenario_id: 'test', assumptions: [], params: {} } as unknown as Summary;
  store.setState({
    run: { runId: 'r1', basis: { projectId: '', wallId: '', paramsKey: '', direct: true }, summary, parts: {}, trajectory: {} },
    partId,
    step: 'simulation',
  });
  show(store);
  return store;
}

describe('SimulationStep: Module gleicher Geometrie', () => {
  const parts = [entry('a_r0'), entry('a_r1', 'a_r0'), entry('b_r0'), entry('a_r2', 'a_r0'), entry('b_r1', 'b_r0')];

  it('zeigt je Geometrie einen Chip mit Anzahl, die Kopien der gewählten Gruppe erst unter „Details anzeigen“', () => {
    setup(parts, 'a_r0');
    expect(screen.getByTestId('sim-group-note')).toHaveTextContent('5 Module, 2 verschiedene Geometrien');
    expect(screen.getByTestId('sim-part-a_r0')).toHaveTextContent('a_r0×3');
    expect(screen.getByTestId('sim-part-a_r0')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('sim-part-b_r0')).toHaveTextContent('b_r0×2');
    expect(screen.getByTestId('sim-part-b_r0')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('sim-part-a_r1')).toBeNull();
    expect(screen.getByTestId('sim-group-a_r0-count')).toHaveTextContent('3 Module gleicher Geometrie');
    expect(screen.queryByTestId('sim-group-a_r0-members')).toBeNull();
    // Nur die gewählte Gruppe zeigt ihre Kopien.
    expect(screen.queryByTestId('sim-group-b_r0')).toBeNull();

    fireEvent.click(screen.getByTestId('sim-group-a_r0-toggle'));
    const members = screen.getByTestId('sim-group-a_r0-members');
    expect([...members.querySelectorAll('[data-testid^="sim-group-a_r0-member-"]')].map((e) => e.textContent)).toEqual(['a_r0', 'a_r1', 'a_r2']);
  });

  it('ein Klick auf eine Kopie wählt sie, die Gruppe bleibt markiert', async () => {
    const store = setup(parts, 'a_r0');
    fireEvent.click(screen.getByTestId('sim-group-a_r0-toggle'));
    fireEvent.click(screen.getByTestId('sim-group-a_r0-member-a_r2'));
    expect(store.getState().partId).toBe('a_r2');
    expect(screen.getByTestId('sim-part-a_r0')).toHaveAttribute('data-selected', 'true');
    expect(screen.getByTestId('sim-group-a_r0-member-a_r2')).toHaveAttribute('data-selected', 'true');
    expect(screen.getByTestId('sim-selected')).toHaveTextContent('Gezeigt: a_r2 (gleiche Geometrie wie a_r0)');

    fireEvent.click(screen.getByTestId('sim-part-b_r0'));
    expect(store.getState().partId).toBe('b_r0');
    expect(screen.getByTestId('sim-selected')).toHaveTextContent(/^Gezeigt: b_r0$/);
    expect(screen.getByTestId('sim-group-b_r0-count')).toHaveTextContent('2 Module gleicher Geometrie');
    expect(screen.queryByTestId('sim-group-a_r0')).toBeNull();
    await waitFor(() => expect(store.getState().playbackLoading).toBe(false));
  });

  it('ohne Kopien ein Chip je Modul ohne Details', () => {
    setup([entry('P01'), entry('P02')], 'P01');
    expect(screen.queryByTestId('sim-group-note')).toBeNull();
    expect(screen.getByTestId('sim-part-P01')).toHaveTextContent(/^P01$/);
    expect(screen.getByTestId('sim-part-P02')).toBeInTheDocument();
    expect(screen.queryByTestId('sim-group-P01-toggle')).toBeNull();
  });
});

describe('SimulationStep: Befunde des gezeigten Moduls', () => {
  it('„Bei t“, Kollisionen, unter dem Sollabstand und unerreichbar; ein Klick springt hin und pausiert', async () => {
    const store = createAppStore(createFakeApi());
    await store.getState().openRun('run_demo', 'P01');
    show(store);
    const readout = screen.getByTestId('player-readout');
    expect(readout).toHaveAttribute('data-status', 'ok');
    expect(screen.getByTestId('sim-now')).toHaveTextContent('Bei 0:00,0 min');
    expect(screen.getByTestId('player-layer')).toHaveTextContent('0 fertig, 1 läuft');
    expect(screen.getByTestId('collision-title')).toHaveTextContent('Kollisionen (1)');
    expect(screen.getByTestId('warn-title')).toHaveTextContent('Unter dem Sollabstand (2)');
    expect(screen.getByTestId('unreachable-title')).toHaveTextContent('Unerreichbar (1)');
    expect(screen.getByTestId('unreachable-share')).toHaveTextContent('0,5 % der Bahn');

    // Warnung: pausiert beim kritischsten Sample, kein Glied rot.
    act(() => store.getState().play());
    const warn = screen.getByTestId('warn-item-0');
    fireEvent.click(warn);
    let s = store.getState();
    expect(s.playing).toBe(false);
    expect(s.t).toBe(Number(warn.getAttribute('data-t')));
    expect(s.highlightedLinks).toEqual([]);
    expect(readout).toHaveAttribute('data-status', 'warn');
    expect(screen.getByTestId('warn-item-0')).toHaveAttribute('data-active', 'true');

    // Kollision: Glied hervorgehoben, Eintrag aktiv, Abstand mit echtem Minus.
    const col = screen.getByTestId('collision-item-0');
    fireEvent.click(col);
    s = store.getState();
    expect(s.t).toBe(Number(col.getAttribute('data-t')));
    expect(s.highlightedLinks).toEqual([col.getAttribute('data-link')]);
    expect(readout).toHaveAttribute('data-status', 'collision');
    expect(screen.getByTestId('player-status')).toHaveTextContent('Kollision');
    expect(screen.getByTestId('player-distance')).toHaveTextContent('−3,5 mm · Werkzeug ↔ Druckstand');
    expect(screen.getByTestId('collision-item-0')).toHaveAttribute('data-active', 'true');

    // Unerreichbar: eigener Status, weder Kollision noch frei.
    fireEvent.click(screen.getByTestId('unreachable-item-0'));
    expect(readout).toHaveAttribute('data-status', 'unreachable');
    expect(screen.getByTestId('player-distance')).toHaveTextContent('keiner (unerreichbar)');
  });
});
