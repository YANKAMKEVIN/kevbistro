import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __kevbistro: {
      ecran(): string;
      sauvegarde(): { pieces: number; niveaux: Record<string, { etoiles: number }>; ameliorations: Record<string, number> };
      enCours(): boolean;
      finie(): boolean;
      prochaineCible(): string | null;
    };
  }
}

const ecran = (page: Page): Promise<string> => page.evaluate(() => window.__kevbistro.ecran());

/** Joue un service entier en cliquant vraiment sur les éléments de l'interface. */
async function jouerService(page: Page, commencer = true): Promise<void> {
  if (commencer) await page.locator('[data-commencer]').click({ force: true });
  const debut = Date.now();
  while (Date.now() - debut < 240_000) {
    if (await page.evaluate(() => window.__kevbistro.finie())) break;
    const cible = await page.evaluate(() => window.__kevbistro.prochaineCible());
    if (cible) {
      await page.locator(cible).first().dispatchEvent('pointerdown', { button: 0 });
    }
    await page.waitForTimeout(60);
  }
  await expect.poll(() => ecran(page), { timeout: 20_000 }).toBe('resultat');
}

test('premier lancement : tutoriel, résultat, boutique et carte', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/?vitesse=3');
  await expect(page.locator('[data-jouer]')).toBeVisible();
  await page.locator('[data-jouer]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('jeu');
  await page.locator('[data-commencer]').click({ force: true });
  await expect(page.locator('.tuto-ardoise')).toContainText('Bienvenue');
  await jouerService(page, false);
  await expect(page.locator('[data-resultat]')).toBeVisible();
  const s = await page.evaluate(() => window.__kevbistro.sauvegarde());
  expect(s.niveaux['toit-1']?.etoiles ?? 0).toBeGreaterThanOrEqual(1);
  expect(s.pieces).toBeGreaterThan(0);

  // La sauvegarde survit au rechargement.
  await page.reload();
  await expect(page.locator('[data-jouer]')).toContainText(/Passer en cuisine.* · Service \d/);

  // La carte reste à un toucher, par son bouton discret.
  await page.locator('[data-ouvrir-carte]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('carte');
  await expect(page.locator('[data-niveau="toit-2"]')).toBeEnabled();
  await expect(page.locator('[data-niveau="toit-3"]')).toBeDisabled();
  await page.locator('[data-boutique]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('boutique');
  await page.locator('[data-acheter="toit_grill_vite"]').click({ force: true });
  const apres = await page.evaluate(() => window.__kevbistro.sauvegarde());
  expect(apres.ameliorations['toit_grill_vite']).toBe(1);
  expect(erreurs).toEqual([]);
});

test('campagne complète : les 15 services joués au doigt dans le navigateur', async ({ page }) => {
  test.slow();
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/?vitesse=6');
  await page.locator('[data-jouer]').click({ force: true });
  for (let i = 0; i < 15; i++) {
    await expect.poll(() => ecran(page)).toBe('jeu');
    await jouerService(page);
    const etoiles = Number(await page.locator('[data-resultat]').getAttribute('data-resultat'));
    expect(etoiles, `service ${i + 1}`).toBeGreaterThanOrEqual(1);
    if (i === 14) break;
    const suivant = page.locator('[data-suivant]');
    if (await suivant.count()) await suivant.click({ force: true });
    else {
      await page.locator('[data-carte]').click({ force: true });
      await page.locator('.etape.ouverte:not(.faite)').first().click({ force: true });
    }
  }
  const s = await page.evaluate(() => window.__kevbistro.sauvegarde());
  expect(Object.keys(s.niveaux)).toHaveLength(15);
  expect(erreurs).toEqual([]);
});
