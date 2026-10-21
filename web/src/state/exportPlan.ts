/**
 * Reine Hilfen für den Schritt Export: Dialekt, Dateinamen, Programmliste je Modul mit dem Grund für Gesperrtes,
 * Kennzahlen eines DRL-Texts und die Liste „Vor dem ersten Druck“. Kein Store, kein DOM.
 *
 * Der Kern schreibt jedes Modul in beiden Dialekten (`program.v2.drl`, `program.v3.drl`). Der Dialekt wählt nur,
 * welches der beiden Programme der Export liefert; er gehört nicht zur Basis des Laufs (`params.ts`, `exportOnly`).
 */
import type { Cause, PartEntry, TrajectorySummary } from '../contracts';
import type { ParamValues } from './params';
import { moduleCategory, problemOf, type ModuleCategory } from './runResult';

export type Dialect = 'v2' | 'v3';

export const DIALECTS: readonly Dialect[] = ['v2', 'v3'];

export const DIALECT_FIRMWARE: Record<Dialect, string> = { v2: 'Firmware 2.x', v3: 'Firmware 3.x' };

/** Beschriftung der Wahl („v2 · Firmware 2.x“). */
export const DIALECT_LABEL: Record<Dialect, string> = { v2: `v2 · ${DIALECT_FIRMWARE.v2}`, v3: `v3 · ${DIALECT_FIRMWARE.v3}` };

/** Gewählter Dialekt aus den Einstellungen; alles außer `v3` gilt als Standard `v2` (SPEC §10). */
export function dialectOf(params: ParamValues): Dialect {
  return params.dialect === 'v3' ? 'v3' : 'v2';
}

/** Szenario- und Modul-IDs können Pfade sein (`verify/S1`); im Dateinamen keine Ordner und keine Sonderzeichen. */
export function safeName(id: string): string {
  const s = id.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '');
  return s || 'lauf';
}

/** Pfad des Programms im Laufordner. */
export function drlPath(partId: string, d: Dialect): string {
  return `parts/${partId}/program.${d}.drl`;
}

/** Name beim Herunterladen und im ZIP: `<Szenario>_<Modul>.<Dialekt>.drl`. */
export function drlFileName(scenario: string, partId: string, d: Dialect): string {
  return `${safeName(scenario)}_${safeName(partId)}.${d}.drl`;
}

/** Name des Archivs: `<Szenario>_<Dialekt>.zip`. */
export function zipFileName(scenario: string, d: Dialect): string {
  return `${safeName(scenario)}_${d}.zip`;
}

// ---------------------------------------------------------------- Programme je Modul

export interface ProgramRow {
  partId: string;
  category: ModuleCategory;
  /** Nur machbare Module werden heruntergeladen und gedruckt. */
  printable: boolean;
  /** Warum nicht drucken, in Klartext; null bei druckbaren Modulen. */
  reason: string | null;
  /** Druckzeit (s) aus der Trajektorie; null, wenn unbekannt. */
  durationS: number | null;
  /** Zeitpunkt des ersten Problems (s), für „In der Simulation ansehen“. */
  t: number | null;
}

type Traj = Pick<TrajectorySummary, 'n' | 'n_warn' | 'n_unreachable' | 'dauer_s'>;

/** Eine Zeile je Modul (auch Kopien: jedes Modul hat sein eigenes Programm), in der Reihenfolge des Laufs. */
export function programRows(
  parts: readonly PartEntry[],
  trajectory: Record<string, Traj | undefined>,
  causes: Record<string, Cause | null | undefined> = {},
): ProgramRow[] {
  return parts.map((p) => {
    const tr = trajectory[p.part_id];
    const printable = p.status === 'machbar';
    const problem = printable ? null : problemOf(p, 0, tr, causes[p.part_id]);
    return {
      partId: p.part_id,
      category: moduleCategory(p, tr),
      printable,
      reason: problem ? `Nicht drucken: ${problem.text}` : null,
      durationS: tr && Number.isFinite(tr.dauer_s) ? tr.dauer_s : null,
      t: problem?.t ?? null,
    };
  });
}

/** Modul der Vorschau: die eigene Wahl, sonst das gewählte Modul des Laufs, sonst das erste druckbare. */
export function previewPart(rows: readonly ProgramRow[], chosen: string | null, selected: string | null): string | null {
  const has = (id: string | null) => id !== null && rows.some((r) => r.partId === id);
  if (has(chosen)) return chosen;
  if (has(selected)) return selected;
  return (rows.find((r) => r.printable) ?? rows[0])?.partId ?? null;
}

/**
 * Zugeklappte Liste: die ersten `limit` Zeilen, dazu immer die gesperrten und die gewählte, damit weder ein Problem
 * noch die Vorschau versteckt ist. Fehlen nur ein oder zwei Zeilen, steht gleich alles da.
 */
export function visibleRows(rows: readonly ProgramRow[], expanded: boolean, selected: string | null, limit = 8): { shown: ProgramRow[]; hidden: number } {
  if (expanded || rows.length <= limit + 2) return { shown: [...rows], hidden: 0 };
  const shown = rows.filter((r, i) => i < limit || !r.printable || r.partId === selected);
  return { shown, hidden: rows.length - shown.length };
}

// ---------------------------------------------------------------- DRL-Text

export interface DrlInfo {
  lines: number;
  /** Kommentarzeilen am Anfang (Kopfkommentar: Provenienz, Dialekt, Annahmen). */
  headerLines: number;
  bytes: number;
}

export function drlInfo(text: string): DrlInfo {
  const lines = text.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  let headerLines = 0;
  while (headerLines < lines.length && lines[headerLines]!.startsWith('#')) headerLines++;
  return { lines: lines.length, headerLines, bytes: new TextEncoder().encode(text).length };
}

/** Text bis zum Ende des Kopfkommentars und der Rest (für die Darstellung: Kopf gedämpft). */
export function splitHeader(text: string, headerLines: number): [string, string] {
  if (headerLines <= 0) return ['', text];
  let at = -1;
  for (let i = 0; i < headerLines; i++) {
    at = text.indexOf('\n', at + 1);
    if (at < 0) return [text, ''];
  }
  return [text.slice(0, at + 1), text.slice(at + 1)];
}

/** Zeilennummern als ein Text („1\n2\n…“), eine Spalte neben dem Programm. */
export function lineNumbers(n: number): string {
  return Array.from({ length: n }, (_, i) => String(i + 1)).join('\n');
}

/** „836 KB“, „1,2 MB“, „512 B“. */
export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000).toLocaleString('de-DE')} KB`;
  return `${(bytes / 1_000_000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`;
}

// ---------------------------------------------------------------- Vor dem ersten Druck

export interface PreflightItem {
  /** Kennung des Hakens; hängt vom Dialekt ab, wenn der Inhalt es tut. */
  id: string;
  label: string;
  hint?: string;
}

/** Annahmen mit Kennzeichen „A“ in der Liste des Laufs („… (A)“, „… (A, provisorisch)“). */
export function countAssumptions(assumptions: readonly string[]): number {
  return assumptions.filter((a) => /\(A[,)]/.test(a)).length;
}

/**
 * Punkte, die vor dem ersten Druck am Gerät zu erledigen sind. Quelle: Kopf jedes DRL-Programms (Trockenlauf,
 * Annahmen, Werkzeug, Dialekt) und SPEC §13 (Firmware ablesen, TCP anlegen, Annahmen bestätigen).
 */
export function preflightItems(d: Dialect, tcpName: string, nAssumptions: number): PreflightItem[] {
  return [
    { id: 'dry-run', label: 'Trockenlauf ohne Material mit reduzierter Geschwindigkeit', hint: 'Geschwindigkeit am Teach Pendant auf 10–20 %' },
    { id: `firmware-${d}`, label: `Firmware am Teach Pendant passt zu Dialekt ${d}`, hint: `${DIALECT_FIRMWARE[d]}; sonst oben den anderen Dialekt wählen` },
    { id: 'tcp', label: `Werkzeug „${tcpName}“ am Teach Pendant angelegt`, hint: 'Düse 30gut: Position (134, 0, 73) mm, 90° um Flansch-Y' },
    {
      id: 'assumptions',
      label: 'Annahmen im Programmkopf bestätigt',
      hint: nAssumptions > 0 ? `${nAssumptions} Werte mit A, Liste unten` : 'Liste unten',
    },
    { id: 'area', label: 'Arbeitsbereich frei, Not-Halt griffbereit' },
  ];
}
