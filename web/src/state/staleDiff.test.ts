import { DEFAULT_PARAMS, PARAMS } from './params';
import { DEFAULT_PATTERN } from './patternChoice';
import { canRevert, paramChangeText, staleChanges, type CurrentSettings } from './staleDiff';
import { makeBasis } from './stepper';

const ctx = { wallName: (id: string) => ({ w1: 'Wand 1', w3: 'Wand 3' })[id] ?? null, catalog: null };
const def = (key: string) => PARAMS.find((d) => d.key === key)!;
const now = (patch: Partial<CurrentSettings> = {}): CurrentSettings => ({
  projectId: 'p',
  wallId: 'w1',
  params: { ...DEFAULT_PARAMS },
  pattern: { ...DEFAULT_PATTERN },
  ...patch,
});

describe('Was hat sich seit der Rechnung geändert?', () => {
  const basis = makeBasis('p', 'w1', DEFAULT_PARAMS);

  it('nichts geändert: leere Liste', () => {
    expect(staleChanges(basis, now(), ctx)).toEqual([]);
  });

  it('Zahl mit Einheit einmal am Ende, ohne Einheit ohne Suffix, Auswahl mit Beschriftung', () => {
    expect(paramChangeText(def('v_print_mm_s'), 100, 120)).toBe('Druckgeschwindigkeit 100 → 120 mm/s');
    expect(paramChangeText(def('shells'), 2, 3)).toBe('Schalen 2 → 3');
    expect(paramChangeText(def('v_pump_v'), 5, 5.5)).toBe('Pumpenspannung 5 → 5,5 V');
    expect(paramChangeText(def('tau_max_deg'), 0, 5)).toBe('Düsenneigung höchstens 0 → 5°');
    expect(paramChangeText(def('dialect'), 'v2', 'v3')).toBe('DRL-Dialekt v2 → v3');
  });

  it('Wand, Muster und Einstellungen in Panel-Reihenfolge', () => {
    const changes = staleChanges(
      basis,
      now({
        wallId: 'w3',
        params: { ...DEFAULT_PARAMS, v_print_mm_s: 120, layer_height_mm: 12 },
        pattern: { ...DEFAULT_PATTERN, infill_pattern: 'sinus', layer_order: 'alternate', pattern_params: '{"wavelength_mm":180}' },
      }),
      ctx,
    );
    expect(changes.map((c) => c.text)).toEqual([
      'Wand: Wand 1 → Wand 3',
      'Muster: Kein Muster → sinus',
      'Schichtfolge: Standard → wechselnd',
      'Musterregler: 1 Wert geändert',
      'Schichthöhe 10 → 12 mm',
      'Druckgeschwindigkeit 100 → 120 mm/s',
    ]);
  });

  it('der Dialekt erscheint nie: Er ist eine Wahl im Export, keine Einstellung des Laufs', () => {
    expect(staleChanges(basis, now({ params: { ...DEFAULT_PARAMS, dialect: 'v3' } }), ctx)).toEqual([]);
  });

  it('Musterbeschriftung aus dem Katalog, sobald er da ist', () => {
    const catalog = { patterns: [{ name: 'sinus', label: 'Sinuswelle' }], presets: [] } as unknown as NonNullable<Parameters<typeof staleChanges>[2]['catalog']>;
    const changes = staleChanges(basis, now({ pattern: { ...DEFAULT_PATTERN, infill_pattern: 'sinus' } }), { ...ctx, catalog });
    expect(changes[0]?.text).toBe('Muster: Kein Muster → Sinuswelle');
  });

  it('direkter Lauf oder Lauf ohne gespeicherte Einstellungen: keine Liste, kein Zurücknehmen', () => {
    const direct = { projectId: '', wallId: '', paramsKey: '', direct: true };
    expect(staleChanges(direct, now(), ctx)).toEqual([]);
    expect(canRevert(direct, 'p')).toBe(false);
    expect(canRevert(basis, 'p')).toBe(true);
    expect(canRevert(basis, 'anderes')).toBe(false);
  });
});
