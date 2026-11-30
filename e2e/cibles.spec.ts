import { expect, test, type Page } from '@playwright/test';
import { actif, avancee, ecran, ouvrirAvec } from './aides';

/**
 * Cibles au doigt (Pixel 7) : pour chaque bouton visible, on mesure la zone réellement touchable
 * en balayant depuis son centre avec elementFromPoint (le navigateur fait le test de visée, donc
 * une zone agrandie par ::before compte, et un voisin qui recouvre la cible la réduit).
 */
async function tropPetites(page: Page, selecteur: string): Promise<string[]> {
  return actif(page).locator(selecteur).evaluateAll((els) => {
    const MIN = 44;
    const touche = (e: Element, x: number, y: number): boolean => {
      const t = document.elementFromPoint(x, y);
      if (!t) return false;
      if (t === e || e.contains(t)) return true;
      // Un contrôle dans un <label> : toucher le libellé l'active aussi.
      const libelle = e.closest('label');
      return !!libelle && libelle.contains(t) && !t.closest('button, [role="button"]');
    };
    const etendue = (e: Element, cx: number, cy: number, dx: number, dy: number): number => {
      let n = 0;
      while (n < 80 && touche(e, cx + dx * (n + 1), cy + dy * (n + 1))) n++;
      return n;
    };
    const fautes: string[] = [];
    for (const e of els) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (!touche(e, cx, cy)) continue; // recouverte (fenêtre, voile) : hors sujet ici
      const h = 1 + etendue(e, cx, cy, 0, -1) + etendue(e, cx, cy, 0, 1);
      const l = 1 + etendue(e, cx, cy, -1, 0) + etendue(e, cx, cy, 1, 0);
      if (h < MIN || l < MIN) fautes.push(`${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)} : ${l}×${h}`);
    }
    return fautes;
  });
}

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
  test(`toutes les cibles au doigt font au moins 44 px CSS (${nom})`, async ({ page }) => {
    if (taille) await page.setViewportSize(taille);
    await ouvrirAvec(page, avancee());
    await expect(actif(page).locator('[data-jouer]')).toBeVisible();
    await page.waitForTimeout(400);
    const fautes: Record<string, string[]> = {};
    const relever = async (quoi: string, sel = 'button:not([disabled]), [role="button"]'): Promise<void> => {
      await page.waitForTimeout(400); // fin du fondu d'entrée
      fautes[quoi] = await tropPetites(page, sel);
    };
    await relever('titre');
    await actif(page).locator('[data-jouer]').click({ force: true });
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
    await relever('cuisine');
    await actif(page).locator('.btn-rond.pause').click({ force: true });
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
    expect(fautes).toEqual({ titre: [], carte: [], boutique: [], 'fiche du service': [], cuisine: [], pause: [], 'résultat': [], 'réglages': [] });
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
