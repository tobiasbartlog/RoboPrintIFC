/**
 * Statuszeilen der Seitenleisten (unter dem Schritt-Titel) und die Wandgründe: reine Texte aus dem Stand,
 * damit jede Seitenleiste in einem Satz sagt, wo man steht.
 */
import type { PartEntry, ProjectInfo, TrajectorySummary, WallEntry } from '../contracts';

const num = (n: number) => n.toLocaleString('de-DE');

/** Wandmaße „L × H × D mm“ mit Tausenderpunkt, gerundet auf mm. */
export function wallDims(w: Pick<WallEntry, 'length_mm' | 'height_mm' | 'thickness_mm'>): string {
  const n = (v: number) => Math.round(v).toLocaleString('de-DE');
  return `${n(w.length_mm)} × ${n(w.height_mm)} × ${n(w.thickness_mm)} mm`;
}

/** Aufzählung „P01, P02 und P03“. */
export function listing(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`;
}

/**
 * Grund einer Wand in Nutzersprache. Ungeeignete Wände enden mit der Handlung „Andere Wand wählen.“,
 * aber nur einmal: Manche Gründe (Kern, Fake-API) bringen sie schon mit.
 */
export function wallReasonText(wall: Pick<WallEntry, 'eligible' | 'reason'>): string | null {
  const reason = wall.reason?.trim();
  if (!reason) return null;
  if (wall.eligible || /andere wand wählen/i.test(reason)) return reason;
  return `${reason.replace(/\.$/, '')}. Andere Wand wählen.`;
}

export function modelSummary(project: ProjectInfo | null, wallId: string | null): string {
  if (!project) return 'Beispiel öffnen oder eigene IFC-Datei hochladen.';
  const n = project.walls.length;
  const ok = project.walls.filter((w) => w.eligible).length;
  const walls = `${num(n)} ${n === 1 ? 'Wand' : 'Wände'}, ${num(ok)} geeignet`;
  const wall = project.walls.find((w) => w.wall_id === wallId);
  return `${project.name} · ${walls}. ${wall ? `Gewählt: ${wall.name}.` : 'Noch keine Wand gewählt.'}`;
}

export interface DecomposeState {
  running: boolean;
  cancelled: boolean;
  stage: string | null;
  stale: boolean;
  direct: boolean;
  blocked: string | null;
  /** Die letzte Rechnung ist fehlgeschlagen (Meldung steht im Schritt). */
  failed?: boolean;
  parts: Pick<PartEntry, 'status'>[] | null;
}

export function decomposeSummary(s: DecomposeState): string {
  if (s.running) return `Rechnet: ${s.stage ?? 'wartet auf den Start'}.`;
  // Vor dem alten Ergebnis: Die neue Rechnung ist gescheitert, der Grund steht oben im Schritt.
  if (s.failed) return 'Die letzte Rechnung ist fehlgeschlagen. Der Grund steht unten, danach neu starten.';
  if (s.parts) {
    const ok = s.parts.filter((p) => p.status === 'machbar').length;
    const result = `${num(ok)} von ${num(s.parts.length)} ${s.parts.length === 1 ? 'Modul ist' : 'Modulen sind'} machbar.`;
    if (s.stale) return `Veraltet: Wand, Muster oder Einstellungen geändert. Zuletzt: ${result}`;
    return s.direct ? `Gespeicherter Lauf. ${result}` : `Fertig. ${result}`;
  }
  if (s.cancelled) return 'Abgebrochen. Unten neu starten.';
  if (s.blocked) return s.blocked;
  return 'Bereit. Muster und Einstellungen prüfen, dann unten starten.';
}

/** Kurzbefund eines Moduls aus den Kennzahlen der Bahn. */
export function simulationSummary(partId: string | null, groupSize: number, tr: TrajectorySummary | null): string {
  if (!partId) return 'Modul wählen und abspielen.';
  const who = groupSize > 1 ? `${partId} und ${num(groupSize - 1)} gleiche ${groupSize === 2 ? 'Modul' : 'Module'}` : partId;
  if (!tr) return `${who}: Bahn wird geladen …`;
  const pts = (n: number) => (n === 1 ? '1 Bahnpunkt' : `${num(n)} Bahnpunkte`);
  const found = [tr.n_collision > 0 ? `${pts(tr.n_collision)} mit Kollision` : 'keine Kollision'];
  if (tr.n_warn > 0) found.push(`${pts(tr.n_warn)} unter dem Sollabstand`);
  if (tr.n_unreachable > 0) found.push(`${pts(tr.n_unreachable)} unerreichbar`);
  return `${who}: ${found.join(', ')}.`;
}

export function exportSummary(parts: Pick<PartEntry, 'part_id' | 'status'>[] | null, stale: boolean): string {
  if (!parts || parts.length === 0) return 'Noch kein Ergebnis. Erst zerlegen & prüfen.';
  const bad = parts.filter((p) => p.status !== 'machbar').map((p) => p.part_id);
  const ok = parts.length - bad.length;
  let text = `${num(ok)} von ${num(parts.length)} ${parts.length === 1 ? 'Programm ist' : 'Programmen sind'} druckbereit.`;
  if (bad.length) {
    const names = bad.length > 3 ? `${bad.slice(0, 3).join(', ')} und ${num(bad.length - 3)} weitere` : listing(bad);
    text += ` ${names} ${bad.length === 1 ? 'ist' : 'sind'} nicht machbar.`;
  }
  return stale ? `Veraltet: erst neu prüfen. ${text}` : text;
}

/** Abkürzungen, nach deren Punkt kein Satz endet („z. B.“, „ca.“, „Nr.“). */
const ABBREV = /(?:^|[\s(])(?:\p{L}|ca|bzw|usw|vgl|ggf|evtl|inkl|Nr)\.$/u;

/**
 * Fehlermeldung in Überschrift und Handlung teilen: Der erste Satz sagt, was passiert ist („Das Modell konnte
 * nicht geöffnet werden.“), der Rest, was zu tun ist. Nach Abkürzungen endet kein Satz.
 */
export function splitMessage(message: string): { title: string; text: string | null } {
  const msg = message.trim();
  for (const m of msg.matchAll(/[.!?](?=\s+\S)/g)) {
    const end = (m.index ?? 0) + 1;
    const head = msg.slice(0, end);
    if (m[0] === '.' && ABBREV.test(head)) continue;
    return { title: head, text: msg.slice(end).trim() };
  }
  return { title: msg, text: null };
}
