import { VisuallyHidden } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useEffect, useRef, useState } from 'react';
import { outcomeText, subscribeJobOutcome, type JobOutcome } from '../state/jobOutcome';
import { stageLabel } from '../state/moduleView';
import type { StepId } from '../state/stepper';
import { isJobRunning, startBlock, type AppStore } from '../state/store';
import { splitMessage } from '../state/stepSummary';
import { useAppStore, useAppStoreApi } from '../state/storeContext';
import type { View } from '../state/viewContext';
import { notify, type ToastSpec } from './notify';

export interface OutcomeHandlers {
  /** Zum Ergebnis: Schritt „Zerlegen & prüfen“ im Ablauf. */
  open: () => void;
  /** Dieselbe Rechnung neu starten. */
  retry: () => void;
}

/** Meldung zum Ausgang einer Rechnung (rein, testbar). */
export function jobToast(o: JobOutcome, h: OutcomeHandlers): ToastSpec {
  const t = outcomeText(o);
  const base = { id: `job-${o.seq}`, title: t.title, message: t.message, testid: 'toast-job' };
  switch (o.kind) {
    case 'done':
      return { ...base, kind: t.tone === 'ok' ? 'success' : 'warning', action: { label: 'Ergebnis ansehen', onClick: h.open } };
    case 'failed':
      return { ...base, kind: 'error', detail: o.detail, action: { label: 'Ansehen', onClick: h.open }, retry: { label: 'Erneut starten', onClick: h.retry } };
    case 'cancelled':
      return { ...base, kind: 'info' };
  }
}

/** Ansage für Bildschirmleser, solange gerechnet wird: nur die Stufe, kein Prozent (sonst redet sie ständig). */
export function runningAnnouncement(stage: string | null): string {
  return stage ? `Zerlegen & prüfen: ${stageLabel(stage)}.` : 'Zerlegen & prüfen gestartet.';
}

/** Ansage zum Ausgang (dort, wo keine Meldung erscheint, die selbst angesagt wird). */
export function outcomeAnnouncement(o: JobOutcome): string {
  const t = outcomeText(o);
  return [`${t.title}.`, t.message].filter(Boolean).join(' ');
}

const LOST_TOAST = 'job-connection';
const CANCEL_TOAST = 'job-cancel-error';

/**
 * „Erneut starten“ aus einer Meldung: startet nur, wenn nichts dagegen spricht (dieselbe Vorbedingung wie der Fuß
 * von Schritt 2); sonst führt es dorthin, wo das Fehlende zu erledigen ist.
 */
function retryOrExplain(store: AppStore, open: (step: StepId) => void) {
  const s = store.getState();
  const block = startBlock(s);
  if (!block) {
    void s.startJob();
    return;
  }
  open(block.goto ?? 'decompose');
  if (block.settings) s.setSettingsOpen(true);
}

/**
 * Rückmeldungen zur Rechnung an einer Stelle:
 * - Ende einer Rechnung genau einmal je Job als Meldung, aber nur, wenn man nicht gerade auf „Zerlegen & prüfen“
 *   schaut: Dort steht das Ergebnis ohnehin, und die Kopfzeilen-Pille wird als gesehen markiert.
 * - Verbindung zum Rechenkern unterbrochen (die Rechnung läuft auf dem Server weiter): Meldung mit „Jetzt
 *   versuchen“, bis wieder Antwort kommt.
 * - Abbrechen gescheitert, während man woanders ist (in Schritt 2 zeigt es die Fortschrittskarte).
 * - Eine unsichtbare Statuszeile für Bildschirmleser: Stufenwechsel und, am Ort der Handlung, der Ausgang.
 */
export function JobNotifier({ view, onOpenStep }: { view: View; onOpenStep: (step: StepId) => void }) {
  const store = useAppStoreApi();
  const step = useAppStore((s) => s.step);
  const outcome = useAppStore((s) => s.jobOutcome);
  const stage = useAppStore((s) => (isJobRunning(s) ? (s.job.state?.stage ?? '') : null));
  const lost = useAppStore((s) => s.job.lost !== null);
  const cancelError = useAppStore((s) => s.job.cancelError);
  const atPoint = view === 'flow' && step === 'decompose';
  const latest = useRef({ atPoint, onOpenStep });
  latest.current = { atPoint, onOpenStep };
  // Ausgang, der am Ort der Handlung ohne Meldung endete: Die Statuszeile sagt ihn an.
  const [said, setSaid] = useState<{ seq: number; text: string } | null>(null);

  useEffect(() => {
    if (!atPoint || !outcome) return;
    if (!outcome.dismissed) store.getState().dismissJobOutcome();
    // Auch die Meldung (Fehler bleiben sonst stehen): Im Schritt steht dasselbe mit Details.
    notifications.hide(`job-${outcome.seq}`);
  }, [atPoint, outcome, store]);

  useEffect(
    () =>
      subscribeJobOutcome(store, (o) => {
        if (latest.current.atPoint) {
          setSaid({ seq: o.seq, text: outcomeAnnouncement(o) });
          return;
        }
        // Die Meldung selbst wird angesagt (role=alert); die Statuszeile schweigt dazu.
        setSaid(null);
        notify(
          jobToast(o, {
            open: () => latest.current.onOpenStep('decompose'),
            retry: () => retryOrExplain(store, latest.current.onOpenStep),
          }),
        );
      }),
    [store],
  );

  useEffect(() => {
    if (!lost) {
      notifications.hide(LOST_TOAST);
      return;
    }
    notify({
      id: LOST_TOAST,
      kind: 'error',
      title: 'Verbindung zum Rechenkern unterbrochen',
      message: 'Neuer Versuch alle 5 s. Die Rechnung läuft auf dem Server weiter und geht nicht verloren.',
      action: { label: 'Jetzt versuchen', onClick: () => store.getState().retryPoll(), keep: true },
      testid: 'toast-connection',
    });
  }, [lost, store]);

  useEffect(() => {
    if (!cancelError || latest.current.atPoint) {
      notifications.hide(CANCEL_TOAST);
      return;
    }
    const { title, text } = splitMessage(cancelError);
    notify({
      id: CANCEL_TOAST,
      kind: 'error',
      title: title.replace(/\.$/, ''),
      message: text,
      detail: store.getState().job.cancelErrorDetail,
      retry: { label: 'Erneut abbrechen', onClick: () => void store.getState().cancelJob() },
      testid: 'toast-cancel',
    });
  }, [cancelError, store]);
  useEffect(() => {
    if (atPoint) notifications.hide(CANCEL_TOAST);
  }, [atPoint]);

  const text = stage !== null ? runningAnnouncement(stage || null) : outcome && said?.seq === outcome.seq ? said.text : '';
  return (
    <VisuallyHidden role="status" data-testid="job-announcer">
      {text}
    </VisuallyHidden>
  );
}
