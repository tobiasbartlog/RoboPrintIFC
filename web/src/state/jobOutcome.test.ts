import type { ApiPort } from './apiPort';
import { createFakeApi } from './fakeApi';
import { badText, doneOutcome, outcomeText, subscribeJobOutcome, type JobOutcome } from './jobOutcome';
import { createAppStore } from './store';

async function until(cond: () => boolean, ms = 3000) {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('Zeitüberschreitung');
    await new Promise((r) => setTimeout(r, 5));
  }
}

async function ready(api: ApiPort = createFakeApi({ mode: 'ok', polls: 2 })) {
  const store = createAppStore(api, { pollMs: 1 });
  await store.getState().openExample('fixture/run_demo');
  store.getState().selectWall('box');
  return store;
}

describe('Ausgang einer Rechnung: Texte', () => {
  it('alles machbar: grün, „Fertig: x von n machbar“', () => {
    const o = doneOutcome(1, [
      { part_id: 'P01', status: 'machbar' },
      { part_id: 'P02', status: 'machbar' },
    ]);
    expect(outcomeText(o)).toMatchObject({ tone: 'ok', short: 'Fertig: 2 von 2 machbar', title: 'Prüfung fertig: 2 von 2 machbar' });
  });

  it('mit Problemen: Warnung, nennt die Module', () => {
    const o = doneOutcome(1, [
      { part_id: 'P01', status: 'machbar' },
      { part_id: 'P12', status: 'nicht machbar' },
    ]);
    expect(outcomeText(o)).toMatchObject({ tone: 'warn', short: 'Fertig: 1 von 2 machbar', message: 'P12 ist nicht machbar.' });
    expect(badText(['P01', 'P02', 'P03', 'P04'])).toBe('P01, P02 und 2 weitere sind nicht machbar.');
  });

  it('fehlgeschlagen: was passiert ist als Überschrift, die Handlung als Meldung', () => {
    const o: JobOutcome = { seq: 3, kind: 'failed', message: 'Die Rechnung ist fehlgeschlagen. Wand oder Parameter ändern und erneut starten.', detail: 'Traceback' };
    expect(outcomeText(o)).toEqual({
      tone: 'error',
      short: 'Rechnung fehlgeschlagen',
      title: 'Die Rechnung ist fehlgeschlagen',
      message: 'Wand oder Parameter ändern und erneut starten.',
    });
  });
});

describe('Ausgang einer Rechnung: genau eine Meldung je Job', () => {
  it('fertig: einmal, nicht beim Wegklicken, nicht nach erneutem Abonnieren', async () => {
    const store = await ready();
    const seen: JobOutcome[] = [];
    const off = subscribeJobOutcome(store, (o) => seen.push(o));
    await store.getState().startJob();
    await until(() => store.getState().jobOutcome !== null);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ kind: 'done', ok: 1, total: 1 });
    // Neu-Rendern und erneutes Einhängen: ein neues Abo meldet den alten Ausgang nicht noch einmal
    off();
    const again: JobOutcome[] = [];
    const off2 = subscribeJobOutcome(store, (o) => again.push(o));
    store.getState().setParam('v_print_mm_s', 120);
    store.getState().dismissJobOutcome();
    expect(store.getState().jobOutcome?.dismissed).toBe(true);
    expect(again).toHaveLength(0);
    // Ein zweiter Job meldet sich wieder genau einmal
    await store.getState().startJob();
    await until(() => again.length > 0);
    await new Promise((r) => setTimeout(r, 20));
    expect(again).toHaveLength(1);
    expect(again[0]!.seq).not.toBe(seen[0]!.seq);
    off2();
  });

  it('Wegklicken ändert den Stand nur einmal (zweites Mal ohne Wirkung)', async () => {
    const store = await ready();
    await store.getState().startJob();
    await until(() => store.getState().jobOutcome !== null);
    store.getState().dismissJobOutcome();
    const s1 = store.getState();
    store.getState().dismissJobOutcome();
    expect(store.getState()).toBe(s1);
  });

  it('abgebrochen und fehlgeschlagen sind eigene Ausgänge', async () => {
    const cancelStore = createAppStore(createFakeApi({ polls: 50 }), { pollMs: 1 });
    await cancelStore.getState().openExample('fixture/run_demo');
    cancelStore.getState().selectWall('box');
    const p = cancelStore.getState().startJob();
    await until(() => cancelStore.getState().job.jobId !== null);
    await cancelStore.getState().cancelJob();
    await p;
    expect(cancelStore.getState().jobOutcome).toMatchObject({ kind: 'cancelled' });

    const api = createFakeApi();
    api.getJob = async () => ({ state: 'failed', progress: 0.3, stage: 'plan', message: 'IK ohne Lösung', run_id: null });
    const failStore = await ready(api);
    await failStore.getState().startJob();
    expect(failStore.getState().jobOutcome).toMatchObject({ kind: 'failed', detail: 'IK ohne Lösung' });
    expect(failStore.getState().job.error).toMatch(/fehlgeschlagen/);
  });

  it('neuer Start löscht den alten Ausgang, neues Projekt ebenso', async () => {
    const store = await ready();
    await store.getState().startJob();
    await until(() => store.getState().jobOutcome !== null);
    const p = store.getState().startJob();
    expect(store.getState().jobOutcome).toBeNull();
    await p;
    await until(() => store.getState().jobOutcome !== null);
    await store.getState().openExample('fixture/run_demo');
    expect(store.getState().jobOutcome).toBeNull();
  });
});
