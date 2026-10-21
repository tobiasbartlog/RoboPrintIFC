import { aboutDuration, estimate, observe, stageDuration, stageNote, stageRows, startTimeline, type JobTimeline } from './jobTiming';

type Obs = Parameters<typeof observe>[1];
const run = (stage: string | null, progress: number, message: string | null = null): Obs => ({ state: 'running', stage, progress, message });

/** Abfragen nacheinander eintragen: [Zeitpunkt ms, Beobachtung]. */
function feed(steps: [number, Obs][], start = 0): JobTimeline {
  return steps.reduce((tl, [ms, st]) => observe(tl, st, ms), startTimeline(start));
}

describe('observe', () => {
  it('schreibt Stufen mit Beginn und Ende auf; die erste beginnt mit dem Job', () => {
    const tl = feed([
      [400, run('load', 0.02, 'Szenario geladen')],
      [800, run('decompose', 0.05, '3 Teil(e)')],
      [1200, run('plan', 0.05, 'Teil 1/3')],
      [2000, run('plan', 0.33, 'Teil 2/3')],
    ]);
    expect(tl.spans.map((s) => [s.stage, s.startMs, s.endMs])).toEqual([
      ['load', 0, 800],
      ['decompose', 800, 1200],
      ['plan', 1200, null],
    ]);
    // Die Meldung der laufenden Stufe folgt der letzten Abfrage.
    expect(tl.spans[2]?.message).toBe('Teil 2/3');
    expect(tl.endMs).toBeNull();
  });

  it('setzt den Anker erst nach der Vorbereitung und schließt beim Ende', () => {
    let tl = feed([[400, run('load', 0.02)]]);
    expect(tl.anchor).toBeNull();
    tl = observe(tl, run('plan', 0.1, 'Teil 1/9'), 1000);
    expect(tl.anchor).toEqual({ ms: 1000, progress: 0.1 });
    tl = observe(tl, { state: 'done', stage: 'done', progress: 1, message: 'fertig' }, 5000);
    expect(tl.endMs).toBe(5000);
    expect(tl.spans.at(-1)).toMatchObject({ stage: 'plan', endMs: 5000 });
    // Nach dem Ende ändert nichts mehr die Zeitachse.
    expect(observe(tl, run('export', 0.95), 6000)).toBe(tl);
  });

  it('beendet auch bei Abbruch und Fehler', () => {
    const tl = feed([
      [400, run('plan', 0.2)],
      [900, { state: 'cancelled', stage: null, progress: 0.2, message: 'Abgebrochen' }],
    ]);
    expect(tl.endMs).toBe(900);
    expect(tl.spans[0]?.endMs).toBe(900);
  });
});

describe('stageRows', () => {
  it('erledigt mit Dauer, aktiv mit Stand, danach wartend', () => {
    const tl = feed([
      [400, run('load', 0.02)],
      [800, run('decompose', 0.05, '12 Teile')],
      [1600, run('plan', 0.3, 'Teil 4/12')],
    ]);
    const rows = stageRows(tl, 2600);
    expect(rows.map((r) => [r.stage, r.state])).toEqual([
      ['load', 'done'],
      ['decompose', 'done'],
      ['plan', 'active'],
      ['export', 'pending'],
    ]);
    expect(rows[0]?.durationS).toBeCloseTo(0.8);
    expect(rows[1]?.durationS).toBeCloseTo(0.8);
    expect(rows[1]?.note).toBe('12 Module');
    expect(rows[2]).toMatchObject({ label: 'Planen & prüfen', note: 'Modul 4 von 12' });
    expect(rows[2]?.durationS).toBeCloseTo(1);
    expect(rows[3]?.durationS).toBeNull();
  });

  it('nie gemeldete Stufe vor der laufenden gilt als erledigt, ohne Dauer (IFC plant beim Zerlegen)', () => {
    const tl = feed([
      [400, run('decompose', 0.3, 'W3: H*-Suche')],
      [9000, run('export', 0.9, 'Export 1/27')],
    ]);
    const rows = stageRows(tl, 9500);
    expect(rows.map((r) => r.state)).toEqual(['done', 'done', 'done', 'active']);
    expect(rows[0]?.durationS).toBeNull();
    expect(rows[2]?.durationS).toBeNull();
    expect(rows[3]?.note).toBe('Programm 1 von 27');
  });

  it('vor der ersten Meldung wartet jede Stufe; unbekannte Stufen hängen hinten an', () => {
    expect(stageRows(startTimeline(0), 100).every((r) => r.state === 'pending')).toBe(true);
    const rows = stageRows(feed([[400, run('Sonderstufe', 0.5)]]), 500);
    expect(rows.at(-1)).toMatchObject({ stage: 'Sonderstufe', label: 'Sonderstufe', state: 'active' });
  });
});

describe('estimate', () => {
  it('nennt die Restzeit erst nach genug Fortschritt und Zeit', () => {
    let tl = feed([[400, run('load', 0.02)]]);
    expect(estimate(tl, 0.02, 1000)).toEqual({ elapsedS: 1, remainingS: null });
    tl = observe(tl, run('plan', 0.1), 2000);
    // 1 s nach dem Anker: zu kurz
    expect(estimate(tl, 0.3, 3000).remainingS).toBeNull();
    // 10 s nach dem Anker 0,1 → 0,3: 0,02 je s, also 35 s für die restlichen 0,7
    const e = estimate(tl, 0.3, 12000);
    expect(e.elapsedS).toBe(12);
    expect(e.remainingS).toBeCloseTo(35);
  });

  it('ohne Fortschritt seit dem Anker keine Schätzung; nach dem Ende keine Restzeit', () => {
    const tl = feed([[1000, run('decompose', 0.1)]]);
    expect(estimate(tl, 0.12, 30000).remainingS).toBeNull();
    const done = observe(tl, { state: 'done', stage: 'done', progress: 1, message: null }, 40000);
    expect(estimate(done, 1, 99000)).toEqual({ elapsedS: 40, remainingS: null });
  });
});

describe('Texte', () => {
  it('übersetzt Meldungen des Kerns in Nutzersprache', () => {
    expect(stageNote('Teil 3/12')).toBe('Modul 3 von 12');
    expect(stageNote('1 Teil(e)')).toBe('1 Modul');
    expect(stageNote('27 Teile')).toBe('27 Module');
    expect(stageNote('Export 2/5')).toBe('Programm 2 von 5');
    expect(stageNote('W3: H*-Suche')).toBe('W3: größte machbare Modulhöhe wird gesucht');
    expect(stageNote('W3: 4 Spalten, H* = 400 mm')).toBe('W3: 4 Spalten, Modulhöhe 400 mm');
    expect(stageNote('Szenario geladen')).toBe('Szenario geladen');
    expect(stageNote('  ')).toBeNull();
    expect(stageNote(null)).toBeNull();
  });

  it('formatiert Dauern', () => {
    expect(stageDuration(0.42)).toBe('0,4 s');
    expect(stageDuration(9.9)).toBe('9,9 s');
    expect(stageDuration(12.4)).toBe('12 s');
    expect(stageDuration(75)).toBe('1 min 15 s');
    expect(aboutDuration(4)).toBe('unter 10 s');
    expect(aboutDuration(33)).toBe('35 s');
    expect(aboutDuration(80)).toBe('1 min');
    expect(aboutDuration(260)).toBe('4 min');
    expect(aboutDuration(3900)).toBe('1 h 05 min');
  });
});
