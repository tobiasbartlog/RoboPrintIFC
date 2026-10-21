/* eslint-disable */
/**
 * GENERIERT aus schemas/PatternSolveResult.schema.json (npm run gen:contracts). Nicht von Hand ändern.
 */

/**
 * Antwort von `POST /api/patterns/solve` (`roboprint.patterns.fill.solve_fill`). `params` sind
 * die Werte aller Regler aus `knobs` zum Übernehmen; `range` der kleinste und größte gültige
 * Füllgrad der Suche.
 */
export interface PatternSolveResult {
  /**
   * nur wenn das Ergebnis Warnungen hat und die Suche eine Variante ohne fand
   */
  alternative: PatternSolveAlternative | null;
  changed: string[];
  error: number | null;
  evaluations: number;
  fill_ratio: number | null;
  knobs: string[];
  message: string;
  params: {
    [k: string]: number;
  };
  pattern: string;
  range: [number, number] | null;
  reached: boolean;
  target_fill: number;
  timing_ms: number;
  /**
   * ohne Regelfehler und ohne Rückfall auf ein anderes Muster
   */
  valid: boolean;
  warnings: number;
}
/**
 * Gültige Variante ohne Warnungen, deren Füllgrad dem Ziel am nächsten kommt.
 */
export interface PatternSolveAlternative {
  changed: string[];
  fill_ratio: number;
  params: {
    [k: string]: number;
  };
}
