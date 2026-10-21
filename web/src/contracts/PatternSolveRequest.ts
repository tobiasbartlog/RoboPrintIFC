/* eslint-disable */
/**
 * GENERIERT aus schemas/PatternSolveRequest.schema.json (npm run gen:contracts). Nicht von Hand ändern.
 */

/**
 * Body von `POST /api/patterns/solve`: wie die Vorschau, dazu der Ziel-Füllgrad. `knobs` ersetzt
 * die Füllgrad-Regler des Musters (`PatternInfo.fill_params`).
 */
export interface PatternSolveRequest {
  knobs: string[] | null;
  layer: number;
  outline: PatternOutlineBox | PatternOutlinePolygon | null;
  params: {
    [k: string]: boolean | number | string | number[] | null;
  };
  pattern: string | null;
  preset: string | null;
  /**
   * Ziel-Füllgrad, 0..1
   */
  target_fill: number;
}
/**
 * Rechteckiger Querschnitt, Ursprung in der Mitte (x ∈ [−L/2, L/2], y ∈ [−d/2, d/2]).
 */
export interface PatternOutlineBox {
  length_mm: number;
  thickness_mm: number;
}
/**
 * Beliebiger Querschnitt als Polygon (Frame P, mm) mit optionalen Löchern.
 */
export interface PatternOutlinePolygon {
  holes: [number, number][][];
  /**
   * @minItems 3
   */
  polygon: [[number, number], [number, number], [number, number], ...[number, number][]];
}
