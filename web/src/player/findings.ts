/**
 * Befunde einer Bahn für die Seitenleiste der Simulation und Texte zum aktuellen Sample. Rein, ohne React:
 * Bereiche unter dem Sollabstand (nach Ursache zusammengefasst), unerreichbare Bereiche, Schichtangaben.
 */
import type { Trajectory } from '../contracts';
import { criticalSample, segments, type Status } from './clock';
import { STATUS_LABEL, mm } from './labels';

type Tr = Pick<Trajectory, 't_s' | 'status' | 'd_mm' | 'pair' | 'witness' | 'layer'>;
type Vec3 = [number, number, number];

/** Eine Ursache unter dem Sollabstand (Glied ↔ Hindernis) mit allen ihren Bereichen. */
export interface WarnGroup {
  link: string;
  obstacle: string;
  /** Anzahl zusammenhängender Bereiche dieser Ursache. */
  ranges: number;
  samples: number;
  /** Beginn des ersten und Ende des letzten Bereichs (s). */
  t0: number;
  t1: number;
  /** Fertige Schichten am Beginn des ersten und am Ende des letzten Bereichs. */
  layer0: number;
  layer1: number;
  /** Kritischstes Sample aller Bereiche: dorthin springt ein Klick. */
  iMin: number;
  tMin: number;
  dMin: number;
  focus: Vec3 | null;
}

/**
 * Bereiche mit Status `warn`, nach Ursache (Paar am kritischsten Sample) zusammengefasst; die häufigste
 * Ursache (meiste Bahnpunkte) zuerst.
 */
export function warnGroups(tr: Tr): WarnGroup[] {
  const groups = new Map<string, WarnGroup>();
  for (const seg of segments(tr.t_s, tr.status, (s) => s === 'warn')) {
    const c = criticalSample(tr, seg);
    const key = `${c.link}\u0000${c.obstacle}`;
    const l0 = tr.layer[seg.i0] ?? 0;
    const l1 = tr.layer[seg.i1] ?? 0;
    const g = groups.get(key);
    if (!g) {
      groups.set(key, { link: c.link, obstacle: c.obstacle, ranges: 1, samples: seg.i1 - seg.i0 + 1, t0: seg.t0, t1: seg.t1, layer0: l0, layer1: l1, iMin: c.iMin, tMin: c.tMin, dMin: c.dMin, focus: c.focus });
      continue;
    }
    g.ranges += 1;
    g.samples += seg.i1 - seg.i0 + 1;
    g.t1 = seg.t1;
    g.layer0 = Math.min(g.layer0, l0);
    g.layer1 = Math.max(g.layer1, l1);
    if (c.dMin < g.dMin || Number.isNaN(g.dMin)) Object.assign(g, { iMin: c.iMin, tMin: c.tMin, dMin: c.dMin, focus: c.focus });
  }
  return [...groups.values()].sort((a, b) => b.samples - a.samples || a.t0 - b.t0);
}

/** Ein zusammenhängender unerreichbarer Bereich. */
export interface UnreachableRange {
  i0: number;
  i1: number;
  t0: number;
  t1: number;
  layer0: number;
  layer1: number;
  samples: number;
  /** Sollposition des TCP am Beginn (W, mm), für die Kamera. */
  focus: Vec3 | null;
}

/** Unerreichbare Bereiche in Zeitfolge und ihr Anteil an allen Bahnpunkten (0…1). */
export function unreachableRanges(tr: Pick<Trajectory, 't_s' | 'status' | 'layer' | 'tcp'>): { ranges: UnreachableRange[]; share: number } {
  const ranges = segments(tr.t_s, tr.status, (s) => s === 'unreachable').map((seg) => {
    const p = tr.tcp[seg.i0];
    return {
      i0: seg.i0,
      i1: seg.i1,
      t0: seg.t0,
      t1: seg.t1,
      layer0: tr.layer[seg.i0] ?? 0,
      layer1: tr.layer[seg.i1] ?? 0,
      samples: seg.i1 - seg.i0 + 1,
      focus: p ? ([p[0], p[1], p[2]] as Vec3) : null,
    };
  });
  const n = tr.t_s.length;
  return { ranges, share: n > 0 ? ranges.reduce((a, r) => a + r.samples, 0) / n : 0 };
}

const num = (n: number) => n.toLocaleString('de-DE');

/** Laufende Schicht zu `k` fertigen Schichten (1-basiert, höchstens `total`). */
export function runningLayer(k: number, total: number): number {
  return total > 0 ? Math.min(k + 1, total) : k + 1;
}

/** „Schicht 3“ oder „Schicht 1–14“ aus den fertigen Schichten am Beginn und Ende eines Bereichs. */
export function layerSpan(k0: number, k1: number, total: number): string {
  const a = runningLayer(k0, total);
  const b = runningLayer(k1, total);
  return a === b ? `Schicht ${num(a)}` : `Schicht ${num(a)}–${num(b)}`;
}

/** Für die Anzeige „Bei t“: „12 fertig, 13 läuft“ bzw. „alle 40 fertig“. */
export function layerReadout(k: number, total: number): string {
  if (total > 0 && k >= total) return `alle ${num(total)} fertig`;
  return `${num(k)} fertig, ${num(k + 1)} läuft`;
}

/** Für das Dock: „Schicht 13 von 40“. */
export function layerOf(k: number, total: number): string {
  return total > 0 ? `Schicht ${num(runningLayer(k, total))} von ${num(total)}` : `Schicht ${num(k + 1)}`;
}

/** Kurzbefund zum Sample: „Warnung · 20,8 mm“, „Kollision · −3,5 mm“, „unerreichbar“. */
export function statusText(status: Status, d: number | null | undefined): string {
  if (status === 'unreachable' || typeof d !== 'number') return STATUS_LABEL[status];
  return `${STATUS_LABEL[status]} · ${mm(d)}`;
}

/** Anteil als „0,5 %“ (unter 10 % eine Nachkommastelle) für Klartext. */
export function percent(share: number): string {
  const v = share * 100;
  return `${v.toLocaleString('de-DE', { maximumFractionDigits: v < 10 ? 1 : 0 })} %`;
}
