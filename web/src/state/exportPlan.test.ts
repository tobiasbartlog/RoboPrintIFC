import type { Cause, PartEntry } from '../contracts';
import {
  countAssumptions,
  dialectOf,
  drlFileName,
  drlInfo,
  drlPath,
  formatSize,
  lineNumbers,
  preflightItems,
  previewPart,
  programRows,
  safeName,
  splitHeader,
  visibleRows,
  zipFileName,
} from './exportPlan';
import { DEFAULT_PARAMS } from './params';

const part = (part_id: string, patch: Partial<PartEntry> = {}): PartEntry => ({
  part_id,
  same_as: null,
  wall_id: 'w',
  status: 'machbar',
  d_min_mm: 60,
  n_collision: 0,
  n_unreachable: 0,
  ...patch,
});
const traj = (dauer_s: number, patch = {}) => ({ n: 100, n_warn: 0, n_unreachable: 0, dauer_s, ...patch });

describe('Dialekt und Dateinamen', () => {
  it('Standard ist v2; nur „v3“ wählt v3', () => {
    expect(dialectOf(DEFAULT_PARAMS)).toBe('v2');
    expect(dialectOf({ ...DEFAULT_PARAMS, dialect: 'v3' })).toBe('v3');
    expect(dialectOf({ ...DEFAULT_PARAMS, dialect: 'v9' })).toBe('v2');
  });

  it('Programm im Laufordner, Namen ohne Ordner und Sonderzeichen', () => {
    expect(drlPath('P01', 'v3')).toBe('parts/P01/program.v3.drl');
    expect(drlFileName('verify/S1', 'P01', 'v2')).toBe('verify_S1_P01.v2.drl');
    expect(zipFileName('verify/S1', 'v3')).toBe('verify_S1_v3.zip');
    expect(zipFileName('house right:front', 'v2')).toBe('house_right_front_v2.zip');
    expect(safeName('//')).toBe('lauf');
  });
});

describe('Programme je Modul', () => {
  const cause: Cause = { sample: 3, t_s: 76.5, link: 'tool_body', obstacle: 'table', message: 'Werkzeug zu nah am Tisch' };
  const parts = [part('P01'), part('P02', { status: 'nicht machbar', n_collision: 4, d_min_mm: -3.5 }), part('P03', { same_as: 'P01' })];
  const rows = programRows(parts, { P01: traj(950), P02: traj(950), P03: traj(951, { n_warn: 2 }) }, { P02: cause });

  it('druckbar nur machbar; gesperrte nennen den Grund in Klartext mit Zeitpunkt', () => {
    expect(rows.map((r) => [r.partId, r.category, r.printable])).toEqual([
      ['P01', 'machbar', true],
      ['P02', 'kollision', false],
      ['P03', 'warnung', true],
    ]);
    expect(rows[0]!.reason).toBeNull();
    expect(rows[1]!.reason).toBe('Nicht drucken: Werkzeug ↔ Tisch zu nah (−3,5 mm), erstmals bei 1:16,5 min.');
    expect(rows[1]!.t).toBe(76.5);
    expect(rows[2]!.durationS).toBe(951);
  });

  it('ohne Trajektorie keine Druckzeit, ohne Ursache die Meldung des Kerns', () => {
    const [r] = programRows([part('X', { status: 'nicht machbar' })], {});
    expect(r!.durationS).toBeNull();
    expect(r!.reason).toBe('Nicht drucken: Der Kern meldet das Modul als nicht machbar.');
  });

  it('Vorschau: eigene Wahl, sonst das gewählte Modul, sonst das erste druckbare', () => {
    expect(previewPart(rows, 'P03', 'P02')).toBe('P03');
    expect(previewPart(rows, 'weg', 'P02')).toBe('P02');
    expect(previewPart(rows, null, null)).toBe('P01');
    expect(previewPart(rows.slice(1, 2), null, null)).toBe('P02');
    expect(previewPart([], null, null)).toBeNull();
  });

  it('zugeklappt: die ersten acht, dazu gesperrte und die gewählte; wenige Zeilen immer ganz', () => {
    const many = programRows(
      Array.from({ length: 27 }, (_, i) => part(`P${String(i + 1).padStart(2, '0')}`, i === 11 ? { status: 'nicht machbar', n_collision: 1 } : {})),
      {},
    );
    const { shown, hidden } = visibleRows(many, false, 'P20');
    expect(shown.map((r) => r.partId)).toEqual(['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P12', 'P20']);
    expect(hidden).toBe(17);
    expect(visibleRows(many, true, null)).toEqual({ shown: many, hidden: 0 });
    expect(visibleRows(many.slice(0, 10), false, null).hidden).toBe(0);
  });
});

describe('DRL-Text', () => {
  const text = '# Kopf 1\n# Kopf 2\n#\nset_tcp("FGC_30GUT")\n    # Ring 0\nmovel(posx(1, 2, 3, 0, 180, 0))\n';

  it('zählt Zeilen, Kopfkommentar (nur am Anfang) und Bytes', () => {
    expect(drlInfo(text)).toEqual({ lines: 6, headerLines: 3, bytes: text.length });
    expect(drlInfo('')).toEqual({ lines: 0, headerLines: 0, bytes: 0 });
    expect(drlInfo('ä').bytes).toBe(2);
  });

  it('teilt am Ende des Kopfs, ohne Zeichen zu verlieren', () => {
    const [head, body] = splitHeader(text, 3);
    expect(head).toBe('# Kopf 1\n# Kopf 2\n#\n');
    expect(head + body).toBe(text);
    expect(splitHeader(text, 0)).toEqual(['', text]);
    expect(splitHeader('# nur Kopf', 1)).toEqual(['# nur Kopf', '']);
  });

  it('Zeilennummern als eine Spalte, Größe deutsch', () => {
    expect(lineNumbers(3)).toBe('1\n2\n3');
    expect(lineNumbers(0)).toBe('');
    expect(formatSize(512)).toBe('512 B');
    expect(formatSize(855_799)).toBe('856 KB');
    expect(formatSize(1_234_567)).toBe('1,2 MB');
  });
});

describe('Vor dem ersten Druck', () => {
  it('Punkte aus Programmkopf und SPEC §13; Firmware-Haken je Dialekt', () => {
    const items = preflightItems('v2', 'FGC_30GUT', 12);
    expect(items.map((i) => i.id)).toEqual(['dry-run', 'firmware-v2', 'tcp', 'assumptions', 'area']);
    expect(items[0]!.label).toMatch(/Trockenlauf/);
    expect(items[1]!.label).toBe('Firmware am Teach Pendant passt zu Dialekt v2');
    expect(items[2]!.label).toBe('Werkzeug „FGC_30GUT“ am Teach Pendant angelegt');
    expect(items[3]!.hint).toBe('12 Werte mit A, Liste unten');
    expect(preflightItems('v3', 'X', 0)[1]!.id).toBe('firmware-v3');
    expect(preflightItems('v3', 'X', 0)[3]!.hint).toBe('Liste unten');
  });

  it('zählt Annahmen am Kennzeichen „(A)“ oder „(A, …)“', () => {
    expect(countAssumptions(['v_print = 100 mm/s (A)', 't_tot = 3,0 s (A, provisorisch)', 'Schalen 2 (Prozesskarte)', 'Annahmen (Aus SPEC)'])).toBe(2);
  });
});
