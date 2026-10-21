import { MantineProvider } from '@mantine/core';
import { Notifications, notifications } from '@mantine/notifications';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createFakeApi } from '../state/fakeApi';
import type { View } from '../state/viewContext';
import { createAppStore, type AppStore } from '../state/store';
import { StoreProvider } from '../state/storeContext';
import { JobNotifier, jobToast } from './JobNotifier';
import { JobPill } from './JobPill';
import { TOAST_AUTO_CLOSE, toastData } from './notify';

async function ready(polls = 2): Promise<AppStore> {
  const store = createAppStore(createFakeApi({ mode: 'ok', polls }), { pollMs: 1 });
  await store.getState().openExample('fixture/run_demo');
  store.getState().selectWall('box');
  return store;
}

function wrap(store: AppStore, children: ReactNode) {
  return (
    <MantineProvider>
      <Notifications />
      <StoreProvider store={store}>{children}</StoreProvider>
    </MantineProvider>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  act(() => notifications.clean());
});

describe('Meldungen: Regeln', () => {
  it('Erfolg schließt nach 5 s, Warnung nach 8 s, Fehler bleibt', () => {
    expect(TOAST_AUTO_CLOSE).toEqual({ success: 5000, info: 5000, warning: 8000, error: false });
    expect(toastData({ kind: 'error', title: 'x' })).toMatchObject({ autoClose: false, color: 'red', withCloseButton: true });
    expect(toastData({ kind: 'success', title: 'x' }).autoClose).toBe(5000);
  });

  it('Ausgang → Art: fertig ok Erfolg, mit Problemen Warnung, Fehler mit Details und Neustart, Abbruch Hinweis', () => {
    const h = { open: () => {}, retry: () => {} };
    expect(jobToast({ seq: 1, kind: 'done', ok: 2, total: 2, bad: [] }, h)).toMatchObject({ kind: 'success', title: 'Prüfung fertig: 2 von 2 machbar', id: 'job-1' });
    expect(jobToast({ seq: 1, kind: 'done', ok: 1, total: 2, bad: ['P12'] }, h)).toMatchObject({ kind: 'warning', message: 'P12 ist nicht machbar.' });
    const failed = jobToast({ seq: 2, kind: 'failed', message: 'Die Rechnung ist fehlgeschlagen.', detail: 'Traceback' }, h);
    expect(failed).toMatchObject({ kind: 'error', detail: 'Traceback', retry: { label: 'Erneut starten' } });
    expect(jobToast({ seq: 3, kind: 'cancelled' }, h).kind).toBe('info');
  });
});

describe('JobNotifier: genau eine Meldung je Job, nur abseits von „Zerlegen & prüfen“', () => {
  it('meldet einmal, auch nach Neu-Rendern und erneutem Einhängen; „Ergebnis ansehen“ führt zum Schritt', async () => {
    const store = await ready();
    const show = vi.spyOn(notifications, 'show');
    const onOpen = vi.fn();
    const ui = (view: View) => wrap(store, <JobNotifier view={view} onOpenStep={onOpen} />);
    const { rerender, unmount } = render(ui('pattern'));
    await act(() => store.getState().startJob());
    await waitFor(() => expect(store.getState().jobOutcome).not.toBeNull());
    expect(show).toHaveBeenCalledTimes(1);
    rerender(ui('pattern'));
    unmount();
    render(ui('pattern'));
    expect(show).toHaveBeenCalledTimes(1);
    fireEvent.click(await screen.findByTestId('toast-job-action'));
    expect(onOpen).toHaveBeenCalledWith('decompose');
  });

  it('am Ort der Handlung keine Meldung; der Ausgang gilt als gesehen (keine Pille)', async () => {
    const store = await ready();
    store.getState().setStep('decompose');
    const show = vi.spyOn(notifications, 'show');
    render(wrap(store, <JobNotifier view="flow" onOpenStep={() => {}} />));
    await act(() => store.getState().startJob());
    await waitFor(() => expect(store.getState().jobOutcome?.dismissed).toBe(true));
    expect(show).not.toHaveBeenCalled();
  });
});

describe('JobPill in der Kopfzeile', () => {
  it('läuft: Prozent, Abbrechen; danach keine Pille für den Abbruch', async () => {
    const store = await ready(200);
    render(wrap(store, <JobPill onOpen={() => {}} hideRunning={false} />));
    const p = store.getState().startJob();
    const pill = await screen.findByTestId('job-pill');
    expect(pill).toHaveAttribute('data-state', 'running');
    expect(pill).toHaveTextContent('%');
    await waitFor(() => expect(screen.getByTestId('job-pill-cancel')).toBeEnabled());
    fireEvent.click(screen.getByTestId('job-pill-cancel'));
    await act(() => p);
    await waitFor(() => expect(screen.queryByTestId('job-pill')).toBeNull());
  });

  it('fertig: „Fertig: x von n machbar“ bis zum Klick; Klick führt zum Ergebnis und blendet sie aus', async () => {
    const store = await ready();
    const onOpen = vi.fn();
    render(wrap(store, <JobPill onOpen={onOpen} hideRunning />));
    await act(() => store.getState().startJob());
    const pill = await screen.findByTestId('job-pill');
    expect(pill).toHaveAttribute('data-state', 'done');
    expect(pill).toHaveAttribute('data-tone', 'ok');
    expect(pill).toHaveTextContent('Fertig: 1 von 1 machbar');
    fireEvent.click(screen.getByTestId('job-pill-open'));
    expect(onOpen).toHaveBeenCalled();
    expect(screen.queryByTestId('job-pill')).toBeNull();
  });

  it('fehlgeschlagen: rot mit „Details“, wegklickbar', async () => {
    const api = createFakeApi();
    api.getJob = async () => ({ state: 'failed', progress: 0.2, stage: null, message: 'Traceback', run_id: null });
    const store = createAppStore(api, { pollMs: 1 });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    render(wrap(store, <JobPill onOpen={() => {}} hideRunning />));
    await act(() => store.getState().startJob());
    const pill = await screen.findByTestId('job-pill');
    expect(pill).toHaveAttribute('data-tone', 'error');
    expect(pill).toHaveTextContent('Details');
    fireEvent.click(screen.getByTestId('job-pill-dismiss'));
    expect(screen.queryByTestId('job-pill')).toBeNull();
  });
});
