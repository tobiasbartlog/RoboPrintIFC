import { notifications } from '@mantine/notifications';
import { useEffect, useRef } from 'react';
import { outcomeText, subscribeJobOutcome, type JobOutcome } from '../state/jobOutcome';
import type { StepId } from '../state/stepper';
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

/**
 * Meldet das Ende einer Rechnung genau einmal je Job, aber nur, wenn man nicht gerade auf „Zerlegen & prüfen“
 * schaut: Dort steht das Ergebnis ohnehin. Wer das Ergebnis dort sieht, braucht auch die Kopfzeilen-Pille nicht
 * mehr; sie wird als gesehen markiert.
 */
export function JobNotifier({ view, onOpenStep }: { view: View; onOpenStep: (step: StepId) => void }) {
  const store = useAppStoreApi();
  const step = useAppStore((s) => s.step);
  const outcome = useAppStore((s) => s.jobOutcome);
  const atPoint = view === 'flow' && step === 'decompose';
  const latest = useRef({ atPoint, onOpenStep });
  latest.current = { atPoint, onOpenStep };

  useEffect(() => {
    if (!atPoint || !outcome) return;
    if (!outcome.dismissed) store.getState().dismissJobOutcome();
    // Auch die Meldung (Fehler bleiben sonst stehen): Im Schritt steht dasselbe mit Details.
    notifications.hide(`job-${outcome.seq}`);
  }, [atPoint, outcome, store]);

  useEffect(
    () =>
      subscribeJobOutcome(store, (o) => {
        if (latest.current.atPoint) return;
        notify(
          jobToast(o, {
            open: () => latest.current.onOpenStep('decompose'),
            retry: () => void store.getState().startJob(),
          }),
        );
      }),
    [store],
  );
  return null;
}
