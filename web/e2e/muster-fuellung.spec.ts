import { expect, test } from '@playwright/test';

/**
 * Ausfüllung im Musterersteller gegen den echten Kern: Rautenkette 600 × 200 mit Feldlänge 200
 * (Bild des Nutzers vom 21.10.), Wandberührung einschalten, ein anderer Regler bleibt frei, dann
 * Ziel-Füllgrad suchen. Geprüft wird, was die Infokacheln aus dem Kern zeigen.
 */
const shot = (name: string) => `e2e/screenshots/${name}.png`;

test('Ausfüllung: Wandberührung halten und Ziel-Füllgrad suchen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByTestId('view-pattern').click();
  await expect(page.getByTestId('pattern-svg')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('pattern-select').click();
  await page.getByRole('option', { name: 'Fugenwand (Sollbruchstellen)', exact: true }).click();
  const field = page.getByTestId('pat-param-field_length_mm-input');
  await field.fill('200');
  await field.blur();

  // Ohne Wandberührung: Spalt an den Enden (F/4 + δ/2 − w/2 − w = 19,5 mm)
  const wall = page.getByTestId('pat-stat-wall');
  await expect(wall).toContainText('Spalt 19,5 mm');
  await expect(page.getByTestId('pat-stat-fill')).toContainText('%');

  const toggle = page.getByTestId('pattern-wall-contact');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(wall).toContainText('berührt');
  await expect(page.getByTestId('pat-stat-rules')).toContainText('eingehalten');
  await expect(page.getByTestId('pattern-busy')).toHaveCount(0);
  await page.screenshot({ path: shot('muster-wandberuehrung') });

  // Ein anderer Regler verstellt: Die Berührung bleibt
  const node = page.getByTestId('pat-param-node_length_mm-input');
  await node.scrollIntoViewIfNeeded();
  await node.fill('10');
  await node.blur();
  await expect(page.getByTestId('pattern-busy')).toHaveCount(0);
  await expect(wall).toContainText('berührt');

  // Ziel-Füllgrad: Der Kern sucht, übernimmt die Werte, die Kachel zeigt das Ergebnis
  const target = page.getByTestId('pattern-fill-target');
  await target.scrollIntoViewIfNeeded();
  await target.fill('72');
  await page.getByTestId('pattern-fill-solve').click();
  const result = page.getByTestId('pattern-fill-result');
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('pattern-busy')).toHaveCount(0);
  await expect(wall).toContainText('berührt');
  const reached = await result.getAttribute('data-reached');
  if (reached === 'true') await expect(page.getByTestId('pat-stat-fill')).toContainText(/7[12],\d %|72 %/);
  else await expect(result).toContainText('nicht erreichbar');
  await page.screenshot({ path: shot('muster-fuellgrad') });
});
