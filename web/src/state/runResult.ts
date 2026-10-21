/**
 * Reine Texte und Zählungen für das Ergebnis von „Zerlegen & prüfen“: Kategorie je Modul, Statusbalken,
 * Problemhinweise in Nutzersprache und die Einstellungen des Laufs in einer Zeile. Kein Store, kein DOM.
 */
import type { Cause, PartEntry, PatternCatalog, TrajectorySummary } from '../contracts';
import { clock, fmt, linkLabel, obstacleLabel } from '../player/labels';
import { countChanged, isChanged, PARAMS, type ParamValues } from './params';
import { choiceLabel, DEFAULT_PATTERN, LAYER_ORDER_OPTIONS, paramsOf, type PatternChoice } from './patternChoice';
import { paramChangeText } from './staleDiff';

/**
 * Stand eines Moduls. „unerreichbar“ ist eine eigene Kategorie: Ein Modul, dessen Bahn nur unerreichbare Punkte
 * hat (ohne Kollision), zählt weder als Kollision noch als frei. „Warnung“ ist machbar, liegt aber stellenweise
 * unter dem Sollabstand.
 */
export type ModuleCategory = 'machbar' | 'warnung' | 'kollision' | 'unerreichbar' | 'nicht_machbar';

export const CATEGORY_ORDER: readonly ModuleCategory[] = ['machbar', 'warnung', 'kollision', 'unerreichbar', 'nicht_machbar'];

export const CATEGORY_LABEL: Record<ModuleCategory, string> = {
  machbar: 'machbar',
  // „Warnung“ allein läse sich wie ein Fehlschlag; das Modul ist druckbar.
  warnung: 'machbar mit Warnung',
  kollision: 'Kollision',
  unerreichbar: 'unerreichbar',
  nicht_machbar: 'nicht machbar',
};

/** Erklärung je Kategorie (Tooltip, Legende). */
export const CATEGORY_HINT: Record<ModuleCategory, string> = {
  machbar: 'machbar, überall mindestens Sollabstand',
  warnung: 'machbar, aber stellenweise unter dem Sollabstand',
  kollision: 'nicht machbar: Kollision',
  unerreichbar: 'nicht machbar: Teile der Bahn sind unerreichbar',
  nicht_machbar: 'nicht machbar',
};

type Part = Pick<PartEntry, 'part_id' | 'status' | 'n_collision' | 'n_unreachable' | 'd_min_mm'>;
type Traj = Pick<TrajectorySummary, 'n' | 'n_warn' | 'n_unreachable'>;

export function moduleCategory(p: Part, tr?: Traj | null): ModuleCategory {
  if (p.status === 'machbar') return (tr?.n_warn ?? 0) > 0 ? 'warnung' : 'machbar';
  if (p.n_collision > 0) return 'kollision';
  if (p.n_unreachable > 0) return 'unerreichbar';
  return 'nicht_machbar';
}

/** Module je Kategorie (jede Kopie zählt mit), in der Reihenfolge des Balkens; leere Kategorien entfallen. */
export function categoryCounts(parts: readonly Part[], trajectory: Record<string, Traj | undefined>): { category: ModuleCategory; count: number }[] {
  const n = new Map<ModuleCategory, number>();
  for (const p of parts) {
    const c = moduleCategory(p, trajectory[p.part_id]);
    n.set(c, (n.get(c) ?? 0) + 1);
  }
  return CATEGORY_ORDER.filter((c) => n.has(c)).map((category) => ({ category, count: n.get(category) ?? 0 }));
}

/** „26 machbar, 1 Kollision“ für Screenreader und Tooltip. */
export function countsText(counts: readonly { category: ModuleCategory; count: number }[]): string {
  return counts.map((c) => `${c.count.toLocaleString('de-DE')} ${CATEGORY_LABEL[c.category]}`).join(', ');
}

/** Abstand mit echtem Minuszeichen („−3,5 mm“); null als „unbekannt“. */
export function distanceText(d: number | null): string {
  return d === null ? 'unbekannt' : `${fmt(d).replace('-', '−')} mm`;
}

const pct = (v: number) => `${(v * 100).toLocaleString('de-DE', { maximumFractionDigits: v < 0.01 ? 1 : 0 })} %`;

export interface Problem {
  partId: string;
  category: ModuleCategory;
  /** Fett: was nicht geht („P12 und 3 gleiche sind nicht machbar.“). */
  title: string;
  /** Ursache in Klartext, mit Zeitpunkt, wenn bekannt. */
  text: string;
  /** Zeitpunkt des ersten Problems in der Bahn (s); null, wenn unbekannt. */
  t: number | null;
  /** Meldung des Kerns, für „Details“. */
  detail: string | null;
}

/**
 * Problemhinweis für einen Repräsentanten (seine Kopien teilen die Bahn): erste Ursache mit Glied, Hindernis und
 * Abstand, sonst der Anteil unerreichbarer Bahnpunkte.
 */
export function problemOf(p: Part, copies: number, tr: Traj | null | undefined, cause: Cause | null | undefined): Problem {
  const who = copies > 0 ? `${p.part_id} und ${copies} gleiche sind` : `${p.part_id} ist`;
  const at = cause ? `, erstmals bei ${clock(cause.t_s)} min` : '';
  const unreach = tr && tr.n > 0 && tr.n_unreachable > 0 ? `${pct(tr.n_unreachable / tr.n)} der Bahn unerreichbar` : null;
  let text: string;
  if (cause?.link && cause.obstacle) {
    const d = p.d_min_mm === null ? '' : ` (${distanceText(p.d_min_mm)})`;
    text = `${linkLabel(cause.link)} ↔ ${obstacleLabel(cause.obstacle)} zu nah${d}${at}.`;
    if (unreach) text += ` Dazu ${unreach}.`;
  } else if (unreach) {
    text = `${unreach.charAt(0).toUpperCase()}${unreach.slice(1)}${at}.`;
  } else {
    text = cause?.message ?? 'Der Kern meldet das Modul als nicht machbar.';
  }
  return { partId: p.part_id, category: moduleCategory(p, tr), title: `${who} nicht machbar.`, text, t: cause ? cause.t_s : null, detail: cause?.message ?? null };
}

/**
 * Einstellungen eines Laufs in einer Zeile: Muster, Schichtfolge und wie viele Druckeinstellungen vom Standard
 * abweichen („Sinuswelle · wechselnd · 1 geändert“).
 */
export function settingsLine(params: ParamValues, pattern: PatternChoice = DEFAULT_PATTERN, catalog: PatternCatalog | null = null): string {
  const parts = [choiceLabel(pattern, catalog)];
  if (pattern.layer_order) parts.push(LAYER_ORDER_OPTIONS.find((o) => o.value === pattern.layer_order)?.label ?? pattern.layer_order);
  const regler = Object.keys(paramsOf(pattern)).length;
  if (regler) parts.push(`${regler} Musterregler angepasst`);
  const n = countChanged(PARAMS, params);
  parts.push(n ? `${n} ${n === 1 ? 'Einstellung' : 'Einstellungen'} geändert` : 'Standard-Einstellungen');
  return parts.join(' · ');
}

/** Druckeinstellungen, die vom Standard abweichen, je eine Zeile („Druckgeschwindigkeit 100 → 120 mm/s“). */
export function changedFromDefault(params: ParamValues): string[] {
  return PARAMS.filter((d) => isChanged(d, params)).map((d) => paramChangeText(d, d.default, params[d.key]));
}
