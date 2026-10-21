import { DEFAULT_PARAMS } from './params';
import { DEFAULT_PATTERN } from './patternChoice';
import { categoryCounts, countsText, moduleCategory, problemOf, settingsLine } from './runResult';

const part = (id: string, over: Partial<{ status: 'machbar' | 'nicht machbar'; n_collision: number; n_unreachable: number; d_min_mm: number | null }> = {}) => ({
  part_id: id,
  status: 'machbar' as const,
  n_collision: 0,
  n_unreachable: 0,
  d_min_mm: 12,
  ...over,
});
const traj = (n: number, n_warn = 0, n_unreachable = 0) => ({ n, n_warn, n_unreachable });

describe('moduleCategory', () => {
  it('trennt machbar, Warnung, Kollision und unerreichbar', () => {
    expect(moduleCategory(part('A'), traj(100))).toBe('machbar');
    expect(moduleCategory(part('A'), traj(100, 3))).toBe('warnung');
    expect(moduleCategory(part('A', { status: 'nicht machbar', n_collision: 2 }), traj(100))).toBe('kollision');
    expect(moduleCategory(part('A', { status: 'nicht machbar', n_unreachable: 5 }), traj(100, 0, 5))).toBe('unerreichbar');
    expect(moduleCategory(part('A', { status: 'nicht machbar' }), traj(100))).toBe('nicht_machbar');
  });

  it('nur unerreichbare Punkte zählen nie als Kollision oder als frei', () => {
    const p = part('A', { status: 'nicht machbar', n_unreachable: 40 });
    expect(moduleCategory(p, traj(100, 0, 40))).toBe('unerreichbar');
  });
});

describe('categoryCounts', () => {
  it('zählt jedes Modul (auch Kopien) in Balkenreihenfolge, leere Kategorien entfallen', () => {
    const parts = [part('P1'), part('P2'), part('P3', { status: 'nicht machbar', n_unreachable: 1 }), part('P4', { status: 'nicht machbar', n_collision: 1 })];
    const counts = categoryCounts(parts, { P1: traj(10), P2: traj(10, 1), P3: traj(10, 0, 1), P4: traj(10) });
    expect(counts).toEqual([
      { category: 'machbar', count: 1 },
      { category: 'warnung', count: 1 },
      { category: 'kollision', count: 1 },
      { category: 'unerreichbar', count: 1 },
    ]);
    expect(countsText(counts)).toBe('1 machbar, 1 machbar mit Warnung, 1 Kollision, 1 unerreichbar');
  });
});

describe('problemOf', () => {
  const cause = { link: 'tool_body', obstacle: 'printed', t_s: 76.5, sample: 270, message: 'Werkzeugkoerper durchdringt den Druckstand' };

  it('nennt Glied, Hindernis, Abstand und Zeitpunkt; unerreichbare Punkte zusätzlich', () => {
    const p = problemOf(part('P01', { status: 'nicht machbar', n_collision: 2, n_unreachable: 2, d_min_mm: -3.5 }), 0, traj(400, 0, 2), cause);
    expect(p.title).toBe('P01 ist nicht machbar.');
    expect(p.text).toBe('Werkzeug ↔ Druckstand zu nah (−3,5 mm), erstmals bei 1:16,5 min. Dazu 0,5 % der Bahn unerreichbar.');
    expect(p.t).toBe(76.5);
    expect(p.detail).toBe(cause.message);
    expect(p.category).toBe('kollision');
  });

  it('Gruppe mit Kopien, nur unerreichbar, ohne Ursache', () => {
    const p = problemOf(part('P12', { status: 'nicht machbar', n_unreachable: 48 }), 3, traj(400, 0, 48), null);
    expect(p.title).toBe('P12 und 3 gleiche sind nicht machbar.');
    expect(p.text).toBe('12 % der Bahn unerreichbar.');
    expect(p.t).toBeNull();
    expect(p.category).toBe('unerreichbar');
  });

  it('ohne Zahlen bleibt die Meldung des Kerns', () => {
    const p = problemOf(part('P2', { status: 'nicht machbar' }), 0, null, { ...cause, link: '', obstacle: '', message: 'Modul zu hoch' });
    expect(p.text).toBe('Modul zu hoch');
  });
});

describe('settingsLine', () => {
  it('Standard: kein Muster, Standard-Einstellungen', () => {
    expect(settingsLine({ ...DEFAULT_PARAMS })).toBe('Kein Muster · Standard-Einstellungen');
  });

  it('nennt Muster, Schichtfolge, Musterregler und geänderte Einstellungen', () => {
    const params = { ...DEFAULT_PARAMS, v_print_mm_s: 120 };
    const pattern = { ...DEFAULT_PATTERN, infill_pattern: 'sinus', layer_order: 'alternate' as const, pattern_params: '{"wavelength_mm":180}' };
    expect(settingsLine(params, pattern)).toBe('sinus · wechselnd · 1 Musterregler angepasst · 1 Einstellung geändert');
  });
});
