import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import { actif, ecran, surveillerErreurs } from './aides';

/**
 * Tactile réel : chaque geste passe par Input.dispatchTouchEvent (protocole Chrome DevTools),
 * comme un doigt sur l'écran. Contrairement à dispatchEvent('pointerdown'), le navigateur fait
 * le test de visée lui-même : un voile, une bulle ou un effet posé par-dessus une cible
 * intercepterait le toucher et ferait échouer le parcours.
 */
class Doigt {
  touchers = 0;
  constructor(private readonly page: Page, private readonly cdp: CDPSession) {}

  static async sur(page: Page): Promise<Doigt> {
    const cdp = await page.context().newCDPSession(page);
    return new Doigt(page, cdp);
  }

  /** Centre visible de l'élément, après vérification que c'est bien lui (ou un enfant) qui reçoit le toucher. */
  private async viser(cible: Locator): Promise<{ x: number; y: number }> {
    const boite = await cible.boundingBox({ timeout: 5000 });
    if (!boite) throw new Error('cible invisible');
    const x = boite.x + boite.width / 2;
    const y = boite.y + boite.height / 2;
    const touche = await cible.evaluate((el, [px, py]) => {
      const dessus = document.elementFromPoint(px!, py!);
      return dessus === el || el.contains(dessus) ? null : (dessus?.outerHTML.slice(0, 120) ?? 'rien');
    }, [x, y]);
    if (touche !== null) throw new Error(`toucher intercepté par : ${touche}`);
    return { x, y };
  }

  async toucher(cible: Locator, maintien = 40): Promise<void> {
    const { x, y } = await this.viser(cible);
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, radiusX: 8, radiusY: 8, force: 1 }] });
    await this.page.waitForTimeout(maintien);
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    this.touchers++;
  }
}

async function zoomEtDefilement(page: Page): Promise<{ echelle: number; x: number; y: number }> {
  return page.evaluate(() => ({ echelle: window.visualViewport?.scale ?? 1, x: window.scrollX, y: window.scrollY }));
}

test('service complet au doigt (événements tactiles réels), du titre au résultat', async ({ page }) => {
  test.slow();
  const erreurs = surveillerErreurs(page);
  await page.goto('/?vitesse=3');
  // Les touchers produisent bien des pointeurs « touch » (et pas une souris simulée).
  await page.evaluate(() => {
    const w = window as unknown as { __types: Record<string, number> };
    w.__types = {};
    document.addEventListener('pointerdown', (e) => { w.__types[e.pointerType] = (w.__types[e.pointerType] ?? 0) + 1; }, true);
  });
  const doigt = await Doigt.sur(page);

  await doigt.toucher(page.locator('[data-jouer]'));
  await expect.poll(() => ecran(page)).toBe('jeu');
  const commencer = actif(page).locator('[data-commencer]');
  await expect(commencer).toBeVisible();
  // Attendre la fin du fondu d'entrée de la fiche (le toucher doit atterrir sur le bouton).
  await page.waitForTimeout(400);
  await doigt.toucher(commencer);
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  await expect(actif(page).locator('.tuto-ardoise')).toContainText('Bienvenue');

  const debut = Date.now();
  let interceptions = 0;
  while (Date.now() - debut < 240_000) {
    if (await page.evaluate(() => window.__kevbistro.finie())) break;
    const cible = await page.evaluate(() => window.__kevbistro.prochaineCible());
    if (cible) {
      try {
        await doigt.toucher(actif(page).locator(cible).first(), 30);
      } catch (e) {
        // Un effet passager (plat qui s'envole, bannière) peut couvrir la cible un instant :
        // on réessaie, mais une cible durablement couverte fait échouer le test.
        interceptions++;
        if (interceptions > 25) throw e;
      }
    }
    await page.waitForTimeout(50);
  }
  await expect.poll(() => ecran(page), { timeout: 20_000 }).toBe('resultat');
  const etoiles = Number(await actif(page).locator('[data-resultat]').getAttribute('data-resultat'));
  expect(etoiles).toBeGreaterThanOrEqual(1);
  expect(doigt.touchers).toBeGreaterThan(20);

  // Écran de résultat, boutique, puis carte, au doigt aussi.
  await page.waitForTimeout(400);
  await doigt.toucher(actif(page).locator('[data-boutique]'));
  await expect.poll(() => ecran(page)).toBe('boutique');
  await page.waitForTimeout(400);
  await doigt.toucher(actif(page).locator('[data-carte]'));
  await expect.poll(() => ecran(page)).toBe('carte');

  const types = await page.evaluate(() => (window as unknown as { __types: Record<string, number> }).__types);
  expect(types['touch'] ?? 0).toBeGreaterThan(20);
  expect(types['mouse'] ?? 0).toBe(0);
  // Des dizaines de touchers rapprochés n'ont ni zoomé ni fait défiler la page.
  expect(await zoomEtDefilement(page)).toEqual({ echelle: 1, x: 0, y: 0 });
  console.warn(`tactile : ${doigt.touchers} touchers, ${interceptions} cibles momentanément couvertes`);
  expect(interceptions).toBeLessThanOrEqual(25);
  expect(erreurs).toEqual([]);
});

test('double toucher rapide sur une cagette : deux actions, pas de zoom', async ({ page }) => {
  await page.goto('/?niveau=toit-3');
  const doigt = await Doigt.sur(page);
  await page.waitForTimeout(400);
  await doigt.toucher(actif(page).locator('[data-commencer]'));
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  await page.waitForTimeout(300);
  const steak = actif(page).locator('[data-source="src_steak"]');
  await doigt.toucher(steak, 20);
  await page.waitForTimeout(60);
  await doigt.toucher(steak, 20);
  // Deux steaks posés sur le grill : le second toucher n'a pas été mangé par un « double-tap zoom ».
  await expect(actif(page).locator('[data-emplacement^="grill:"] .emp-objet img')).toHaveCount(2);
  expect(await zoomEtDefilement(page)).toEqual({ echelle: 1, x: 0, y: 0 });
});

test('menu pause au doigt : le bouton pause, puis Reprendre, rendent la main au jeu', async ({ page }) => {
  await page.goto('/?niveau=toit-2');
  const doigt = await Doigt.sur(page);
  await page.waitForTimeout(400);
  await doigt.toucher(actif(page).locator('[data-commencer]'));
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  await page.waitForTimeout(300);
  await doigt.toucher(actif(page).locator('.hud .pause'));
  const reprendre = actif(page).locator('.voile:not(.fermee)').getByRole('button', { name: 'Reprendre' });
  await expect(reprendre).toBeVisible();
  await page.waitForTimeout(300);
  await doigt.toucher(reprendre);
  await expect(actif(page).locator('.voile:not(.fermee) .menu-pause')).toHaveCount(0);
  // Le tout premier toucher après la reprise compte (le voile qui s'efface ne l'intercepte pas).
  await doigt.toucher(actif(page).locator('[data-source="src_steak"]'));
  await expect(actif(page).locator('[data-emplacement^="grill:"] .emp-objet img')).toHaveCount(1);
});
