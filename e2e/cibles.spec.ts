import { expect, test } from '@playwright/test';
import { actif, avancee, ecran, ouvrirAvec } from './aides';
import { CUISINE_MIN, tropPetites } from './mesures';

/**
 * Pixel 7, puis les petits téléphones encore courants : la scène 720 × 1400 y est plus réduite
 * (0,5 à 360 px de large, 0,46 à 360 × 640), les zones de toucher grandissent d'autant (--cible).
 */
const FORMATS: ReadonlyArray<readonly [string, { width: number; height: number } | null]> = [
  ['Pixel 7', null],
  ['Android 360 × 800', { width: 360, height: 800 }],
  ['iPhone SE 375 × 667', { width: 375, height: 667 }],
  ['petit Android 360 × 640', { width: 360, height: 640 }],
];

for (const [nom, taille] of FORMATS) {
  test(`toutes les cibles au doigt font au moins 48 px CSS, 44 pour les cases de la cuisine (${nom})`, async ({ page }) => {
    if (taille) await page.setViewportSize(taille);
    await ouvrirAvec(page, avancee());
    await expect(actif(page).locator('[data-jouer]')).toBeVisible();
    await page.waitForTimeout(400);
    const fautes: Record<string, string[]> = {};
    const relever = async (quoi: string, sel = 'button:not([disabled]), [role="button"]', min = 48): Promise<void> => {
      await page.waitForTimeout(400); // fin du fondu d'entrée
      fautes[quoi] = await tropPetites(page, sel, min);
    };
    await relever('titre');
    await actif(page).locator('[data-ouvrir-carte]').click({ force: true });
    await expect.poll(() => ecran(page)).toBe('carte');
    await relever('carte');
    await actif(page).locator('[data-boutique]').click({ force: true });
    await expect.poll(() => ecran(page)).toBe('boutique');
    await relever('boutique');
    await actif(page).locator('[data-retour]').click({ force: true });
    await expect.poll(() => ecran(page)).toBe('carte');
    await page.goto('/?niveau=marche-3');
    await relever('fiche du service');
    await actif(page).locator('[data-commencer]').click({ force: true });
    await relever('cuisine', '[role="button"]', CUISINE_MIN);
    await relever('pause du HUD', '.hud button');
    await actif(page).locator('.btn-ardoisine.pause').click({ force: true });
    await relever('pause', '.voile:not(.fermee) button');
    // Un service court joué par le bot (temps accéléré) pour atteindre l'écran de résultat.
    await page.goto('/?niveau=toit-1&vitesse=16');
    await actif(page).locator('[data-commencer]').click({ force: true });
    await expect.poll(async () => {
      const cible = await page.evaluate(() => window.__kevbistro.prochaineCible());
      if (cible) await page.locator(cible).first().dispatchEvent('pointerdown', { button: 0 });
      return ecran(page);
    }, { timeout: 120_000, intervals: [60] }).toBe('resultat');
    await page.waitForTimeout(1600); // étoiles et compteur de pièces
    await relever('résultat');
    await page.goto('/');
    await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
    await expect.poll(() => ecran(page)).toBe('reglages');
    await relever('réglages');
    expect(fautes).toEqual({ titre: [], carte: [], boutique: [], 'fiche du service': [], cuisine: [], 'pause du HUD': [], pause: [], 'résultat': [], 'réglages': [] });
  });
}

test('sauvegarde mise de côté : le bouton Réglages garde sa pastille « ! » et sa grande zone de toucher', async ({ page }) => {
  await ouvrirAvec(page, '{abime');
  const alerte = actif(page).locator('[data-alerte-recup]');
  await expect(alerte.locator('.badge-alerte')).toHaveText('!');
  await page.waitForTimeout(400);
  expect(await tropPetites(page, '[data-alerte-recup]')).toEqual([]);
});

test('réglages : toucher le bord d’une ligne bascule son interrupteur, jamais celui du voisin', async ({ page }) => {
  await ouvrirAvec(page, avancee());
  await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
  await expect.poll(() => ecran(page)).toBe('reglages');
  await page.waitForTimeout(400);
  const ligne = actif(page).locator('.reglage').filter({ has: page.locator('[data-reglage="sons"]') });
  const r = (await ligne.boundingBox())!;
  // 5 px au-dessus puis au-dessous de la ligne « Bruitages », côté libellé.
  await page.touchscreen.tap(r.x + 40, r.y - 5);
  await expect(actif(page).locator('[data-reglage="sons"]')).toHaveAttribute('aria-checked', 'false');
  await page.touchscreen.tap(r.x + 40, r.y + r.height + 5);
  await expect(actif(page).locator('[data-reglage="sons"]')).toHaveAttribute('aria-checked', 'true');
  await expect(actif(page).locator('[data-reglage="musique"]')).toHaveAttribute('aria-checked', 'true');
  await expect(actif(page).locator('[data-reglage="vibrations"]')).toHaveAttribute('aria-checked', 'true');
});
