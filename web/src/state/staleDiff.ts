/**
 * Was hat sich seit der letzten Rechnung geändert? Vergleicht die Basis des Laufs (Wand, Einstellungen,
 * Musterwahl) mit dem aktuellen Stand und liefert je Änderung eine Zeile in Nutzersprache
 * („Druckgeschwindigkeit 100 → 120 mm/s“). Reine Funktionen, kein Store.
 */
import type { PatternCatalog } from '../contracts';
import { RUN_PARAMS, type ParamDef, type ParamValue, type ParamValues } from './params';
import { choiceLabel, DEFAULT_PATTERN, LAYER_ORDER_OPTIONS, paramsOf, type PatternChoice } from './patternChoice';
import type { RunBasis } from './stepper';

export interface StaleChange {
  key: string;
  text: string;
}

export interface CurrentSettings {
  projectId: string | null;
  wallId: string | null;
  params: ParamValues;
  pattern: PatternChoice;
}

export interface DiffContext {
  /** Anzeigename einer Wand; null, wenn sie im Projekt nicht (mehr) vorkommt. */
  wallName: (wallId: string) => string | null;
  catalog: PatternCatalog | null;
}

const num = (n: number) => n.toLocaleString('de-DE');

function plain(def: ParamDef, v: ParamValue | undefined): string {
  if (v === undefined) return '–';
  if (def.kind === 'number') return typeof v === 'number' ? num(v) : String(v);
  if (def.kind === 'choice') return def.options.find((o) => o.value === v)?.label ?? String(v);
  return String(v) || 'leer';
}

/** Einheit einmal am Ende: „100 → 120 mm/s“; ohne Einheit nichts („Schalen 2 → 3“), Grad ohne Leerzeichen. */
function unitOf(def: ParamDef): string {
  if (def.kind !== 'number' || !def.unit) return '';
  return def.unit === '°' ? '°' : ` ${def.unit}`;
}

export function paramChangeText(def: ParamDef, from: ParamValue | undefined, to: ParamValue | undefined): string {
  return `${def.label} ${plain(def, from)} → ${plain(def, to)}${unitOf(def)}`;
}

const orderLabel = (v: string) => LAYER_ORDER_OPTIONS.find((o) => o.value === v)?.label ?? v;
const patternIdentity = (c: PatternChoice) => `${c.pattern_preset}|${c.infill_pattern}|${c.outfill_pattern}`;

function patternChanges(from: PatternChoice, to: PatternChoice, catalog: PatternCatalog | null): StaleChange[] {
  const out: StaleChange[] = [];
  if (patternIdentity(from) !== patternIdentity(to)) {
    out.push({ key: 'pattern', text: `Muster: ${choiceLabel(from, catalog)} → ${choiceLabel(to, catalog)}` });
  }
  if (from.layer_order !== to.layer_order) {
    out.push({ key: 'layer_order', text: `Schichtfolge: ${orderLabel(from.layer_order)} → ${orderLabel(to.layer_order)}` });
  }
  const a = paramsOf(from);
  const b = paramsOf(to);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  if (keys.length) out.push({ key: 'pattern_params', text: `Musterregler: ${num(keys.length)} ${keys.length === 1 ? 'Wert' : 'Werte'} geändert` });
  return out;
}

/**
 * Änderungen gegenüber dem Lauf, in Panel-Reihenfolge: Wand, Muster, dann die Druckeinstellungen.
 * Ein direkt geöffneter Lauf oder einer ohne gespeicherte Einstellungen liefert keine Liste.
 */
export function staleChanges(basis: RunBasis, now: CurrentSettings, ctx: DiffContext): StaleChange[] {
  if (basis.direct || !basis.params) return [];
  const out: StaleChange[] = [];
  if (basis.projectId !== now.projectId) out.push({ key: 'project', text: 'Modell: ein anderes Projekt ist geöffnet' });
  else if (basis.wallId !== now.wallId) {
    const name = (id: string | null) => (id ? (ctx.wallName(id) ?? id) : 'keine');
    out.push({ key: 'wall', text: `Wand: ${name(basis.wallId)} → ${name(now.wallId)}` });
  }
  out.push(...patternChanges(basis.pattern ?? DEFAULT_PATTERN, now.pattern, ctx.catalog));
  // Die Exportwahl (Dialekt) ist keine Einstellung des Laufs und erscheint hier nie.
  for (const def of RUN_PARAMS) {
    const from = basis.params[def.key];
    const to = now.params[def.key];
    if (from !== to) out.push({ key: def.key, text: paramChangeText(def, from, to) });
  }
  return out;
}

/** Lässt sich der Stand des Laufs wiederherstellen? Nur im selben Projekt und mit gespeicherten Einstellungen. */
export function canRevert(basis: RunBasis | null, projectId: string | null): boolean {
  return !!basis && !basis.direct && !!basis.params && basis.projectId === projectId;
}
