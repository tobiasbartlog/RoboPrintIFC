import { DEFAULT_THEME, luminance } from '@mantine/core';
import { cssVariablesResolver, LIGHT_INK, theme } from './theme';

/**
 * Kontrast nach WCAG 2.x (relative Leuchtdichte wie Mantines `luminance`): Text braucht ≥ 4,5 : 1.
 * Gerechnet wird mit Mantines Standardpalette, so wie der Browser die Theme-Variablen auflöst.
 */
const C = DEFAULT_THEME.colors;
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
/** #rgb oder #rrggbb → [r, g, b] */
const rgb = (hex: string) => {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, (c) => c + c) : hex;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const hex = (v: number[]) => `#${v.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
/** `color-mix(in srgb, a p, b)` bzw. Deckkraft p über b. */
const mix = (a: string, b: string, p: number) => hex(rgb(a).map((c, i) => c * p + rgb(b)[i]! * (1 - p)));
const WHITE = DEFAULT_THEME.white;
const BLACK = DEFAULT_THEME.black;
const AA = 4.5;

describe('Theme-Kontrast', () => {
  it('Primärfarbe: Stufe 8, weiße Schrift erreicht AA', () => {
    expect(theme.primaryShade).toEqual({ light: 8, dark: 8 });
    expect(ratio(WHITE, C.blue[8])).toBeGreaterThanOrEqual(AA);
  });

  it('gefüllte Flächen (Stufe 8 und 9) mit autoContrast: Schrift erreicht AA', () => {
    expect(theme.autoContrast).toBe(true);
    const threshold = theme.luminanceThreshold!;
    for (const [name, shades] of Object.entries(C)) {
      for (const s of [8, 9]) {
        const bg = shades[s]!;
        const text = luminance(bg) > threshold ? BLACK : WHITE;
        expect(ratio(text, bg), `${name}.${s}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('Schriftfarben im Hellmodus: auf Weiß und auf der hellen Variante (10 % der Stufe 8)', () => {
    for (const [name, ink] of Object.entries(LIGHT_INK)) {
      const value = mix(C[name]![ink.shade]!, BLACK, 1 - ink.black);
      expect(ratio(value, WHITE), name).toBeGreaterThanOrEqual(AA);
      expect(ratio(value, mix(C[name]![8]!, WHITE, 0.1)), `${name} auf light`).toBeGreaterThanOrEqual(AA);
    }
  });

  it('helle Badges auf getöntem Grund: Dock (Grau 0) und gewählte Tabellenzeile (5 % Primär)', () => {
    const row = mix(C.blue[8], WHITE, 0.05);
    for (const ground of [C.gray[0], row]) {
      for (const [name, ink] of Object.entries(LIGHT_INK)) {
        const value = mix(C[name]![ink.shade]!, BLACK, 1 - ink.black);
        expect(ratio(value, mix(C[name]![8]!, ground, 0.1)), `${name} auf light über ${ground}`).toBeGreaterThanOrEqual(AA);
      }
      // Links (Anker in Primär 8) auf demselben Grund
      expect(ratio(C.blue[8], ground), `Link auf ${ground}`).toBeGreaterThanOrEqual(AA);
    }
  });

  it('übrige Farben der Stufe 8 sind als Schrift im Hellmodus schon AA', () => {
    for (const name of Object.keys(C).filter((n) => !(n in LIGHT_INK) && n !== 'dark' && n !== 'gray')) {
      expect(ratio(C[name]![8]!, WHITE), name).toBeGreaterThanOrEqual(AA);
    }
  });

  it('„dimmed“ erreicht AA in hell (Grau 7) und dunkel (zwischen Dunkel 1 und 2)', () => {
    const vars = cssVariablesResolver(theme as never);
    expect(vars.light['--mantine-color-dimmed']).toBe('var(--mantine-color-gray-7)');
    expect(ratio(C.gray[7], WHITE)).toBeGreaterThanOrEqual(AA);
    expect(ratio(C.gray[7], C.gray[0])).toBeGreaterThanOrEqual(AA);
    const darkDimmed = mix(C.dark[1], C.dark[2], 0.5);
    expect(vars.dark['--mantine-color-dimmed']).toContain('dark-1');
    for (const bg of [C.dark[7], C.dark[6]]) expect(ratio(darkDimmed, bg)).toBeGreaterThanOrEqual(AA);
    expect(ratio(C.red[4], C.dark[7])).toBeGreaterThanOrEqual(AA);
  });

  it('Grund des Wiedergabe-Docks: Text und „dimmed“ bleiben AA (hell Grau 0, dunkel Dunkel 8)', () => {
    const vars = cssVariablesResolver(theme as never);
    expect(vars.light['--app-dock-bg']).toBe('var(--mantine-color-gray-0)');
    expect(vars.dark['--app-dock-bg']).toBe('var(--mantine-color-dark-8)');
    expect(ratio(C.gray[7], C.gray[0])).toBeGreaterThanOrEqual(AA);
    expect(ratio(mix(C.dark[1], C.dark[2], 0.5), C.dark[8])).toBeGreaterThanOrEqual(AA);
    expect(ratio(C.dark[0], C.dark[8])).toBeGreaterThanOrEqual(AA);
  });

  it('Variablen enthalten keine festen Farbwerte, nur Theme-Variablen', () => {
    const vars = cssVariablesResolver(theme as never);
    for (const v of [...Object.values(vars.light), ...Object.values(vars.dark)]) expect(v).not.toMatch(/#|rgb\(/);
    expect(vars.light['--mantine-color-green-text']).toBe('color-mix(in srgb, var(--mantine-color-green-9) 80%, var(--mantine-color-black))');
  });
});
