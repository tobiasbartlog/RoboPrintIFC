import type { ProjectInfo } from '../contracts';
import { decomposeSummary, exportSummary, listing, modelSummary, simulationSummary, wallReasonText } from './stepSummary';

describe('wallReasonText', () => {
  it('hängt die Handlung an einen Grund ohne sie an', () => {
    expect(wallReasonText({ eligible: false, reason: 'Wand zu dünn: 24.0 mm < 60.0 mm (2 × Strangbreite 30 mm)' })).toBe(
      'Wand zu dünn: 24.0 mm < 60.0 mm (2 × Strangbreite 30 mm). Andere Wand wählen.',
    );
    expect(wallReasonText({ eligible: false, reason: 'Zu kurz.' })).toBe('Zu kurz. Andere Wand wählen.');
  });

  it('verdoppelt die Handlung nicht, wenn der Grund sie schon nennt (Fake-API)', () => {
    const reason = 'Wand ist 24 mm dick, braucht ≥ 60 mm. Andere Wand wählen.';
    expect(wallReasonText({ eligible: false, reason })).toBe(reason);
    expect(wallReasonText({ eligible: false, reason: `${reason}  ` })).toBe(reason);
  });

  it('geeignete Wand: Grund unverändert, kein Grund → null', () => {
    expect(wallReasonText({ eligible: true, reason: 'Hinweis.' })).toBe('Hinweis.');
    expect(wallReasonText({ eligible: true, reason: null })).toBeNull();
    expect(wallReasonText({ eligible: false, reason: '  ' })).toBeNull();
  });
});

describe('Statuszeilen der Seitenleisten', () => {
  const wall = (id: string, eligible: boolean) => ({
    wall_id: id,
    name: `Wand ${id}`,
    eligible,
    reason: null,
    length_mm: 1,
    height_mm: 1,
    thickness_mm: 1,
    volume_mm3: 1,
    part_ids: [],
  });
  const project: ProjectInfo = { project_id: 'p', name: 'Haus', building_mm: null, walls: [wall('a', true), wall('b', true), wall('c', false)] };

  it('Modell: Projekt, Eignung und Wahl', () => {
    expect(modelSummary(null, null)).toBe('Beispiel öffnen oder eigene IFC-Datei hochladen.');
    expect(modelSummary(project, null)).toBe('Haus · 3 Wände, 2 geeignet. Noch keine Wand gewählt.');
    expect(modelSummary(project, 'b')).toBe('Haus · 3 Wände, 2 geeignet. Gewählt: Wand b.');
  });

  it('Zerlegen & prüfen: läuft, fertig, veraltet, gesperrt, bereit', () => {
    const base = { running: false, cancelled: false, stage: null, stale: false, direct: false, blocked: null, parts: null };
    const parts = [{ status: 'machbar' as const }, { status: 'nicht machbar' as const }];
    expect(decomposeSummary({ ...base, running: true, stage: 'Planen' })).toBe('Rechnet: Planen.');
    expect(decomposeSummary({ ...base, parts })).toBe('Fertig. 1 von 2 Modulen sind machbar.');
    expect(decomposeSummary({ ...base, parts, stale: true })).toMatch(/^Veraltet: .* Zuletzt: 1 von 2/);
    expect(decomposeSummary({ ...base, parts, direct: true })).toBe('Gespeicherter Lauf. 1 von 2 Modulen sind machbar.');
    expect(decomposeSummary({ ...base, blocked: 'Erst eine Wand wählen.' })).toBe('Erst eine Wand wählen.');
    expect(decomposeSummary({ ...base, cancelled: true })).toMatch(/^Abgebrochen/);
    expect(decomposeSummary(base)).toMatch(/^Bereit/);
    expect(decomposeSummary({ ...base, parts, failed: true })).toMatch(/^Die letzte Rechnung ist fehlgeschlagen/);
  });

  it('Simulation: Befund aus den Bahnkennzahlen', () => {
    const tr = { d_min_mm: 4, dauer_s: 1, n: 10, n_ok: 7, n_warn: 3, n_collision: 0, n_unreachable: 0, zweig_wechsel_in_ringen: 0 };
    expect(simulationSummary(null, 1, null)).toBe('Modul wählen und abspielen.');
    expect(simulationSummary('P01', 18, tr)).toBe('P01 und 17 gleiche Module: keine Kollision, 3 Bahnpunkte unter dem Sollabstand.');
    expect(simulationSummary('P02', 1, { ...tr, n_warn: 0, n_collision: 2, n_unreachable: 1 })).toBe('P02: 2 Bahnpunkte mit Kollision, 1 Bahnpunkt unerreichbar.');
  });

  it('Export: druckbereit und nicht machbar', () => {
    const p = (id: string, ok: boolean) => ({ part_id: id, status: ok ? ('machbar' as const) : ('nicht machbar' as const) });
    expect(exportSummary([p('P01', true), p('P02', false)], false)).toBe('1 von 2 Programmen sind druckbereit. P02 ist nicht machbar.');
    const many = [p('P01', true), ...['P02', 'P03', 'P04', 'P05', 'P06'].map((id) => p(id, false))];
    expect(exportSummary(many, false)).toBe('1 von 6 Programmen sind druckbereit. P02, P03, P04 und 2 weitere sind nicht machbar.');
    expect(exportSummary([p('P01', true)], true)).toBe('Veraltet: erst neu prüfen. 1 von 1 Programm ist druckbereit.');
    expect(exportSummary(null, false)).toMatch(/Erst zerlegen/);
  });

  it('listing', () => {
    expect(listing([])).toBe('');
    expect(listing(['a'])).toBe('a');
    expect(listing(['a', 'b', 'c'])).toBe('a, b und c');
  });
});
