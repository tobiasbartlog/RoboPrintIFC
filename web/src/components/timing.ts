/**
 * Zeitregeln für Rückmeldungen (Leitbild „Ladezustände“): Unter 0,3 s erscheint nichts, damit schnelle Antworten
 * nicht flackern; kleine Bestätigungen am Element („Kopiert“) verschwinden nach kurzer Zeit von selbst.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

/** Schwelle, unter der ein Ladezustand nicht angezeigt wird (ms). */
export const SHOW_AFTER_MS = 300;

/** Dauer einer kleinen Bestätigung am Element (ms). */
export const FLASH_MS = 2000;

/**
 * `true` erst, wenn `busy` seit `delayMs` ununterbrochen gilt; fällt `busy` weg, sofort `false`.
 * Für Ladeanzeigen: Kurze Wartezeiten bleiben unsichtbar.
 */
export function useDelayedFlag(busy: boolean, delayMs: number = SHOW_AFTER_MS): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!busy) {
      setShown(false);
      return;
    }
    const timer = setTimeout(() => setShown(true), delayMs);
    return () => clearTimeout(timer);
  }, [busy, delayMs]);
  return busy && shown;
}

/**
 * Kurzzeitige Bestätigung: `flash(key)` setzt `active` für `ms` auf `key` (z. B. die Kennung des Knopfs), danach
 * wieder auf null. Ein erneuter Aufruf startet die Zeit neu.
 */
export function useFlash(ms: number = FLASH_MS): { active: string | null; flash: (key?: string) => void } {
  const [active, setActive] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const flash = useCallback(
    (key = 'done') => {
      if (timer.current) clearTimeout(timer.current);
      setActive(key);
      timer.current = setTimeout(() => setActive(null), ms);
    },
    [ms],
  );
  return { active, flash };
}

/** Aktuelle Uhrzeit (ms), solange `active` alle `intervalMs` neu; für Laufzeiten, die mitzählen. */
export function useNow(intervalMs = 1000, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs, active]);
  return now;
}
