/**
 * Zeitachse einer Rechnung, im Browser aus den Abfragen des Jobs mitgeschrieben (alle 400 ms): wann welche Stufe
 * begann, wie lange sie dauerte, und eine Restzeit aus dem Fortschritt. Reine Funktionen; die Uhrzeit kommt als
 * Argument, damit Tests ohne echte Zeit auskommen.
 */
import type { JobState } from '../contracts';
import { formatDuration, stageLabel } from './moduleView';

export interface StageSpan {
  stage: string;
  startMs: number;
  /** null, solange die Stufe läuft. */
  endMs: number | null;
  /** Letzte Meldung des Kerns in dieser Stufe („Teil 3/12“). */
  message: string | null;
}

export interface JobTimeline {
  startMs: number;
  /** Ende (fertig, fehlgeschlagen, abgebrochen); null, solange gerechnet wird. */
  endMs: number | null;
  spans: StageSpan[];
  /**
   * Erster Messpunkt nach der Vorbereitung (Szenario laden): Ab hier wächst der Fortschritt gleichmäßig genug, um
   * daraus eine Restzeit zu schätzen.
   */
  anchor: { ms: number; progress: number } | null;
}

type Observation = Pick<JobState, 'state' | 'stage' | 'progress' | 'message'>;

/** Stufen des Kerns in ihrer Reihenfolge (core/src/roboprint/pipeline.py). Unbekannte Stufen folgen dahinter. */
export const STAGE_ORDER = ['load', 'decompose', 'plan', 'export'] as const;

const TERMINAL = new Set<string>(['done', 'failed', 'cancelled']);

/** Fortschritt, ab dem die Vorbereitung als vorbei gilt (der Kern meldet „Szenario geladen“ bei 2 %). */
export const ANCHOR_PROGRESS = 0.05;
/** So viel Fortschritt und so viel Zeit seit dem Anker braucht eine Schätzung mindestens. */
export const ESTIMATE_MIN_PROGRESS = 0.05;
export const ESTIMATE_MIN_MS = 3000;

export function startTimeline(nowMs: number): JobTimeline {
  return { startMs: nowMs, endMs: null, spans: [], anchor: null };
}

function closeLast(spans: StageSpan[], nowMs: number): StageSpan[] {
  const last = spans[spans.length - 1];
  if (!last || last.endMs !== null) return spans;
  return [...spans.slice(0, -1), { ...last, endMs: nowMs }];
}

/**
 * Eine Abfrage eintragen. Wechselt die Stufe, endet die vorige zu diesem Zeitpunkt (auf eine Abfrage genau). Die
 * erste beobachtete Stufe beginnt mit dem Job: Was davor lag, war zu kurz, um es zu sehen.
 */
export function observe(tl: JobTimeline, st: Observation, nowMs: number): JobTimeline {
  if (tl.endMs !== null) return tl;
  let spans = tl.spans;
  const last = spans[spans.length - 1];
  const stage = st.stage && st.stage !== 'done' ? st.stage : null;
  if (stage && stage !== last?.stage) {
    spans = [...closeLast(spans, nowMs), { stage, startMs: last ? nowMs : tl.startMs, endMs: null, message: st.message }];
  } else if (last && st.message && st.message !== last.message && last.endMs === null) {
    spans = [...spans.slice(0, -1), { ...last, message: st.message }];
  }
  const anchor = tl.anchor ?? (st.progress >= ANCHOR_PROGRESS && st.progress < 1 ? { ms: nowMs, progress: st.progress } : null);
  if (TERMINAL.has(st.state) || st.stage === 'done') return { ...tl, spans: closeLast(spans, nowMs), anchor, endMs: nowMs };
  return { ...tl, spans, anchor };
}

export type StageRowState = 'done' | 'active' | 'pending';

export interface StageRow {
  stage: string;
  label: string;
  state: StageRowState;
  /** Dauer in s (bei der laufenden Stufe bisher); null, wenn die Stufe zu kurz war, um sie zu sehen. */
  durationS: number | null;
  /** Kurzer Stand in Nutzersprache („Modul 3 von 12“). */
  note: string | null;
}

/**
 * Meldung des Kerns in Nutzersprache: „Teil 3/12“ → „Modul 3 von 12“, „12 Teile“ → „12 Module“, „Export 2/5“ →
 * „Programm 2 von 5“. Interne Kürzel (H*) werden ausgeschrieben, alles andere bleibt, wie es kommt.
 */
export function stageNote(message: string | null): string | null {
  const m = message?.trim();
  if (!m) return null;
  let r = /^Teil\s+(\d+)\s*\/\s*(\d+)$/.exec(m);
  if (r) return `Modul ${r[1]} von ${r[2]}`;
  r = /^(\d+)\s+Teil(?:e|\(e\))?$/.exec(m);
  if (r) return `${r[1]} ${r[1] === '1' ? 'Modul' : 'Module'}`;
  r = /^Export\s+(\d+)\s*\/\s*(\d+)$/.exec(m);
  if (r) return `Programm ${r[1]} von ${r[2]}`;
  return m.replace(/H\*-Suche/g, 'größte machbare Modulhöhe wird gesucht').replace(/H\*\s*=\s*/g, 'Modulhöhe ');
}

/**
 * Zeilen der Stufenliste: alle bekannten Stufen in Reihenfolge, davor erledigt, die laufende aktiv, danach
 * wartend. Eine Stufe, die nie gemeldet wurde, aber vor der laufenden liegt, gilt als erledigt (ohne Dauer).
 */
export function stageRows(tl: JobTimeline, nowMs: number): StageRow[] {
  const known: readonly string[] = STAGE_ORDER;
  const extra = [...new Set(tl.spans.map((s) => s.stage).filter((s) => !known.includes(s)))];
  const order = [...known, ...extra];
  const lastSpan = tl.spans[tl.spans.length - 1] ?? null;
  const running = tl.endMs === null;
  const activeIdx = running && lastSpan ? order.indexOf(lastSpan.stage) : -1;
  const reached = Math.max(-1, ...tl.spans.map((s) => order.indexOf(s.stage)));
  return order.map((stage, i): StageRow => {
    const span = [...tl.spans].reverse().find((s) => s.stage === stage) ?? null;
    const label = stageLabel(stage);
    if (i === activeIdx && span) {
      return { stage, label, state: 'active', durationS: (nowMs - span.startMs) / 1000, note: stageNote(span.message) };
    }
    const done = running ? i < activeIdx || (span !== null && span.endMs !== null) : i <= reached;
    if (!done) return { stage, label, state: 'pending', durationS: null, note: null };
    const durationS = span && span.endMs !== null ? (span.endMs - span.startMs) / 1000 : null;
    // Nach der Zerlegung lohnt die Zahl der Module; bei den übrigen Stufen genügt die Dauer.
    return { stage, label, state: 'done', durationS, note: stage === 'decompose' ? stageNote(span?.message ?? null) : null };
  });
}

export interface JobEstimate {
  elapsedS: number;
  /** null, solange zu wenig Fortschritt für eine Schätzung vorliegt. */
  remainingS: number | null;
}

/**
 * Laufzeit und Restzeit. Die Restzeit folgt aus der Geschwindigkeit seit dem Anker (nach der Vorbereitung) und
 * wird erst genannt, wenn seitdem genug Fortschritt und Zeit vergangen sind; vorher ist sie null.
 */
export function estimate(tl: JobTimeline, progress: number, nowMs: number): JobEstimate {
  const elapsedS = Math.max(0, ((tl.endMs ?? nowMs) - tl.startMs) / 1000);
  const a = tl.anchor;
  if (!a || tl.endMs !== null || progress >= 1) return { elapsedS, remainingS: null };
  const dp = progress - a.progress;
  const dt = nowMs - a.ms;
  if (dp < ESTIMATE_MIN_PROGRESS || dt < ESTIMATE_MIN_MS) return { elapsedS, remainingS: null };
  return { elapsedS, remainingS: ((1 - progress) * dt) / dp / 1000 };
}

const dec = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Dauer einer Stufe: unter 10 s mit Zehnteln („0,4 s“), sonst wie `formatDuration`. */
export function stageDuration(s: number): string {
  return s < 9.95 ? `${dec(Math.max(0, s))} s` : formatDuration(s);
}

/** Geschätzte Dauer, grob gerundet: „unter 10 s“, „35 s“, „4 min“, „1 h 05 min“. */
export function aboutDuration(s: number): string {
  if (s < 10) return 'unter 10 s';
  if (s < 57.5) return `${Math.round(s / 5) * 5} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}
