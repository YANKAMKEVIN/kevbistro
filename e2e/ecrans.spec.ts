import { expect, test, type Page } from '@playwright/test';
import { CLE_PRINCIPALE, sauvegardeNeuve, serialiser } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';

// Les crochets window.__kevbistro sont déclarés dans parcours.spec.ts.
const ecran = (page: Page): Promise<string> => page.evaluate(() => window.__kevbistro?.ecran() ?? '');
/** L'écran affiché (l'ancien reste 260 ms dans le DOM pendant son fondu de sortie). */
const actif = (page: Page) => page.locator('.ecran:not(.sortie)');
/** La fenêtre modale ouverte (une modale qui se ferme reste un instant dans le DOM). */
const menu = (page: Page) => actif(page).locator('.voile:not(.fermee)');

/** Démarre le jeu avec une sauvegarde donnée (écrite avant le chargement de la page). */
async function ouvrirAvec(page: Page, s: Sauvegarde | string, chemin = '/'): Promise<void> {
  const texte = typeof s === 'string' ? s : serialiser(s);
  await page.addInitScript(([cle, valeur]) => {
    if (!sessionStorage.getItem('__seme')) {
      localStorage.setItem(cle, valeur);
      sessionStorage.setItem('__seme', '1');
    }
  }, [CLE_PRINCIPALE, texte] as const);
  await page.goto(chemin);
}

function avancee(): Sauvegarde {
  return {
    ...sauvegardeNeuve(),
    pieces: 640,
    tutorielVu: true,
    niveaux: Object.fromEntries(['toit-1', 'toit-2', 'toit-3', 'toit-4', 'toit-5'].map((id) => [id, { etoiles: 2, meilleur: 100 }])),
  };
}

function surveillerErreurs(page: Page): string[] {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  return erreurs;
}

test('tous les écrans de menu, aller et retour', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee());
  await expect(page.locator('[data-jouer]')).toContainText(/Passer en cuisine.* · Service \d/);
  await expect(page.locator('.titre-stats')).toContainText('10');

  // Réglages depuis le titre, puis retour.
  await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
  await expect.poll(() => ecran(page)).toBe('reglages');
  await page.locator('[data-reglage="musique"]').click({ force: true });
  await expect(page.locator('[data-reglage="musique"]')).toHaveAttribute('aria-checked', 'false');
  await page.locator('[data-retour]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('titre');

  // Boutique depuis le titre : onglets, le Marché est ouvert, la Gare non.
  await actif(page).getByRole('button', { name: 'Boutique' }).click({ force: true });
  await expect.poll(() => ecran(page)).toBe('boutique');
  await expect(page.locator('[data-onglet="marche"]')).toBeEnabled();
  await expect(page.locator('[data-onglet="gare"]')).toBeDisabled();
  await page.locator('[data-onglet="marche"]').click({ force: true });
  await expect(page.locator('[data-acheter="marche_deco"]')).toBeVisible();
  await page.locator('[data-acheter="marche_deco"]').click({ force: true });
  await expect(page.locator('.ecran-boutique .souche .hud-valeur')).toHaveText('520');

  // Carte : le Marché est ouvert, la Gare verrouillée.
  await page.locator('[data-carte]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('carte');
  await expect(page.locator('[data-niveau="marche-1"]')).toBeEnabled();
  await expect(page.locator('[data-niveau="marche-2"]')).toBeDisabled();
  await expect(page.locator('[data-niveau="gare-1"]')).toBeDisabled();
  await page.locator('.ecran-carte .retour').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('titre');

  // Tout est resté sauvegardé après un rechargement.
  await page.reload();
  await expect(page.locator('[data-jouer]')).toBeVisible();
  const s = await page.evaluate(() => window.__kevbistro.sauvegarde());
  expect(s.pieces).toBe(520);
  expect(s.ameliorations['marche_deco']).toBe(1);
  expect((s as unknown as Sauvegarde).reglages.musique).toBe(false);
  expect(erreurs).toEqual([]);
});

test('menu pause : reprendre, recommencer, quitter', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee(), '/?vitesse=2');
  await page.locator('[data-ouvrir-carte]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('carte');
  await page.locator('[data-niveau="toit-3"]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('jeu');
  await expect(actif(page).locator('.intro-niveau')).toContainText('Soif de zinc');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);

  await actif(page).locator('.hud .pause').click({ force: true });
  await expect(actif(page).locator('.menu-pause')).toBeVisible();
  // Clics sans force dans la fenêtre : Playwright attend la fin de son animation d'ouverture (sinon,
  // sur une machine chargée, le clic visait la position d'avant et tombait entre deux boutons).
  await menu(page).getByRole('button', { name: 'Reprendre' }).click();
  await expect(menu(page).locator('.menu-pause')).toHaveCount(0);

  await actif(page).locator('.hud .pause').click({ force: true });
  await menu(page).getByRole('button', { name: 'Recommencer' }).click();
  await expect(actif(page).locator('.intro-niveau')).toBeVisible();
  await actif(page).locator('[data-commencer]').click({ force: true });

  await actif(page).locator('.hud .pause').click({ force: true });
  await menu(page).getByRole('button', { name: 'Quitter le service' }).click();
  await expect.poll(() => ecran(page)).toBe('carte');
  // Quitter ne compte pas comme une partie jouée.
  const s = (await page.evaluate(() => window.__kevbistro.sauvegarde())) as unknown as Sauvegarde;
  expect(s.stats.parties).toBe(0);
  expect(s.niveaux['toit-3']).toEqual({ etoiles: 2, meilleur: 100 });
  expect(erreurs).toEqual([]);
});

test('onglet caché : la partie se met en pause toute seule', async ({ page }) => {
  await ouvrirAvec(page, avancee(), '/?niveau=toit-2');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(actif(page).locator('.menu-pause')).toBeVisible();
});

test('sauvegarde corrompue au démarrage : le jeu s’ouvre sur une partie neuve', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, '{"somme":"deadbeef","donnees":"{\\"pieces\\":99999}"');
  await expect(page.locator('[data-jouer]')).toContainText('Premier service');
  const s = await page.evaluate(() => window.__kevbistro.sauvegarde());
  expect(s.pieces).toBe(0);
  expect(erreurs).toEqual([]);
});

test('stockage interdit (navigation privée stricte) : le jeu reste jouable', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.addInitScript(() => {
    const interdit = (): never => { throw new DOMException('Accès refusé', 'SecurityError'); };
    Storage.prototype.setItem = interdit;
    Storage.prototype.getItem = interdit;
  });
  await page.goto('/?vitesse=4');
  await page.locator('[data-jouer]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('jeu');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
  expect(erreurs).toEqual([]);
});

test('un ?niveau= inconnu ramène au titre', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto('/?niveau=lune-9');
  await expect.poll(() => ecran(page)).toBe('titre');
  expect(erreurs).toEqual([]);
});

test('mode démo : le bot joue un service entier sans toucher l’écran', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto('/?demo&niveau=toit-2&vitesse=8');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await expect.poll(() => ecran(page), { timeout: 120_000 }).toBe('resultat');
  await expect(page.locator('[data-resultat]')).toBeVisible();
  expect(Number(await page.locator('[data-resultat]').getAttribute('data-resultat'))).toBeGreaterThanOrEqual(1);
  expect(erreurs).toEqual([]);
});
