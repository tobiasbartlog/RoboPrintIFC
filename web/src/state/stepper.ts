/** Reine Stepper- und Veraltet-Logik (kein DOM, kein Store). */
import type { ParamValues } from './params';
import { paramsKey, runValues } from './params';
import { DEFAULT_PATTERN, type PatternChoice } from './patternChoice';

export const STEP_IDS = ['model', 'decompose', 'simulation', 'export'] as const;
export type StepId = (typeof STEP_IDS)[number];
export type StepStatus = 'fehlt' | 'veraltet' | 'aktuell';

export const STEP_LABELS: Record<StepId, string> = {
  model: 'Modell',
  decompose: 'Zerlegen & prüfen',
  simulation: 'Simulation',
  export: 'Export',
};

export interface RunBasis {
  projectId: string;
  wallId: string;
  paramsKey: string;
  /** Lauf über den Direkteinstieg geöffnet: gehört zu keinem Projekt und veraltet nicht. */
  direct?: boolean;
  /** Einstellungen des Laufs, für „Was hat sich geändert?“ und „Änderungen zurücknehmen“. */
  params?: ParamValues;
  pattern?: PatternChoice;
}

export interface StepInputs {
  projectId: string | null;
  wallId: string | null;
  params: ParamValues;
  /** Musterwahl (Standard: kein Muster). Sie gehört wie die Parameter zur Basis des Laufs. */
  pattern?: PatternChoice;
  /** Basis des vorhandenen Laufs, falls vorhanden. */
  runBasis: RunBasis | null;
}

/**
 * Fingerabdruck aus Parametern und Musterwahl. Die Exportwahl (Dialekt) zählt nicht: Jeder Lauf enthält beide
 * Programme, ein anderer Dialekt braucht keine neue Rechnung.
 */
function basisKey(params: ParamValues, pattern: PatternChoice = DEFAULT_PATTERN): string {
  return paramsKey({ ...runValues(params), ...pattern });
}

export function makeBasis(projectId: string, wallId: string, params: ParamValues, pattern: PatternChoice = DEFAULT_PATTERN): RunBasis {
  return { projectId, wallId, paramsKey: basisKey(params, pattern), params: { ...params }, pattern: { ...pattern } };
}

export function isRunStale(i: StepInputs): boolean {
  const b = i.runBasis;
  if (!b) return false;
  if (b.direct) return false;
  return b.projectId !== i.projectId || b.wallId !== i.wallId || b.paramsKey !== basisKey(i.params, i.pattern);
}

export function stepStatuses(i: StepInputs): Record<StepId, StepStatus> {
  const model: StepStatus = i.projectId && i.wallId ? 'aktuell' : 'fehlt';
  const run: StepStatus = !i.runBasis ? 'fehlt' : isRunStale(i) ? 'veraltet' : 'aktuell';
  return { model, decompose: run, simulation: run, export: run };
}

/**
 * Sperre eines Schritts: kurzer Grund für die Kopfzeile, ganzer Satz für Tooltip und Seitenleiste, und der Schritt,
 * in dem das Fehlende zu erledigen ist (Weg dorthin neben dem Grund).
 */
export interface StepBlock {
  short: string;
  full: string;
  target: StepId;
}

const BLOCK_MODEL: StepBlock = { short: 'erst Modell', full: 'Erst ein Modell wählen.', target: 'model' };
const BLOCK_WALL: StepBlock = { short: 'erst Wand', full: 'Erst eine Wand wählen.', target: 'model' };
const BLOCK_RUN: StepBlock = { short: 'erst zerlegen', full: 'Erst zerlegen & prüfen.', target: 'decompose' };

/** Warum ein Schritt (noch) nicht betreten werden kann; null = frei. */
export function stepBlock(step: StepId, i: StepInputs): StepBlock | null {
  switch (step) {
    case 'model':
      return null;
    case 'decompose':
      // Ein direkt geöffneter Lauf zeigt seine Teile auch ohne Modell; nur neu rechnen braucht eine Wand.
      if (i.runBasis?.direct) return null;
      if (!i.projectId) return BLOCK_MODEL;
      if (!i.wallId) return BLOCK_WALL;
      return null;
    case 'simulation':
    case 'export':
      return i.runBasis ? null : BLOCK_RUN;
  }
}

/** Grund, warum ein Schritt (noch) nicht betreten werden kann; null = frei. */
export function stepBlockedReason(step: StepId, i: StepInputs): string | null {
  return stepBlock(step, i)?.full ?? null;
}

/** Statuszeile eines Schritts in der Kopfzeile: sichtbarer Kurztext, ganzer Satz als Tooltip, Tonlage für die Farbe. */
export interface StepLine {
  text: string;
  title: string;
  tone: 'ok' | 'stale' | 'missing' | 'busy';
}

const MISSING: Record<StepId, string> = {
  model: 'Beispiel öffnen oder IFC hochladen, dann eine Wand wählen.',
  decompose: 'Noch nicht zerlegt und geprüft.',
  simulation: 'Erst zerlegen & prüfen.',
  export: 'Erst zerlegen & prüfen.',
};

/**
 * Kopfzeilen-Text je Schritt. `progress` (0…1) ist gesetzt, solange eine Rechnung läuft; sie gehört zu
 * „Zerlegen & prüfen“ und überdeckt dort den Stand.
 */
export function stepLine(step: StepId, status: StepStatus, block: StepBlock | null, progress: number | null = null): StepLine {
  if (step === 'decompose' && progress !== null) {
    return { text: `rechnet · ${Math.round(progress * 100)} %`, title: 'Zerlegen & prüfen läuft im Hintergrund.', tone: 'busy' };
  }
  if (status === 'aktuell') return { text: 'aktuell', title: 'Aktuell: passt zu Wand, Muster und Einstellungen.', tone: 'ok' };
  if (status === 'veraltet') {
    return { text: 'veraltet', title: 'Veraltet: Wand, Muster oder Einstellungen wurden nach der letzten Rechnung geändert.', tone: 'stale' };
  }
  if (block) return { text: `fehlt: ${block.short}`, title: block.full, tone: 'missing' };
  return { text: 'fehlt', title: MISSING[step], tone: 'missing' };
}

/** Beschriftung eines Wegs zu einem Schritt („Zum Modell“). */
export const GOTO_LABEL: Record<StepId, string> = {
  model: 'Zum Modell',
  decompose: 'Zu Zerlegen & prüfen',
  simulation: 'Zur Simulation',
  export: 'Zum Export',
};

export function nextStep(step: StepId): StepId | null {
  return STEP_IDS[STEP_IDS.indexOf(step) + 1] ?? null;
}
