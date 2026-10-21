import { paramProblem, paramProblems } from './paramChecks';
import { DEFAULT_PARAMS, PARAMS } from './params';

const def = (key: string) => PARAMS.find((d) => d.key === key)!;

describe('Druckeinstellungen: Prüfung am Feld', () => {
  it('Standardwerte sind gültig', () => {
    expect(paramProblems(DEFAULT_PARAMS)).toEqual([]);
  });

  it('nennt Wert und Handlung', () => {
    expect(paramProblem(def('bead_width_mm'), 0, DEFAULT_PARAMS)).toBe('0 mm geht nicht. Einen Wert über 0 mm eingeben.');
    expect(paramProblem(def('psi_step_deg'), -5, DEFAULT_PARAMS)).toBe('-5° geht nicht. Einen Wert über 0° eingeben.');
    expect(paramProblem(def('shells'), 0, DEFAULT_PARAMS)).toBe('0 Schalen geht nicht. Mindestens 1 eingeben.');
    expect(paramProblem(def('tcp_name'), ' ', DEFAULT_PARAMS)).toMatch(/fehlt/);
  });

  it('Modul niedriger als eine Schicht geht nicht', () => {
    const values = { ...DEFAULT_PARAMS, layer_height_mm: 12, module_height_max_mm: 10 };
    expect(paramProblem(def('module_height_max_mm'), 10, values)).toBe('Niedriger als eine Schicht (12 mm). Mindestens 12 mm eingeben.');
    expect(paramProblems(values).map((p) => p.label)).toEqual(['Modulhöhe höchstens']);
  });

  it('erlaubt, was der Ablauf kennt: 0 V Pumpe (Trockenlauf), 0 mm Verbinder, Druckplatz negativ', () => {
    const values = { ...DEFAULT_PARAMS, v_pump_v: 0, link_max_mm: 0, spot_x_mm: -200, tau_max_deg: 0 };
    expect(paramProblems(values)).toEqual([]);
  });
});
