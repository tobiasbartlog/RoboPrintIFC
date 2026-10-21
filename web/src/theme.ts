import { createTheme, type CSSVariablesResolver } from '@mantine/core';

/**
 * Theme und Farb-Tokens. Ziel: jeder Text erreicht WCAG AA (≥ 4,5 : 1) gegen seinen Grund, in hell und dunkel.
 *
 * - `primaryShade` 8 statt 6: Mantines Blau 6 erreicht auf Weiß nur 3,6 : 1, Blau 8 erreicht 5,0 : 1.
 * - `autoContrast` mit Schwelle 0,19: Gefüllte Flächen ab dieser Leuchtdichte bekommen schwarze statt weißer
 *   Schrift. So erreichen alle Mantine-Farben der Stufen 8 und 9 mindestens 4,5 : 1 (Grün 8 weiß nur 3,5 : 1,
 *   schwarz 6,1 : 1; Rot 8 bleibt weiß mit 4,5 : 1). Belegt in `theme.test.ts`.
 */
export const theme = createTheme({
  primaryColor: 'blue',
  primaryShade: { light: 8, dark: 8 },
  autoContrast: true,
  luminanceThreshold: 0.19,
  defaultRadius: 'md',
});

/**
 * Schriftfarbe (Variante `text`, `light`, `outline`) im Hellmodus je Farbe: Mantine-Stufe plus Schwarzanteil.
 * Mantines Grün, Gelb, Orange, Türkis und Limette haben keine Stufe, die als Schrift auf Weiß 4,5 : 1 erreicht.
 * Rot 9 allein reicht auf Weiß, als helles Badge auf leicht grauem Grund (Dock, Grau 0) aber nur 4,48 : 1.
 */
export const LIGHT_INK: Record<string, { shade: number; black: number }> = {
  green: { shade: 9, black: 0.2 },
  yellow: { shade: 9, black: 0.35 },
  orange: { shade: 9, black: 0.25 },
  red: { shade: 9, black: 0.1 },
  blue: { shade: 9, black: 0 },
  teal: { shade: 9, black: 0.2 },
  cyan: { shade: 9, black: 0 },
  lime: { shade: 9, black: 0.4 },
};

/** CSS-Wert einer Schriftfarbe aus `LIGHT_INK`, nur aus Theme-Variablen gemischt. */
export function inkValue(color: string, ink: { shade: number; black: number }): string {
  const base = `var(--mantine-color-${color}-${ink.shade})`;
  if (ink.black <= 0) return base;
  return `color-mix(in srgb, ${base} ${Math.round((1 - ink.black) * 100)}%, var(--mantine-color-black))`;
}

/**
 * Ersetzt die zu hellen Mantine-Vorgaben: „dimmed“ (Grau 6, 3,3 : 1) wird Grau 7 (8,2 : 1); im Dunkelmodus liegt
 * „dimmed“ (Dunkel 2, 4,0 : 1) zwischen Dunkel 1 und 2. Fehlerschrift dunkel Rot 4 statt Rot 8 (3,5 : 1).
 */
export const cssVariablesResolver: CSSVariablesResolver = () => {
  const light: Record<string, string> = {
    '--mantine-color-dimmed': 'var(--mantine-color-gray-7)',
    '--mantine-color-error': inkValue('red', LIGHT_INK.red!),
    // Grund des Wiedergabe-Docks: leicht abgesetzt von der 3D-Ansicht (Körperfarbe).
    '--app-dock-bg': 'var(--mantine-color-gray-0)',
  };
  for (const [color, ink] of Object.entries(LIGHT_INK)) {
    const value = inkValue(color, ink);
    light[`--mantine-color-${color}-text`] = value;
    light[`--mantine-color-${color}-light-color`] = value;
    light[`--mantine-color-${color}-outline`] = value;
  }
  return {
    variables: {},
    light,
    dark: {
      '--mantine-color-dimmed': 'color-mix(in srgb, var(--mantine-color-dark-1), var(--mantine-color-dark-2))',
      '--mantine-color-error': 'var(--mantine-color-red-4)',
      '--app-dock-bg': 'var(--mantine-color-dark-8)',
    },
  };
};
