/**
 * Prüfung der Druckeinstellungen direkt am Feld: nur, was physikalisch nicht geht (Schichthöhe 0, Modul niedriger
 * als eine Schicht, leerer Werkzeugname). Alles andere entscheidet der Kern. Meldungen nennen den Wert und die
 * Handlung („0 mm geht nicht. Einen Wert über 0 mm eingeben.“).
 */
import { PARAMS, type ParamDef, type ParamValue, type ParamValues } from './params';

/** Zahlen, die größer als 0 sein müssen. Pumpenspannung 0 V bleibt erlaubt (Trockenlauf ohne Material). */
const POSITIVE = new Set([
  'layer_height_mm',
  'bead_width_mm',
  'module_height_max_mm',
  'v_print_mm_s',
  'v_travel_mm_s',
  'step_mm',
  'psi_step_deg',
  'dq_max_rad',
]);

const num = (n: number) => n.toLocaleString('de-DE');

function withUnit(def: ParamDef, v: number): string {
  if (def.kind !== 'number' || !def.unit) return num(v);
  return def.unit === '°' ? `${num(v)}°` : `${num(v)} ${def.unit}`;
}

/** Problem eines Werts in Nutzersprache, sonst null. */
export function paramProblem(def: ParamDef, value: ParamValue | undefined, values: ParamValues): string | null {
  if (def.kind === 'text') return typeof value === 'string' && value.trim() === '' ? `${def.label} fehlt. Den Namen vom Teach Pendant eingeben.` : null;
  if (def.kind !== 'number' || typeof value !== 'number') return null;
  if (!Number.isFinite(value)) return 'Keine Zahl. Einen Wert eingeben.';
  if (def.key === 'shells' && value < 1) return `${num(value)} Schalen geht nicht. Mindestens 1 eingeben.`;
  if (POSITIVE.has(def.key) && value <= 0) return `${withUnit(def, value)} geht nicht. Einen Wert über ${withUnit(def, 0)} eingeben.`;
  if (def.key === 'module_height_max_mm') {
    const layer = values.layer_height_mm;
    if (typeof layer === 'number' && layer > 0 && value < layer) {
      return `Niedriger als eine Schicht (${withUnit(def, layer)}). Mindestens ${withUnit(def, layer)} eingeben.`;
    }
  }
  return null;
}

/** Alle Probleme in Panel-Reihenfolge. */
export function paramProblems(values: ParamValues): { key: string; label: string; text: string }[] {
  return PARAMS.flatMap((def) => {
    const text = paramProblem(def, values[def.key], values);
    return text ? [{ key: def.key, label: def.label, text }] : [];
  });
}
