import { devices, expect, test, type Page } from '@playwright/test';
import { actif, avancee, ecran, ouvrirAvec, surveillerErreurs } from './aides';

// Ordinateur avec clavier (sans écran tactile) : tout le jeu doit se piloter sans souris.
const bureau = devices['Desktop Chrome'];
test.use({ userAgent: bureau.userAgent, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false });

/** Description courte de l'élément qui a le focus clavier. */
const focus = (page: Page): Promise<string> => page.evaluate(() => {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return 'body';
  const d = a.dataset;
  return d['niveau'] ?? d['source'] ?? d['emplacement'] ?? (d['assiette'] !== undefined ? `assiette ${d['assiette']}` : undefined)
    ?? a.getAttribute('aria-label') ?? (a.querySelector('.ticket-verbe') ?? a).textContent?.trim() ?? a.tagName;
});
const dansLaFenetre = (page: Page): Promise<boolean> => page.evaluate(() => !!document.activeElement?.closest('.voile:not(.fermee) [role="dialog"]'));
const pauseOuverte = (page: Page) => actif(page).locator('.voile:not(.fermee) .menu-pause');

test('au clavier seul : du titre au service, pause par Échap ou P, quitter, retour', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee());
  await expect(page.locator('[data-jouer]')).toBeVisible();
  // Au chargement, aucun anneau imposé ; le premier Tab va sur le bouton principal.
  expect(await focus(page)).toBe('body');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-jouer]')).toBeFocused();
  // Le bouton discret « Carte » suit le bouton principal.
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-ouvrir-carte]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => ecran(page)).toBe('carte');
  // La carte s'ouvre sur le service conseillé (le premier non fait) : Entrée le lance.
  await expect.poll(() => focus(page)).toBe('marche-1');
  await page.keyboard.press('Enter');
  await expect.poll(() => ecran(page)).toBe('jeu');

  // Fiche du service : le focus est sur « C'est parti ! » et Tab ne sort jamais de la fenêtre.
  await expect(actif(page).locator('[data-commencer]')).toBeFocused();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await dansLaFenetre(page), `Tab n°${i + 1}`).toBe(true);
  }
  await page.keyboard.press('Shift+Tab');
  expect(await dansLaFenetre(page)).toBe(true);
  // Échap sur la fiche ne lance rien et ne ferme rien.
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.__kevbistro.enCours())).toBe(false);
  await actif(page).locator('[data-commencer]').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  // La main se pose sur la première cagette.
  await expect(actif(page).locator('[data-source]').first()).toBeFocused();

  // Échap : pause, focus sur Reprendre ; Échap encore : reprise, focus rendu à la cagette.
  await page.keyboard.press('Escape');
  await expect(pauseOuverte(page)).toBeVisible();
  await expect(actif(page).locator('[data-reprendre]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(pauseOuverte(page)).toHaveCount(0);
  await expect(actif(page).locator('[data-source]').first()).toBeFocused();

  // P met aussi en pause ; Tab tourne dans les trois boutons du menu.
  await page.keyboard.press('p');
  await expect(pauseOuverte(page)).toBeVisible();
  const vus = new Set<string>();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    expect(await dansLaFenetre(page)).toBe(true);
    vus.add(await focus(page));
  }
  expect([...vus].sort()).toEqual(['Quitter le service', 'Recommencer', 'Reprendre']);
  // « Quitter le service » au clavier : retour sur la carte, focus sur ce service.
  for (let i = 0; i < 3 && (await focus(page)) !== 'Quitter le service'; i++) await page.keyboard.press('Tab');
  expect(await focus(page)).toBe('Quitter le service');
  await page.keyboard.press('Enter');
  await expect.poll(() => ecran(page)).toBe('carte');
  await expect.poll(() => focus(page)).toBe('marche-1');

  // Échap remonte : carte → titre.
  await page.keyboard.press('Escape');
  await expect.poll(() => ecran(page)).toBe('titre');
  expect(erreurs).toEqual([]);
});

test('pause au clavier : le temps est vraiment gelé, et Échap maintenu ne fait pas clignoter le menu', async ({ page }) => {
  await ouvrirAvec(page, avancee(), '/?niveau=toit-2&vitesse=4');
  await expect(actif(page).locator('[data-commencer]')).toBeVisible();
  await page.keyboard.press('Tab'); // la fiche s'est ouverte sans clavier : le premier Tab y entre
  await expect(actif(page).locator('[data-commencer]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  await page.waitForTimeout(500);
  await page.keyboard.down('Escape');
  await expect(pauseOuverte(page)).toBeVisible();
  // Touche maintenue : les répétitions ne referment pas la pause.
  for (let i = 0; i < 5; i++) await page.keyboard.down('Escape');
  await page.keyboard.up('Escape');
  await expect(pauseOuverte(page)).toBeVisible();
  const restants = async (): Promise<string> => (await actif(page).locator('.souche-clients .hud-valeur').textContent()) ?? '';
  const pieces = async (): Promise<string> => (await actif(page).locator('.souche-pieces .hud-valeur').textContent()) ?? '';
  const avant = [await restants(), await pieces()];
  await page.waitForTimeout(1500);
  expect([await restants(), await pieces()]).toEqual(avant);
  // En pause, les touches d'action ne jouent rien (Entrée sur Reprendre reprend).
  await page.keyboard.press('Enter');
  await expect(pauseOuverte(page)).toHaveCount(0);
});

test('un service entier joué au clavier (focus + Entrée sur chaque poste), jusqu’au service suivant', async ({ page }) => {
  test.slow();
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee(), '/?niveau=toit-1&vitesse=3');
  await expect(actif(page).locator('[data-commencer]')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(actif(page).locator('[data-commencer]')).toBeFocused();
  await page.keyboard.press('Enter');
  const debut = Date.now();
  let actions = 0;
  while (Date.now() - debut < 200_000) {
    if (await page.evaluate(() => window.__kevbistro.finie())) break;
    const cible = await page.evaluate(() => window.__kevbistro.prochaineCible());
    if (cible) {
      await page.locator(cible).first().focus();
      await page.keyboard.press(actions % 2 ? 'Enter' : ' ');
      actions++;
    }
    await page.waitForTimeout(60);
  }
  await expect.poll(() => ecran(page), { timeout: 20_000 }).toBe('resultat');
  expect(Number(await page.locator('[data-resultat]').getAttribute('data-resultat'))).toBeGreaterThanOrEqual(1);
  expect(actions).toBeGreaterThan(10);
  // Résultat : le focus est sur « Suivant », Entrée enchaîne.
  await expect(actif(page).locator('[data-suivant]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => ecran(page)).toBe('jeu');
  await expect(actif(page).locator('[data-commencer]')).toBeFocused();
  expect(erreurs).toEqual([]);
});

test('focus visible : un anneau net sur les postes de cuisine et les boutons ronds', async ({ page }) => {
  await ouvrirAvec(page, avancee(), '/?niveau=toit-2');
  await expect(actif(page).locator('[data-commencer]')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(actif(page).locator('[data-commencer]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  for (const sel of ['[data-source]', '[data-emplacement]', '[data-assiette]', '[data-coupdefeu]', '.btn-ardoisine.pause']) {
    const el = actif(page).locator(sel).first();
    await el.focus();
    await page.keyboard.press('Shift'); // signale une navigation clavier (:focus-visible)
    const contour = await el.evaluate((e) => ({ w: getComputedStyle(e).outlineWidth, s: getComputedStyle(e).outlineStyle }));
    expect(contour, sel).toEqual({ w: '5px', s: 'solid' });
  }
});

test('réglages au clavier : interrupteurs à la barre d’espace, Échap pour revenir', async ({ page }) => {
  await ouvrirAvec(page, avancee());
  await page.locator('[data-jouer]').focus();
  // Après le bouton principal : Carte, Boutique, puis Réglages.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(actif(page).getByRole('button', { name: 'Réglages' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => ecran(page)).toBe('reglages');
  const musique = actif(page).locator('[data-reglage="musique"]');
  await expect(musique).toBeFocused();
  await page.keyboard.press(' ');
  await expect(musique).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');
  await expect.poll(() => ecran(page)).toBe('titre');
  expect((await page.evaluate(() => window.__kevbistro.sauvegarde() as unknown as { reglages: { musique: boolean } })).reglages.musique).toBe(false);
});

test('au doigt : aucun anneau de focus imposé au chargement ni à l’ouverture d’une fenêtre', async ({ page }) => {
  await ouvrirAvec(page, avancee(), '/?niveau=toit-2');
  await expect(actif(page).locator('[data-commencer]')).toBeVisible();
  await page.waitForTimeout(300);
  expect(await focus(page)).toBe('body');
  await actif(page).locator('[data-commencer]').click();
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  await actif(page).locator('.btn-ardoisine.pause').click();
  await expect(pauseOuverte(page)).toBeVisible();
  await page.waitForTimeout(300);
  const anneau = await page.evaluate(() => !!document.querySelector(':focus-visible'));
  expect(anneau).toBe(false);
});
