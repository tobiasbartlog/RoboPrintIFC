import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from '../App';
import { createFakeApi } from '../state/fakeApi';
import { fakeUrl } from './StartScreen';

describe('Start: Rechenkern prüfen', () => {
  it('nicht erreichbar: Startbefehl, Erneut versuchen, Weg zu den Beispieldaten', async () => {
    const api = createFakeApi();
    let up = false;
    api.health = () => (up ? Promise.resolve({ status: 'ok', version: '1', versions: {} }) : Promise.reject(new Error('HTTP 502 Bad Gateway')));
    render(<App api={api} />);
    const down = await screen.findByTestId('connection-down');
    expect(down).toHaveTextContent('Rechenkern nicht erreichbar');
    expect(down).toHaveTextContent('scripts/dev.ps1');
    expect(screen.getByTestId('connection-fake')).toHaveAttribute('href', expect.stringContaining('fake=1'));
    fireEvent.click(screen.getByTestId('connection-detail-toggle'));
    expect(screen.getByTestId('connection-detail')).toHaveTextContent('HTTP 502');
    // Die App erscheint erst, wenn der Kern antwortet
    expect(screen.queryByTestId('example-demo')).toBeNull();
    up = true;
    fireEvent.click(screen.getByTestId('connection-retry'));
    expect(await screen.findByTestId('example-demo')).toBeInTheDocument();
  });

  it('schnelle Antwort: kein Startbildschirm; langsame: ruhiger Startbildschirm nach 0,3 s', async () => {
    const fast = createFakeApi();
    const { unmount } = render(<App api={fast} />);
    expect(screen.queryByTestId('app-splash')).toBeNull();
    await screen.findByTestId('example-demo');
    unmount();

    const slow = createFakeApi();
    let release: () => void = () => {};
    slow.health = () => new Promise((resolve) => (release = () => resolve({ status: 'ok', version: '1', versions: {} })));
    render(<App api={slow} />);
    expect(screen.queryByTestId('app-splash')).toBeNull();
    expect(await screen.findByTestId('app-splash', {}, { timeout: 2000 })).toHaveTextContent('Rechenkern wird verbunden');
    release();
    await waitFor(() => expect(screen.queryByTestId('app-splash')).toBeNull());
    expect(await screen.findByTestId('example-demo')).toBeInTheDocument();
  });

  it('Beispieldaten: dieselbe Adresse mit ?fake=1', () => {
    expect(fakeUrl('http://127.0.0.1:5173/?run=verify/S1')).toBe('http://127.0.0.1:5173/?run=verify%2FS1&fake=1');
    expect(fakeUrl('http://127.0.0.1:5173/')).toBe('http://127.0.0.1:5173/?fake=1');
  });
});
