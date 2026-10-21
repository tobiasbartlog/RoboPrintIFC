import { createFakeApi } from './fakeApi';
import { createAppStore, isJobRunning, selectStatuses, startBlock } from './store';

async function until(cond: () => boolean, ms = 3000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('Zeitüberschreitung');
    await new Promise((r) => setTimeout(r, 5));
  }
}

async function ready(mode: 'fixture' | 'ok' = 'ok', polls = 3) {
  const store = createAppStore(createFakeApi({ mode, polls }), { pollMs: 1 });
  await store.getState().openExample('fixture/run_demo');
  store.getState().selectWall('box');
  return store;
}

describe('Store gegen Fake-API', () => {
  it('Projekt öffnen liefert Wände inklusive ungeeigneter mit Grund', async () => {
    const store = await ready();
    const walls = store.getState().project?.walls ?? [];
    expect(walls.map((w) => w.eligible)).toEqual([true, false]);
    expect(walls[1]?.reason).toMatch(/dick/);
  });

  it('Job läuft über Stufen bis zum Lauf; Status danach aktuell', async () => {
    const store = await ready();
    expect(selectStatuses(store.getState()).decompose).toBe('fehlt');
    const p = store.getState().startJob();
    await until(() => isJobRunning(store.getState()));
    await p;
    await until(() => store.getState().run !== null);
    const s = store.getState();
    expect(s.run?.summary.parts[0]?.status).toBe('machbar');
    expect(s.partId).toBe('P01');
    expect(selectStatuses(s)).toMatchObject({ model: 'aktuell', decompose: 'aktuell', export: 'aktuell' });
  });

  it('Fixture-Modus: Teil nicht machbar mit Ursache', async () => {
    const store = await ready('fixture');
    await store.getState().startJob();
    await until(() => store.getState().run !== null);
    const run = store.getState().run;
    expect(run?.summary.parts[0]?.status).toBe('nicht machbar');
    expect(run?.parts.P01?.cause?.message).toBeTruthy();
  });

  it('Wand- oder Parameteränderung macht Ergebnisse veraltet', async () => {
    const store = await ready();
    await store.getState().startJob();
    await until(() => store.getState().run !== null);
    store.getState().setParam('v_print_mm_s', 120);
    expect(selectStatuses(store.getState()).export).toBe('veraltet');
    store.getState().resetParam('v_print_mm_s');
    expect(selectStatuses(store.getState()).export).toBe('aktuell');
    store.getState().selectWall('duenn');
    expect(selectStatuses(store.getState()).simulation).toBe('veraltet');
  });

  it('Abbrechen beendet den Job ohne Lauf', async () => {
    const store = createAppStore(createFakeApi({ polls: 50 }), { pollMs: 1 });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    const p = store.getState().startJob();
    await until(() => store.getState().job.jobId !== null);
    await store.getState().cancelJob();
    await p;
    await until(() => store.getState().job.state?.state === 'cancelled');
    expect(store.getState().run).toBeNull();
  });

  it('neues Projekt verwirft den Lauf', async () => {
    const store = await ready();
    await store.getState().startJob();
    await until(() => store.getState().run !== null);
    await store.getState().openExample('fixture/run_demo');
    expect(store.getState().run).toBeNull();
    expect(store.getState().wallId).toBeNull();
  });

  it('Änderungen zurücknehmen stellt Wand, Einstellungen und Muster des Laufs wieder her', async () => {
    const store = await ready();
    await store.getState().startJob();
    await until(() => store.getState().run !== null);
    store.getState().setParam('v_print_mm_s', 120);
    store.getState().setPatternChoice({ layer_order: 'alternate' });
    store.getState().selectWall('duenn');
    store.getState().setParam('dialect', 'v3');
    expect(selectStatuses(store.getState()).decompose).toBe('veraltet');
    store.getState().revertToRun();
    const s = store.getState();
    expect(s.params.v_print_mm_s).toBe(100);
    // Der im Export gewählte Dialekt bleibt; er gehört nicht zum Lauf.
    expect(s.params.dialect).toBe('v3');
    expect(s.patternChoice.layer_order).toBe('');
    expect(s.wallId).toBe('box');
    expect(selectStatuses(s).decompose).toBe('aktuell');
  });

  it('Rückgängig nach „Alle zurücksetzen“: replaceParams setzt die alten Werte (Kopie)', async () => {
    const store = await ready();
    store.getState().setParam('v_print_mm_s', 120);
    const before = store.getState().params;
    store.getState().resetParams();
    store.getState().replaceParams(before);
    expect(store.getState().params.v_print_mm_s).toBe(120);
    expect(store.getState().params).not.toBe(before);
  });

  it('„Alle zurücksetzen“ lässt den Dialekt des Exports stehen', async () => {
    const store = await ready();
    store.getState().setParam('v_print_mm_s', 120);
    store.getState().setParam('dialect', 'v3');
    store.getState().resetParams();
    expect(store.getState().params.v_print_mm_s).toBe(100);
    expect(store.getState().params.dialect).toBe('v3');
  });

  it('DRL-Programme: ein Abruf je Modul und Dialekt, Fehler werden nicht gemerkt', async () => {
    const api = createFakeApi({ mode: 'ok', polls: 1 });
    const store = createAppStore(api, { pollMs: 1 });
    await expect(store.getState().loadDrl('P01', 'v2')).rejects.toThrow('Kein Lauf');
    await store.getState().openRun('run_demo');
    const load = vi.spyOn(api, 'loadRun');
    const a = await store.getState().loadDrl('P01', 'v2');
    const b = await store.getState().loadDrl('P01', 'v2');
    const c = await store.getState().loadDrl('P01', 'v3');
    expect(a).toBe(b);
    expect(c).toContain('Dialekt v3');
    expect(load.mock.calls.map((x) => x[1])).toEqual(['parts/P01/program.v2.drl', 'parts/P01/program.v3.drl']);
    load.mockRejectedValueOnce(new Error('HTTP 500'));
    await expect(store.getState().loadDrl('P02', 'v2')).rejects.toThrow('HTTP 500');
    load.mockResolvedValueOnce('# P02');
    await expect(store.getState().loadDrl('P02', 'v2')).resolves.toBe('# P02');
  });

  it('Startprüfung: erreichbar, nicht erreichbar, keine Antwort', async () => {
    const ok = createAppStore(createFakeApi());
    expect(ok.getState().connection).toBe('unknown');
    await ok.getState().checkConnection();
    expect(ok.getState()).toMatchObject({ connection: 'ok', connectionBusy: false, connectionError: null });

    const downApi = createFakeApi();
    downApi.health = () => Promise.reject(new Error('HTTP 502'));
    const down = createAppStore(downApi);
    await down.getState().checkConnection();
    expect(down.getState()).toMatchObject({ connection: 'down', connectionError: 'HTTP 502' });

    const slowApi = createFakeApi();
    slowApi.health = () => new Promise(() => {});
    const slow = createAppStore(slowApi, { healthTimeoutMs: 20 });
    await slow.getState().checkConnection();
    expect(slow.getState().connection).toBe('down');
    expect(slow.getState().connectionError).toMatch(/Keine Antwort/);
  });

  it('Name der Quelle steht während des Ladens bereit (Ladeanzeige)', async () => {
    const store = createAppStore(createFakeApi({ latencyMs: 5 }), { pollMs: 1 });
    await store.getState().loadExamples();
    const p = store.getState().openExample('fixture/run_demo');
    expect(store.getState().projectBusyName).toBe('Demo-Box (Fixture)');
    await p;
    expect(store.getState().projectBusyName).toBeNull();
  });

  it('Wandvorschau startet als Raster und lässt sich auf die Hausansicht umstellen', async () => {
    const store = await ready();
    expect(store.getState().wallView).toBe('raster');
    store.getState().setWallView('haus');
    expect(store.getState().wallView).toBe('haus');
  });
});

describe('Schritt 2: Zeitachse, Einstellungen, Sprung in die Simulation', () => {
  it('schreibt die Stufen der Rechnung mit Zeiten mit (Uhr austauschbar)', async () => {
    let clock = 1000;
    const store = createAppStore(createFakeApi({ mode: 'ok', polls: 8 }), {
      pollMs: 1,
      now: () => (clock += 500),
    });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    await store.getState().startJob();
    await until(() => store.getState().run !== null);
    const tl = store.getState().job.timeline;
    expect(tl?.startMs).toBe(1500);
    expect(tl?.endMs).not.toBeNull();
    // Fake meldet die Stufen des Kerns: Laden, Zerlegen, Planen (Teil 1/1), Programme; die erste beginnt mit dem Job
    expect(tl?.spans.map((s) => s.stage)).toEqual(['load', 'decompose', 'plan', 'export']);
    expect(tl?.spans[0]?.startMs).toBe(1500);
    expect(tl?.spans.find((s) => s.stage === 'plan')?.message).toBe('Teil 1/1');
    expect(tl?.spans.every((s) => s.endMs !== null && s.endMs >= s.startMs)).toBe(true);
  });

  it('„Ändern“ öffnet die Einstellungen; ein neuer Lauf klappt sie zu', async () => {
    const store = await ready();
    store.getState().setSettingsOpen(true);
    expect(store.getState().settingsOpen).toBe(true);
    const p = store.getState().startJob();
    expect(store.getState().settingsOpen).toBe(false);
    await p;
    await until(() => store.getState().run !== null);
    store.getState().setSettingsOpen(true);
    await store.getState().openExample('fixture/run_demo');
    expect(store.getState().settingsOpen).toBe(false);
  });

  it('inspectPart wählt das Modul, springt pausiert zum Zeitpunkt und öffnet die Simulation', async () => {
    const store = await ready('fixture');
    await store.getState().startJob();
    await until(() => store.getState().run !== null);
    store.setState({ playing: true });
    store.getState().inspectPart('P01', 76.5);
    const s = store.getState();
    expect(s).toMatchObject({ step: 'simulation', partId: 'P01', t: 76.5, playing: false });
    // ohne Zeitpunkt vom Anfang
    store.getState().inspectPart('P01');
    expect(store.getState().t).toBe(0);
  });
});

describe('Rechnung: Abbrechen, Verbindung, Vorbedingung', () => {
  async function running(api = createFakeApi({ mode: 'ok', polls: 4 }), opts: Parameters<typeof createAppStore>[1] = {}) {
    const store = createAppStore(api, { pollMs: 1, ...opts });
    await store.getState().openExample('fixture/run_demo');
    store.getState().selectWall('box');
    return store;
  }

  it('gescheitertes Abbrechen landet nicht in job.error: Ergebnis danach ohne Fehlschlag', async () => {
    const api = createFakeApi({ mode: 'ok', polls: 4 });
    api.cancelJob = () => Promise.reject(new Error('HTTP 502'));
    const store = await running(api);
    const p = store.getState().startJob();
    await until(() => store.getState().job.jobId !== null);
    const sent = store.getState().cancelJob();
    expect(store.getState().job.cancelling).toBe(true);
    expect(await sent).toBe(false);
    expect(store.getState().job).toMatchObject({ cancelling: false, error: null, cancelErrorDetail: 'HTTP 502' });
    expect(store.getState().job.cancelError).toMatch(/^Abbrechen hat nicht geklappt\. Die Rechnung läuft weiter/);
    await p;
    await until(() => store.getState().run !== null);
    const s = store.getState();
    expect(s.job).toMatchObject({ error: null, cancelError: null, cancelling: false });
    expect(s.jobOutcome?.kind).toBe('done');
  });

  it('Abfrage scheitert: Rechnung läuft weiter („lost“), nach erneuter Antwort normal zu Ende', async () => {
    const api = createFakeApi({ mode: 'ok', polls: 2 });
    const getJob = api.getJob.bind(api);
    let fails = 2;
    api.getJob = (id) => (fails-- > 0 ? Promise.reject(new Error('Failed to fetch')) : getJob(id));
    const store = await running(api, { lostRetryMs: 2 });
    const p = store.getState().startJob();
    await until(() => store.getState().job.lost !== null);
    expect(isJobRunning(store.getState())).toBe(true);
    expect(store.getState().job.lost?.detail).toBe('Failed to fetch');
    await p;
    expect(store.getState().run).not.toBeNull();
    expect(store.getState().job).toMatchObject({ lost: null, error: null });
  });

  it('Abfrage: 4xx (Job unbekannt) gibt sofort auf, lange Unterbrechung nach der Frist', async () => {
    const gone = createFakeApi();
    gone.getJob = () => Promise.reject(Object.assign(new Error('HTTP 404'), { status: 404 }));
    const a = await running(gone);
    await a.getState().startJob();
    expect(a.getState().job).toMatchObject({ state: null, lost: null, errorDetail: 'HTTP 404' });
    expect(a.getState().jobOutcome?.kind).toBe('failed');

    let clock = 0;
    const down = createFakeApi();
    down.getJob = () => Promise.reject(new Error('Failed to fetch'));
    const b = await running(down, { lostRetryMs: 1, lostGiveUpMs: 1000, now: () => (clock += 300) });
    await b.getState().startJob();
    expect(b.getState().job.error).toMatch(/nicht gestartet oder verfolgt/);
    expect(b.getState().jobOutcome?.kind).toBe('failed');
  });

  it('startBlock: eine Vorbedingung für alle Start-Knöpfe; startJob hält sich daran', async () => {
    const store = createAppStore(createFakeApi(), { pollMs: 1 });
    expect(startBlock(store.getState())).toMatchObject({ text: 'Erst ein Modell wählen.', goto: 'model' });
    await store.getState().openExample('fixture/run_demo');
    expect(startBlock(store.getState())).toMatchObject({ goto: 'model' });
    store.getState().selectWall('box');
    expect(startBlock(store.getState())).toBeNull();
    store.getState().setParam('v_print_mm_s', 0);
    expect(startBlock(store.getState())).toEqual({ text: 'Erst die Druckeinstellungen korrigieren: Druckgeschwindigkeit.', goto: 'decompose', settings: true });
    await store.getState().startJob();
    expect(store.getState().job.state).toBeNull();
  });

  it('Beispielliste: erfolgreiches Wiederholen nimmt die Fehlermeldung zurück', async () => {
    const api = createFakeApi();
    const list = api.listExamples.bind(api);
    let fail = true;
    api.listExamples = () => (fail ? Promise.reject(new Error('Failed to fetch')) : list());
    const store = createAppStore(api);
    await store.getState().loadExamples();
    expect(store.getState().projectError).toMatch(/Beispielliste/);
    fail = false;
    await store.getState().loadExamples();
    expect(store.getState()).toMatchObject({ projectError: null, projectErrorDetail: null });
    expect(store.getState().examples.length).toBeGreaterThan(0);
  });
});
