import { MantineProvider } from '@mantine/core';
import { Notifications, notifications } from '@mantine/notifications';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createFakeApi } from '../state/fakeApi';
import type { View } from '../state/viewContext';
import { createAppStore, isJobRunning, type AppStore } from '../state/store';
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
  it('läuft: Prozent, Abbrechen mit derselben Rückfrage wie die Karte; danach keine Pille für den Abbruch', async () => {
    const store = await ready(200);
    render(wrap(store, <JobPill onOpen={() => {}} hideRunning={false} />));
    const p = store.getState().startJob();
    const pill = await screen.findByTestId('job-pill');
    expect(pill).toHaveAttribute('data-state', 'running');
    expect(pill).toHaveTextContent('%');
    await waitFor(() => expect(screen.getByTestId('job-pill-cancel')).toBeEnabled());
    // Ein Klick aufs X bricht nicht ab, er fragt nach; der Fokus steht auf „Weiterrechnen“.
    fireEvent.click(screen.getByTestId('job-pill-cancel'));
    const ask = await screen.findByTestId('job-pill-cancel-ask');
    expect(ask).toHaveTextContent('Das bisher Gerechnete wird verworfen');
    await waitFor(() => expect(screen.getByTestId('job-pill-cancel-keep')).toHaveFocus());
    fireEvent.click(screen.getByTestId('job-pill-cancel-keep'));
    expect(isJobRunning(store.getState())).toBe(true);
    fireEvent.click(screen.getByTestId('job-pill-cancel'));
    fireEvent.click(await screen.findByTestId('job-pill-cancel-confirm'));
    await act(() => p);
    expect(store.getState().job.state?.state).toBe('cancelled');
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

describe('JobNotifier: Ansage, Verbindung, Abbrechen gescheitert', () => {
  it('am Ort der Handlung sagt die Statuszeile Stufe und Ausgang an (ohne Meldung)', async () => {
    const store = await ready(4);
    store.getState().setStep('decompose');
    render(wrap(store, <JobNotifier view="flow" onOpenStep={() => {}} />));
    const announcer = screen.getByTestId('job-announcer');
    expect(announcer).toHaveAttribute('role', 'status');
    expect(announcer).toHaveTextContent('');
    const p = store.getState().startJob();
    await waitFor(() => expect(announcer).toHaveTextContent(/^Zerlegen & prüfen/));
    await act(() => p);
    await waitFor(() => expect(announcer).toHaveTextContent('Prüfung fertig: 1 von 1 machbar. Das Modul lässt sich drucken.'));
  });

  it('abseits sagt die Meldung den Ausgang an, die Statuszeile schweigt dazu', async () => {
    const store = await ready();
    render(wrap(store, <JobNotifier view="pattern" onOpenStep={() => {}} />));
    await act(() => store.getState().startJob());
    expect(await screen.findByTestId('toast-job')).toBeInTheDocument();
    expect(screen.getByTestId('job-announcer')).toHaveTextContent('');
  });

  it('Verbindung unterbrochen: Meldung mit „Jetzt versuchen“, die Rechnung läuft weiter und endet normal', async () => {
    const api = createFakeApi({ mode: 'ok', polls: 2 });
    const getJob = api.getJob.bind(api);
    let fails = 2;
    api.getJob = (id) => (fails-- > 0 ? Promise.reject(new Error('Failed to fetch')) : getJob(id));
    const store = createAppStore(api, { pollMs: 1, lostRetryMs: 60_000 });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    render(wrap(store, <JobNotifier view="flow" onOpenStep={() => {}} />));
    const p = store.getState().startJob();
    expect(await screen.findByTestId('toast-connection')).toBeInTheDocument();
    expect(isJobRunning(store.getState())).toBe(true);
    // „Jetzt versuchen“ wartet nicht die 60 s ab; die Meldung bleibt, bis wieder Antwort kommt.
    fireEvent.click(screen.getByTestId('toast-connection-action'));
    fireEvent.click(await screen.findByTestId('toast-connection-action'));
    await act(() => p);
    expect(store.getState().run).not.toBeNull();
    await waitFor(() => expect(screen.queryByTestId('toast-connection')).toBeNull());
  });

  it('„Erneut starten“ bei ungültigen Einstellungen startet nicht, sondern führt zu den Einstellungen', async () => {
    const api = createFakeApi();
    api.getJob = async () => ({ state: 'failed', progress: 0.2, stage: null, message: 'Traceback', run_id: null });
    const store = createAppStore(api, { pollMs: 1 });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    const onOpen = vi.fn();
    render(wrap(store, <JobNotifier view="pattern" onOpenStep={onOpen} />));
    await act(() => store.getState().startJob());
    act(() => store.getState().setParam('v_print_mm_s', 0));
    const start = vi.spyOn(store.getState(), 'startJob');
    fireEvent.click(await screen.findByTestId('toast-job-retry'));
    expect(start).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledWith('decompose');
    expect(store.getState().settingsOpen).toBe(true);
  });

  it('Abbrechen gescheitert abseits von Schritt 2: Fehlermeldung mit „Erneut abbrechen“', async () => {
    const api = createFakeApi({ mode: 'ok', polls: 200 });
    const cancel = api.cancelJob.bind(api);
    let fail = true;
    api.cancelJob = (id) => (fail ? Promise.reject(new Error('HTTP 502')) : cancel(id));
    const store = createAppStore(api, { pollMs: 1 });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    render(wrap(store, <JobNotifier view="flow" onOpenStep={() => {}} />));
    const p = store.getState().startJob();
    await waitFor(() => expect(store.getState().job.jobId).not.toBeNull());
    await act(async () => {
      expect(await store.getState().cancelJob()).toBe(false);
    });
    expect(await screen.findByTestId('toast-cancel')).toHaveTextContent('Die Rechnung läuft weiter');
    fail = false;
    fireEvent.click(screen.getByTestId('toast-cancel-retry'));
    await act(() => p);
    expect(store.getState().job.state?.state).toBe('cancelled');
  });
});
