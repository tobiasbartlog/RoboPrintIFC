import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen } from '@testing-library/react';
import type { PartEntry, Summary } from '../contracts';
import { createFakeApi } from '../state/fakeApi';
import { createAppStore } from '../state/store';
import { StoreProvider } from '../state/storeContext';
import { PointsExport } from './PointsExport';

const entry = (part_id: string): PartEntry => ({
  part_id,
  same_as: null,
  wall_id: 'w',
  status: 'machbar',
  d_min_mm: 12,
  n_collision: 0,
  n_unreachable: 0,
});

function setup(parts: string[]) {
  const store = createAppStore(createFakeApi());
  const summary = { parts: parts.map(entry), walls: [], scenario_id: 'test', assumptions: [], params: {} } as unknown as Summary;
  store.setState({
    run: { runId: 'jobs/j1/run', basis: { projectId: '', wallId: '', paramsKey: '', direct: true }, summary, parts: {}, trajectory: {} },
    step: 'export',
  });
  render(
    <MantineProvider>
      <StoreProvider store={store}>
        <PointsExport />
      </StoreProvider>
    </MantineProvider>,
  );
}

const href = (testid: string) => new URL(screen.getByTestId(testid).getAttribute('href') ?? '', 'http://x');

describe('PointsExport: Punkte für Grasshopper', () => {
  it('lädt standardmäßig alle Module in Wandkoordinaten', () => {
    setup(['M01', 'M02']);
    const url = href('points-download');
    expect(url.pathname).toBe('/api/export/points.csv');
    expect(url.searchParams.get('run_id')).toBe('jobs/j1/run');
    expect(url.searchParams.get('frame')).toBe('L');
    expect(url.searchParams.has('part_id')).toBe(false);
    expect(screen.getByTestId('points-download')).toHaveAttribute('download');
    expect(href('points-script').pathname).toBe('/api/export/grasshopper.py');
    expect(screen.getByTestId('points-frame-note')).toHaveTextContent('Alle Module zusammen ergeben die Wand.');
  });

  it('Koordinaten wechseln ändert Link und Hinweis; ohne „Wand“ liegen alle Module übereinander', () => {
    setup(['M01', 'M02']);
    fireEvent.click(screen.getByText('Roboter'));
    expect(href('points-download').searchParams.get('frame')).toBe('B');
    expect(screen.getByTestId('points-frame-note')).toHaveTextContent('wie die Posen im DRL-Programm');
    expect(screen.getByTestId('points-frame-note')).toHaveTextContent('Alle Module liegen hier übereinander');
  });

  it('ein Modul wählen hängt part_id an', () => {
    setup(['M01', 'M02']);
    fireEvent.click(screen.getByTestId('points-part'));
    fireEvent.click(screen.getByRole('option', { name: 'M02' }));
    expect(href('points-download').searchParams.get('part_id')).toBe('M02');
    expect(href('points-download').searchParams.get('frame')).toBe('L');
  });

  it('mit nur einem Modul kein Hinweis auf übereinanderliegende Module', () => {
    setup(['M01']);
    fireEvent.click(screen.getByText('Modul'));
    expect(href('points-download').searchParams.get('frame')).toBe('P');
    expect(screen.getByTestId('points-frame-note')).not.toHaveTextContent('übereinander');
  });
});
