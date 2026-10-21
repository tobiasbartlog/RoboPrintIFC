import { DEFAULT_PARAMS } from './params';
import { isRunStale, makeBasis, nextStep, stepBlock, stepBlockedReason, stepLine, stepStatuses, type StepInputs } from './stepper';

const base: StepInputs = { projectId: null, wallId: null, params: { ...DEFAULT_PARAMS }, runBasis: null };

describe('Stepper-Logik', () => {
  it('ohne Projekt fehlt alles, Folgeschritte sind mit Grund gesperrt', () => {
    expect(stepStatuses(base)).toEqual({ model: 'fehlt', decompose: 'fehlt', simulation: 'fehlt', export: 'fehlt' });
    expect(stepBlockedReason('decompose', base)).toMatch(/Modell/);
    expect(stepBlockedReason('simulation', base)).toMatch(/zerlegen/);
  });

  it('Wand gewählt: Modell aktuell, Zerlegen frei', () => {
    const i = { ...base, projectId: 'p', wallId: 'w' };
    expect(stepStatuses(i).model).toBe('aktuell');
    expect(stepBlockedReason('decompose', i)).toBeNull();
  });

  it('Lauf mit passender Basis ist aktuell; Wandwechsel macht ihn veraltet', () => {
    const i: StepInputs = { projectId: 'p', wallId: 'w', params: { ...DEFAULT_PARAMS }, runBasis: makeBasis('p', 'w', DEFAULT_PARAMS) };
    expect(stepStatuses(i)).toMatchObject({ decompose: 'aktuell', simulation: 'aktuell', export: 'aktuell' });
    const stale = { ...i, wallId: 'v' };
    expect(isRunStale(stale)).toBe(true);
    expect(stepStatuses(stale)).toMatchObject({ decompose: 'veraltet', simulation: 'veraltet', export: 'veraltet' });
  });

  it('Parameteränderung macht den Lauf veraltet, Zurücksetzen macht ihn wieder aktuell', () => {
    const i: StepInputs = { projectId: 'p', wallId: 'w', params: { ...DEFAULT_PARAMS }, runBasis: makeBasis('p', 'w', DEFAULT_PARAMS) };
    expect(isRunStale({ ...i, params: { ...DEFAULT_PARAMS, v_print_mm_s: 120 } })).toBe(true);
    expect(isRunStale({ ...i, params: { ...DEFAULT_PARAMS } })).toBe(false);
  });

  it('Dialekt wechseln macht den Lauf nicht veraltet: Jeder Lauf enthält beide Programme', () => {
    const i: StepInputs = { projectId: 'p', wallId: 'w', params: { ...DEFAULT_PARAMS }, runBasis: makeBasis('p', 'w', DEFAULT_PARAMS) };
    expect(isRunStale({ ...i, params: { ...DEFAULT_PARAMS, dialect: 'v3' } })).toBe(false);
    expect(stepStatuses({ ...i, params: { ...DEFAULT_PARAMS, dialect: 'v3' } }).export).toBe('aktuell');
    // Ein Lauf, der mit v3 gestartet wurde, passt ebenso zu v2.
    const v3 = { ...i, runBasis: makeBasis('p', 'w', { ...DEFAULT_PARAMS, dialect: 'v3' }) };
    expect(isRunStale(v3)).toBe(false);
  });

  it('direkt geöffneter Lauf: Zerlegen ist ohne Modell betretbar (kein Grün auf gesperrtem Schritt)', () => {
    const i: StepInputs = { ...base, runBasis: { projectId: '', wallId: '', paramsKey: '', direct: true } };
    expect(stepStatuses(i)).toMatchObject({ model: 'fehlt', decompose: 'aktuell' });
    expect(stepBlockedReason('decompose', i)).toBeNull();
  });

  it('Kopfzeile: Kurzgrund sichtbar, ganzer Satz als Tooltip, gleich dem Sperrgrund', () => {
    const b = stepBlock('export', base);
    expect(b).toEqual({ short: 'erst zerlegen', full: stepBlockedReason('export', base), target: 'decompose' });
    expect(stepLine('export', 'fehlt', b)).toEqual({ text: 'fehlt: erst zerlegen', title: 'Erst zerlegen & prüfen.', tone: 'missing' });
    expect(stepLine('decompose', 'fehlt', stepBlock('decompose', { ...base, projectId: 'p' }))).toMatchObject({ text: 'fehlt: erst Wand' });
    expect(stepLine('model', 'fehlt', null)).toMatchObject({ text: 'fehlt', tone: 'missing' });
  });

  it('Kopfzeile: Grün-Ton nur für „aktuell“, laufende Rechnung nur bei „Zerlegen & prüfen“', () => {
    expect(stepLine('model', 'aktuell', null).tone).toBe('ok');
    expect(stepLine('export', 'veraltet', null)).toMatchObject({ text: 'veraltet', tone: 'stale' });
    expect(stepLine('decompose', 'veraltet', null, 0.484)).toMatchObject({ text: 'rechnet · 48 %', tone: 'busy' });
    expect(stepLine('simulation', 'fehlt', stepBlock('simulation', base), 0.5).tone).toBe('missing');
  });

  it('Sperre nennt den Schritt, in dem das Fehlende zu erledigen ist', () => {
    expect(stepBlock('decompose', base)?.target).toBe('model');
    expect(stepBlock('decompose', { ...base, projectId: 'p' })?.target).toBe('model');
    expect(stepBlock('simulation', base)?.target).toBe('decompose');
  });

  it('Basis eines Laufs behält Einstellungen und Musterwahl (Kopie, nicht Verweis)', () => {
    const params = { ...DEFAULT_PARAMS };
    const b = makeBasis('p', 'w', params);
    params.v_print_mm_s = 999;
    expect(b.params?.v_print_mm_s).toBe(100);
    expect(b.pattern?.infill_pattern).toBe('none');
  });

  it('nextStep', () => {
    expect(nextStep('model')).toBe('decompose');
    expect(nextStep('export')).toBeNull();
  });
});
