import { createFakeApi } from './fakeApi';
import { createAppStore, isJobRunning, selectStatuses } from './store';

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
    expect(selectStatuses(store.getState()).decompose).toBe('veraltet');
    store.getState().revertToRun();
    const s = store.getState();
    expect(s.params.v_print_mm_s).toBe(100);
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
