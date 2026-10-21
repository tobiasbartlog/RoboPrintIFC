import { keyCommand, ownsKeys, stepTime } from './keys';

const key = (k: string, mods: Partial<Record<'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey', boolean>> = {}) =>
  keyCommand({ key: k, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mods });

describe('Tasten der Wiedergabe', () => {
  it('Leertaste, Pfeile (mit Umschalt je Schicht), Pos1 und Ende; mit Strg/Alt/Meta nichts', () => {
    expect(key(' ')).toEqual({ type: 'toggle' });
    expect(key('ArrowRight')).toEqual({ type: 'step', dir: 1, unit: 'sample' });
    expect(key('ArrowLeft', { shiftKey: true })).toEqual({ type: 'step', dir: -1, unit: 'layer' });
    expect(key('Home')).toEqual({ type: 'start' });
    expect(key('End')).toEqual({ type: 'end' });
    expect(key('a')).toBeNull();
    expect(key(' ', { ctrlKey: true })).toBeNull();
    expect(key('ArrowRight', { altKey: true })).toBeNull();
  });

  it('Eingabefelder und Regler behalten alle Tasten, Knöpfe nur Leertaste und Eingabe', () => {
    document.body.innerHTML = `
      <input id="i" /><button id="b"><span id="inner">x</span></button><input type="checkbox" id="c" />
      <div role="slider" id="s" tabindex="0"></div><div id="plain"></div><textarea id="t"></textarea>`;
    const el = (id: string) => document.getElementById(id);
    for (const k of [' ', 'ArrowRight', 'Home']) {
      expect(ownsKeys(el('i'), k)).toBe(true);
      expect(ownsKeys(el('s'), k)).toBe(true);
      expect(ownsKeys(el('t'), k)).toBe(true);
      expect(ownsKeys(el('plain'), k)).toBe(false);
      expect(ownsKeys(document.body, k)).toBe(false);
      expect(ownsKeys(null, k)).toBe(false);
    }
    // Nach dem Klick auf „Abspielen“ hat der Knopf den Fokus: Leertaste löst ihn aus, Pfeile gehen an die Wiedergabe.
    expect(ownsKeys(el('inner'), ' ')).toBe(true);
    expect(ownsKeys(el('b'), 'Enter')).toBe(true);
    expect(ownsKeys(el('b'), 'ArrowRight')).toBe(false);
    expect(ownsKeys(el('c'), ' ')).toBe(true);
    expect(ownsKeys(el('c'), 'ArrowLeft')).toBe(false);
  });
});

describe('Schritt in der Zeit', () => {
  // Schichtstand: 0 0 0 | 1 1 | 2 2 2
  const tr = { t_s: [0, 1, 2, 3, 4, 5, 6, 7], layer: [0, 0, 0, 1, 1, 2, 2, 2] };

  it('je Bahnpunkt: Nachbar-Sample, an den Rändern geklemmt', () => {
    expect(stepTime(tr, 2.5, 1, 'sample')).toBe(3);
    expect(stepTime(tr, 2.5, -1, 'sample')).toBe(1);
    expect(stepTime(tr, 0, -1, 'sample')).toBe(0);
    expect(stepTime(tr, 7, 1, 'sample')).toBe(7);
    expect(stepTime({ t_s: [], layer: [] }, 3, 1, 'sample')).toBe(0);
  });

  it('je Schicht: vor zum nächsten Schichtstand, zurück zum Beginn des laufenden, dann des vorigen', () => {
    expect(stepTime(tr, 1.5, 1, 'layer')).toBe(3);
    expect(stepTime(tr, 3, 1, 'layer')).toBe(5);
    expect(stepTime(tr, 6, 1, 'layer')).toBe(7);
    expect(stepTime(tr, 6.5, -1, 'layer')).toBe(5);
    expect(stepTime(tr, 5, -1, 'layer')).toBe(3);
    expect(stepTime(tr, 3, -1, 'layer')).toBe(0);
    expect(stepTime(tr, 0, -1, 'layer')).toBe(0);
  });
});
