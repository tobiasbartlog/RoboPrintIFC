/**
 * Ausgang einer Rechnung („Zerlegen & prüfen“) als Ereignis: fertig, fehlgeschlagen, abgebrochen. Der Store setzt
 * genau einen Ausgang je Job (`seq` = Nummer des Jobs); Kopfzeile und Meldungen lesen ihn. Texte in Nutzersprache.
 */
import type { PartEntry } from '../contracts';
import { listing, splitMessage } from './stepSummary';

interface Base {
  /** Nummer des Jobs im Store; eindeutig je gestarteter Rechnung. */
  seq: number;
  /** Gesehen oder weggeklickt: Die Kopfzeile zeigt den Ausgang nicht mehr. */
  dismissed?: boolean;
}

export type JobOutcome =
  | (Base & { kind: 'done'; ok: number; total: number; bad: string[] })
  | (Base & { kind: 'failed'; message: string; detail: string | null })
  | (Base & { kind: 'cancelled' });

export function doneOutcome(seq: number, parts: readonly Pick<PartEntry, 'part_id' | 'status'>[]): JobOutcome {
  const bad = parts.filter((p) => p.status !== 'machbar').map((p) => p.part_id);
  return { seq, kind: 'done', ok: parts.length - bad.length, total: parts.length, bad };
}

const num = (n: number) => n.toLocaleString('de-DE');

/** „P12 ist nicht machbar.“ / „P01, P02 und 3 weitere sind nicht machbar.“ */
export function badText(bad: readonly string[]): string {
  if (!bad.length) return '';
  const names = bad.length > 3 ? listing([...bad.slice(0, 2), `${num(bad.length - 2)} weitere`]) : listing([...bad]);
  return `${names} ${bad.length === 1 ? 'ist' : 'sind'} nicht machbar.`;
}

export type OutcomeTone = 'ok' | 'warn' | 'error' | 'info';

export interface OutcomeText {
  tone: OutcomeTone;
  /** Kurzform für die Kopfzeile. */
  short: string;
  /** Überschrift der Meldung. */
  title: string;
  message: string | null;
}

export function outcomeText(o: JobOutcome): OutcomeText {
  switch (o.kind) {
    case 'done': {
      const share = `${num(o.ok)} von ${num(o.total)} machbar`;
      if (o.ok === o.total) {
        return { tone: 'ok', short: `Fertig: ${share}`, title: `Prüfung fertig: ${share}`, message: o.total === 1 ? 'Das Modul lässt sich drucken.' : 'Alle Module lassen sich drucken.' };
      }
      return { tone: 'warn', short: `Fertig: ${share}`, title: `Prüfung fertig: ${share}`, message: badText(o.bad) };
    }
    case 'failed': {
      const { title, text } = splitMessage(o.message);
      return { tone: 'error', short: 'Rechnung fehlgeschlagen', title: title.replace(/\.$/, ''), message: text };
    }
    case 'cancelled':
      return { tone: 'info', short: 'Abgebrochen', title: 'Zerlegen & prüfen abgebrochen', message: null };
  }
}

interface Subscribable<S> {
  subscribe: (listener: (state: S, prev: S) => void) => () => void;
}

/**
 * Ruft `cb` genau einmal je neuem Ausgang (neue `seq`). Ein Abo meldet nur Änderungen, nie den Stand beim
 * Abonnieren: Neu-Rendern oder erneutes Einhängen einer Komponente meldet denselben Job nicht noch einmal,
 * und Wegklicken (`dismissed`) zählt nicht als neuer Ausgang.
 */
export function subscribeJobOutcome<S extends { jobOutcome: JobOutcome | null }>(store: Subscribable<S>, cb: (o: JobOutcome) => void): () => void {
  return store.subscribe((s, prev) => {
    const o = s.jobOutcome;
    if (o && o.seq !== prev.jobOutcome?.seq) cb(o);
  });
}
