import { MantineProvider } from '@mantine/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createFakeApi } from '../state/fakeApi';
import { createAppStore, type AppStore } from '../state/store';
import { StoreProvider } from '../state/storeContext';
import { collisionRanges } from './clock';
import { PlayerPanel } from './PlayerPanel';

function show(store: AppStore) {
  return render(
    <MantineProvider>
      <StoreProvider store={store}>
        <PlayerPanel />
      </StoreProvider>
    </MantineProvider>,
  );
}

async function demo(): Promise<AppStore> {
  const store = createAppStore(createFakeApi());
  await store.getState().openRun('run_demo', 'P01');
  return store;
}

const press = (key: string, shiftKey = false, target: Element = document.body) => fireEvent.keyDown(target, { key, shiftKey });

describe('Wiedergabe-Dock', () => {
  it('zeigt Zeit, Befund und Schicht zum Zeitpunkt, Spuren und Legende', async () => {
    const store = await demo();
    show(store);
    expect(screen.getByTestId('player-panel')).toHaveAttribute('data-ready', 'true');
    expect(screen.getByTestId('player-time')).toHaveTextContent('0:00,0 / 1:57,9 min');
    expect(screen.getByTestId('dock-status')).toHaveAttribute('data-status', 'ok');
    expect(screen.getByTestId('dock-status')).toHaveTextContent('frei · 60,0 mm');
    expect(screen.getByTestId('dock-layer')).toHaveTextContent('Schicht 1 von 4');
    for (const id of ['timeline-kind', 'timeline-status', 'timeline-layer', 'timeline-cursor', 'player-scrubber', 'player-play', 'player-speed']) {
      expect(screen.getByTestId(id)).toBeInTheDocument();
    }
    for (const s of ['ok', 'warn', 'collision', 'unreachable']) expect(screen.getByTestId(`timeline-legend-status-${s}`)).toBeInTheDocument();
    expect(screen.getByTestId('timeline-legend-status-ok')).toHaveTextContent('frei');
  });

  it('Kollisionsmarke pausiert beim kritischsten Sample und hebt das Glied hervor', async () => {
    const store = await demo();
    show(store);
    const c = collisionRanges(store.getState().playback!.trajectory)[0]!;
    expect(screen.getByTestId('timeline-markers')).toHaveAttribute('data-count', '1');
    act(() => store.getState().play());
    fireEvent.click(screen.getByTestId('timeline-collision-0'));
    const s = store.getState();
    expect(s.playing).toBe(false);
    expect(s.t).toBe(c.tMin);
    expect(s.highlightedLinks).toEqual([c.link]);
    expect(screen.getByTestId('dock-status')).toHaveTextContent('Kollision · −3,5 mm');
    expect(screen.getByTestId('player-play')).toBeInTheDocument();
  });

  it('Tastatur: Leertaste spielt/pausiert, Pfeile gehen je Bahnpunkt bzw. Schicht, Pos1/Ende; Eingabefelder behalten ihre Tasten', async () => {
    const store = await demo();
    show(store);
    const tS = store.getState().playback!.trajectory.t_s;
    const layer = store.getState().playback!.trajectory.layer;
    press(' ');
    expect(store.getState().playing).toBe(true);
    expect(screen.getByTestId('player-pause')).toBeInTheDocument();
    press(' ');
    expect(store.getState().playing).toBe(false);

    act(() => store.getState().scrub(0));
    press('ArrowRight');
    expect(store.getState().t).toBe(tS[1]);
    press('ArrowLeft');
    expect(store.getState().t).toBe(tS[0]);
    press('ArrowRight', true);
    const next = layer.findIndex((k) => k !== layer[0]);
    expect(store.getState().t).toBe(tS[next]);
    press('End');
    expect(store.getState().t).toBe(tS[tS.length - 1]);
    act(() => store.getState().play());
    press('Home');
    expect(store.getState().t).toBe(0);
    expect(store.getState().playing).toBe(false);

    // Im Tempo-Feld (Eingabe) bleibt die Leertaste beim Feld.
    press(' ', false, screen.getByTestId('player-speed'));
    expect(store.getState().playing).toBe(false);
    // Hat der Abspielknopf nach dem Klick den Fokus, gehen die Pfeile trotzdem an die Wiedergabe.
    act(() => store.getState().scrub(0));
    press('ArrowRight', false, screen.getByTestId('player-play'));
    expect(store.getState().t).toBe(tS[1]);
  });

  it('meldet seine Höhe für die Meldungen und räumt beim Verlassen auf', async () => {
    const store = await demo();
    const { unmount } = show(store);
    expect(document.documentElement.style.getPropertyValue('--app-dock-height')).toMatch(/^\d+px$/);
    unmount();
    expect(document.documentElement.style.getPropertyValue('--app-dock-height')).toBe('');
    // Ohne Dock keine Tastenwirkung mehr.
    press(' ');
    expect(store.getState().playing).toBe(false);
  });

  it('ohne Bahn: Platzhalter in voller Höhe mit Hinweis, bei Fehler „Erneut versuchen“', async () => {
    const run = (await demo()).getState().run;
    const store = createAppStore(createFakeApi());
    show(store);
    expect(screen.getByTestId('player-panel')).toHaveAttribute('data-ready', 'false');
    expect(screen.getByTestId('timeline-skeleton')).toBeInTheDocument();
    expect(screen.getByTestId('player-waiting')).toHaveTextContent('Erst rechts ein Modul wählen');
    expect(screen.queryByTestId('player-play')).toBeNull();
    press(' ');
    expect(store.getState().playing).toBe(false);

    act(() => store.setState({ playbackError: 'Die Wiedergabe für P01 konnte nicht geladen werden. Teil erneut wählen.', playbackErrorDetail: 'HTTP 500', partId: 'P01', run }));
    expect(await screen.findByTestId('player-error')).toHaveTextContent('Die Wiedergabe für P01 konnte nicht geladen werden.');
    expect(screen.getByTestId('player-error-retry')).toBeInTheDocument();
  });
});
