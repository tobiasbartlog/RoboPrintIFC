import type { Trajectory } from '../contracts';
import { layerOf, layerReadout, layerSpan, percent, statusText, unreachableRanges, warnGroups } from './findings';

type Tr = Pick<Trajectory, 't_s' | 'status' | 'd_mm' | 'pair' | 'witness' | 'layer' | 'tcp'>;

const tcp = (n: number) => Array.from({ length: n }, (_, i) => [i, 10 * i, 100 * i, 1, 0, 0, 0] as [number, number, number, number, number, number, number]);

/**
 * 10 Samples: zwei Warnbereiche Düse ↔ Tisch (Samples 1–2 und 6), dazwischen einer Glied 3 ↔ Druckstand
 * (Sample 4), ein unerreichbarer Bereich (8–9).
 */
function tr(): Tr {
  return {
    t_s: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    status: ['ok', 'warn', 'warn', 'ok', 'warn', 'ok', 'warn', 'ok', 'unreachable', 'unreachable'],
    d_mm: [80, 30, 12, 70, 25, 60, 8, 90, null, null],
    pair: [
      ['link_2', 'table'],
      ['nozzle_tip', 'table'],
      ['nozzle_tip', 'table'],
      ['link_2', 'table'],
      ['link_3', 'printed'],
      ['link_2', 'table'],
      ['nozzle_tip', 'table'],
      ['link_2', 'table'],
      null,
      null,
    ],
    witness: [null, null, [[0, 0, 0], [2, 4, 6]], null, null, null, [[10, 10, 10], [10, 10, 12]], null, null, null],
    layer: [0, 0, 0, 1, 1, 2, 3, 3, 4, 4],
    tcp: tcp(10),
  };
}

describe('Bereiche unter dem Sollabstand', () => {
  it('fasst Bereiche gleicher Ursache zusammen, die häufigste zuerst, Sprungziel ist das kritischste Sample', () => {
    const g = warnGroups(tr());
    expect(g.map((x) => `${x.link}|${x.obstacle}`)).toEqual(['nozzle_tip|table', 'link_3|printed']);
    expect(g[0]).toMatchObject({ ranges: 2, samples: 3, t0: 1, t1: 7, layer0: 0, layer1: 3, iMin: 6, tMin: 6, dMin: 8, focus: [10, 10, 11] });
    expect(g[1]).toMatchObject({ ranges: 1, samples: 1, t0: 4, t1: 5, iMin: 4, dMin: 25, focus: null });
  });

  it('ohne Warnung leer', () => {
    const t = tr();
    t.status = t.status.map((s) => (s === 'warn' ? 'ok' : s));
    expect(warnGroups(t)).toEqual([]);
  });
});

describe('Unerreichbare Bereiche', () => {
  it('liefert Bereiche mit Sollposition des TCP und den Anteil an der Bahn', () => {
    const { ranges, share } = unreachableRanges(tr());
    expect(ranges).toHaveLength(1);
    expect(ranges[0]).toMatchObject({ i0: 8, i1: 9, t0: 8, t1: 9, layer0: 4, layer1: 4, samples: 2, focus: [8, 80, 800] });
    expect(share).toBeCloseTo(0.2);
    expect(percent(share)).toBe('20 %');
    expect(percent(0.005)).toBe('0,5 %');
  });
});

describe('Schicht- und Statustexte', () => {
  it('nennt die laufende Schicht, höchstens die letzte', () => {
    expect(layerSpan(0, 13, 40)).toBe('Schicht 1–14');
    expect(layerSpan(3, 3, 4)).toBe('Schicht 4');
    expect(layerSpan(4, 4, 4)).toBe('Schicht 4');
    expect(layerReadout(12, 40)).toBe('12 fertig, 13 läuft');
    expect(layerReadout(40, 40)).toBe('alle 40 fertig');
    expect(layerOf(12, 40)).toBe('Schicht 13 von 40');
    expect(layerOf(40, 40)).toBe('Schicht 40 von 40');
    expect(layerOf(2, 0)).toBe('Schicht 3');
  });

  it('Kurzbefund mit echtem Minus; unerreichbar ohne Abstand', () => {
    expect(statusText('warn', 20.84)).toBe('Warnung · 20,8 mm');
    expect(statusText('collision', -3.5)).toBe('Kollision · −3,5 mm');
    expect(statusText('ok', 45)).toBe('frei · 45,0 mm');
    expect(statusText('unreachable', 12)).toBe('unerreichbar');
    expect(statusText('ok', null)).toBe('frei');
  });
});
