/**
 * Tastatur der Wiedergabe, rein: welche Taste was bedeutet, wohin ein Schritt führt und wann das fokussierte
 * Element die Taste selbst braucht (Eingabefeld und Regler alle, Knopf nur Leertaste und Eingabe). Leertaste
 * spielt oder pausiert, ← → gehen je Bahnpunkt, mit Umschalt je Schicht, Pos1 und Ende an Anfang und Ende.
 */
import type { Trajectory } from '../contracts';
import { duration, sampleAt } from './clock';

export type Unit = 'sample' | 'layer';
export type KeyCommand = { type: 'toggle' } | { type: 'step'; dir: 1 | -1; unit: Unit } | { type: 'start' } | { type: 'end' };

/** Eingabefelder, Listen und Regler werten alle Tasten selbst aus (Text, Pfeile, Pos1/Ende). */
const OWNS_ALL = [
  'input:not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="reset"])',
  'textarea',
  'select',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  ...['combobox', 'listbox', 'option', 'textbox', 'spinbutton', 'slider', 'radio', 'tab', 'menuitem'].map((r) => `[role="${r}"]`),
].join(',');

/** Knöpfe und Links lösen mit Leertaste/Eingabe selbst aus; Pfeile bleiben frei. */
const ACTIVATES = ['button', 'a[href]', '[role="button"]', '[role="checkbox"]', '[role="switch"]', 'input'].join(',');

/** Braucht das fokussierte Element die Taste selbst? Dann bleibt sie bei ihm. */
export function ownsKeys(target: EventTarget | null, key: string): boolean {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  if (target.closest(OWNS_ALL)) return true;
  if (key === ' ' || key === 'Spacebar' || key === 'Enter') return target.closest(ACTIVATES) !== null;
  return false;
}

export function keyCommand(e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>): KeyCommand | null {
  if (e.ctrlKey || e.altKey || e.metaKey) return null;
  switch (e.key) {
    case ' ':
    case 'Spacebar':
      return { type: 'toggle' };
    case 'ArrowRight':
      return { type: 'step', dir: 1, unit: e.shiftKey ? 'layer' : 'sample' };
    case 'ArrowLeft':
      return { type: 'step', dir: -1, unit: e.shiftKey ? 'layer' : 'sample' };
    case 'Home':
      return { type: 'start' };
    case 'End':
      return { type: 'end' };
    default:
      return null;
  }
}

/**
 * Zeit nach einem Schritt. Je Bahnpunkt: Nachbar-Sample (an den Rändern geklemmt). Je Schicht: vorwärts der
 * Beginn des nächsten Schichtstands, rückwärts der Beginn des laufenden, steht `t` schon dort, der des vorigen.
 */
export function stepTime(tr: Pick<Trajectory, 't_s' | 'layer'>, t: number, dir: 1 | -1, unit: Unit): number {
  const tS = tr.t_s;
  const n = tS.length;
  if (n === 0) return 0;
  const i = sampleAt(tS, t);
  const at = (k: number) => tS[Math.min(Math.max(k, 0), n - 1)] ?? 0;
  if (unit === 'sample') return at(i + dir);
  const k = tr.layer[i];
  if (dir > 0) {
    for (let j = i + 1; j < n; j++) if (tr.layer[j] !== k) return at(j);
    return duration(tr);
  }
  let s = i;
  while (s > 0 && tr.layer[s - 1] === k) s--;
  if (t > at(s) + 1e-9 || s === 0) return at(s);
  const prev = tr.layer[s - 1];
  let p = s - 1;
  while (p > 0 && tr.layer[p - 1] === prev) p--;
  return at(p);
}
