// Grille tirée du top 10 mobile, mesurée sur un téléphone debout : un seul gros bouton sous le pouce,
// deux touchers avant de jouer, premier geste guidé par la main fantôme en moins de 10 s, textes lisibles,
// cibles d'au moins 48 px (44 pour les cases de la cuisine), bilan qui arrive en file et échec relancé en un toucher.
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { TITRES_VICTOIRE } from '../src/core/praise/praise';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import { actif, ecran, ouvrirAvec, surveillerErreurs } from './aides';
import { CIBLES, CUISINE_MIN, textesPeuLisibles, tropPetites } from './mesures';

const FORMATS = [
  { nom: 'grand téléphone 412 × 915', width: 412, height: 915 },
  { nom: 'petit téléphone 360 × 640', width: 360, height: 640 },
] as const;

const sauvegarde = (page: Page): Promise<Sauvegarde> => page.evaluate(() => window.__kevbistro.sauvegarde() as unknown as Sauvegarde);

/** Un vrai toucher (protocole DevTools) : le navigateur fait lui-même le test de visée. */
async function toucher(page: Page, cdp: CDPSession, x: number, y: number): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, radiusX: 8, radiusY: 8, force: 1 }] });
  await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function toucherCentre(page: Page, cdp: CDPSession, selecteur: string): Promise<void> {
  const b = (await actif(page).locator(selecteur).first().boundingBox())!;
  await toucher(page, cdp, b.x + b.width / 2, b.y + b.height / 2);
}

/** Boîte du bouton principal, et position de son centre dans la hauteur de l'écran. */
async function boutonPrincipal(page: Page, selecteur: string): Promise<{ largeur: number; hauteur: number; centre: number }> {
  const b = (await actif(page).locator(selecteur).boundingBox())!;
  return { largeur: b.width, hauteur: b.height, centre: (b.y + b.height / 2) / page.viewportSize()!.height };
}

/** État de la main fantôme : visible ou non, et le point de la scène qu'elle désigne (centre du halo). */
async function main(page: Page): Promise<{ visible: boolean; x: number; y: number }> {
  return actif(page).evaluate((racine) => {
    const m = racine.querySelector('.guide-main');
    const halo = racine.querySelector('.guide-halo');
    if (!m || !halo) return { visible: false, x: 0, y: 0 };
    const r = halo.getBoundingClientRect();
    return { visible: !m.classList.contains('cache') && Number(getComputedStyle(m).opacity) > 0.9, x: r.left, y: r.top };
  });
}

/** Attend que la main soit posée (visible, déplacement terminé) et renvoie le point désigné. */
async function mainPosee(page: Page, delai = 20_000): Promise<{ x: number; y: number }> {
  const fin = Date.now() + delai;
  let avant = await main(page);
  while (Date.now() < fin) {
    await page.waitForTimeout(120);
    const apres = await main(page);
    if (apres.visible && avant.visible && Math.abs(apres.x - avant.x) < 0.5 && Math.abs(apres.y - avant.y) < 0.5) return apres;
    avant = apres;
  }
  throw new Error('la main fantôme ne s’est jamais posée');
}

for (const format of FORMATS) {
  test(`grille : accueil, deux touchers, premier geste guidé (${format.nom})`, async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.setViewportSize(format);
    const cdp = await page.context().newCDPSession(page);
    const t0 = Date.now();
    await page.goto('/');
    await expect(actif(page).locator('[data-jouer]')).toBeVisible();
    await page.waitForTimeout(400); // fin du fondu d'entrée de l'écran

    // Accueil : un seul gros bouton d'action, au moins 240 × 52 px, centré entre 72 et 79 % de la hauteur.
    const b = await boutonPrincipal(page, '[data-jouer]');
    expect(b.largeur, 'largeur du bouton principal').toBeGreaterThanOrEqual(240);
    expect(b.hauteur, 'hauteur du bouton principal').toBeGreaterThanOrEqual(52);
    expect(b.centre, 'centre du bouton principal').toBeGreaterThanOrEqual(0.72);
    expect(b.centre, 'centre du bouton principal').toBeLessThanOrEqual(0.79);
    await expect(actif(page).locator('.btn-ticket')).toHaveCount(1);
    await expect(actif(page).locator('button:not(.btn-ticket):not(.btn-craie)')).toHaveCount(0);
    expect(await textesPeuLisibles(page), 'textes de l’accueil').toEqual([]);
    expect(await tropPetites(page, CIBLES), 'cibles de l’accueil').toEqual([]);

    // Deux touchers avant de jouer : le ticket « Passer en cuisine », puis « Ouvrir le service ».
    let touchers = 0;
    await toucherCentre(page, cdp, '[data-jouer]');
    touchers++;
    await expect.poll(() => ecran(page)).toBe('jeu');
    await expect(actif(page).locator('[data-commencer]')).toBeVisible();
    await page.waitForTimeout(400); // la fiche finit de s'ouvrir : le toucher doit atterrir sur le bouton
    expect(await textesPeuLisibles(page), 'textes de la fiche du service').toEqual([]);
    await toucherCentre(page, cdp, '[data-commencer]');
    touchers++;
    await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
    expect(touchers).toBeLessThanOrEqual(2);

    // La main fantôme désigne le pain : cible éclairée, reste assombri, et rien ne vole les touchers.
    const pose = await mainPosee(page);
    const pain = (await actif(page).locator('[data-source="src_pain"]').boundingBox())!;
    expect(Math.abs(pose.x - (pain.x + pain.width / 2)), 'main centrée sur le pain (x)').toBeLessThan(2);
    expect(Math.abs(pose.y - (pain.y + pain.height / 2)), 'main centrée sur le pain (y)').toBeLessThan(2);
    const guide = await actif(page).evaluate((racine) => {
      const m = racine.querySelector('.guide-main')!;
      const halo = racine.querySelector('.guide-halo')!;
      const dessin = m.querySelector('svg')!.getBoundingClientRect();
      const sous = document.elementFromPoint(dessin.left + dessin.width / 2, dessin.top + dessin.height / 2);
      return {
        svg: m.querySelector('svg') instanceof SVGSVGElement,
        pointeurs: [getComputedStyle(m).pointerEvents, getComputedStyle(halo).pointerEvents],
        voile: getComputedStyle(halo, '::before').boxShadow,
        traverse: !!sous && !sous.closest('.guide-main, .guide-halo'),
        taille: [dessin.width, dessin.height],
      };
    });
    expect(guide.svg).toBe(true);
    expect(guide.pointeurs).toEqual(['none', 'none']);
    expect(guide.voile, 'le reste de la scène est assombri autour de la cible').toContain('rgba(27, 27, 27, 0.6)');
    expect(guide.traverse, 'un toucher sur la main passe au travers').toBe(true);
    expect(Math.min(...guide.taille), 'main assez grande pour être vue').toBeGreaterThanOrEqual(44);
    await expect(actif(page).locator('.tuto-ardoise')).toContainText('Touche le pain');
    expect(await textesPeuLisibles(page), 'textes de la cuisine').toEqual([]);
    expect(await tropPetites(page, CIBLES, CUISINE_MIN), 'cibles de la cuisine').toEqual([]);

    // Premier geste, là où la main le montre (à travers elle) : le pain se pose, en moins de 10 s.
    await toucher(page, cdp, pose.x, pose.y);
    await expect(actif(page).locator('.assiette.pleine')).toHaveCount(1);
    const premierGeste = Date.now() - t0;
    expect(premierGeste, `premier geste en ${(premierGeste / 1000).toFixed(1)} s`).toBeLessThan(10_000);

    // En ne suivant que la main, on sert le premier client : steak, cuisson, assiette.
    const consignes = new Set<string>();
    const fin = Date.now() + 60_000;
    while (Date.now() < fin && !(await sauvegarde(page)).guideFait) {
      const p = await mainPosee(page).catch(() => null);
      if (!p) break;
      consignes.add((await actif(page).locator('.tuto').getAttribute('data-etape')) ?? '');
      await toucher(page, cdp, p.x, p.y);
      await page.waitForTimeout(450); // la main glisse vers la cible suivante (ou s'efface pendant la cuisson)
    }
    expect((await sauvegarde(page)).guideFait, 'premier client servi en suivant la main').toBe(true);
    expect([...consignes]).toEqual(['steak', 'cuisson', 'service']);

    // Le geste est acquis : la main et le voile s'effacent, il ne reste qu'un conseil du chef.
    await expect.poll(async () => (await main(page)).visible).toBe(false);
    await expect(actif(page).locator('.guide-main')).toHaveClass(/cache/);
    await expect(actif(page).locator('.guide-halo')).toHaveClass(/cache/);
    await expect(actif(page).locator('.tuto')).toHaveAttribute('data-etape', 'pourboire');

    // Au retour, la main ne revient pas : le drapeau est dans la sauvegarde.
    await page.reload();
    await toucherCentre(page, cdp, '[data-jouer]');
    await expect(actif(page).locator('[data-commencer]')).toBeVisible();
    await page.waitForTimeout(400);
    await toucherCentre(page, cdp, '[data-commencer]');
    await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);
    await page.waitForTimeout(800);
    await expect(actif(page).locator('.guide-main, .guide-halo, .tuto')).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });
}

/** Laisse le bot du jeu servir (temps accéléré) jusqu'à l'écran de bilan. */
async function jusquAuBilan(page: Page, jouer: boolean): Promise<void> {
  await actif(page).locator('[data-commencer]').click({ force: true });
  await expect.poll(async () => {
    const cible = jouer ? await page.evaluate(() => window.__kevbistro.prochaineCible()) : null;
    if (cible) await page.locator(cible).first().dispatchEvent('pointerdown', { button: 0 });
    return ecran(page);
  }, { timeout: 120_000, intervals: [60] }).toBe('resultat');
}

const delais = (page: Page): Promise<number[]> =>
  actif(page).locator('.en-file').evaluateAll((els) => els.map((e) => Math.round(parseFloat(getComputedStyle(e).animationDelay) * 1000)));

for (const format of FORMATS) {
  test(`grille : bilan en file, une seule couleur d’action (${format.nom})`, async ({ page }) => {
    const erreurs = surveillerErreurs(page);
    await page.setViewportSize(format);
    await page.goto('/?niveau=toit-1&vitesse=16');
    await jusquAuBilan(page, true);

    // Les éléments arrivent en file, toutes les 300 ms ; la prochaine récompense en dernier.
    const file = await delais(page);
    expect(file).toEqual([0, 300, 600, 900, 1200, 1500, 1500, 1800]);
    const dernier = actif(page).locator('.en-file').last();
    await expect(dernier).toHaveAttribute('data-prochain', '');
    expect(TITRES_VICTOIRE).toContain(await actif(page).locator('[data-titre-bilan]').textContent());
    await expect(actif(page).locator('[data-phrase]')).toContainText('clients servis');
    // La célébration ne bloque pas la main : le bouton d'action est touchable tout de suite.
    await expect(actif(page).locator('.resultat-actions .en-file')).toHaveCount(0);
    expect(await tropPetites(page, CIBLES), 'cibles du bilan, dès son ouverture').toEqual([]);

    await page.waitForTimeout(2400); // toute la file est arrivée
    const b = await boutonPrincipal(page, '.resultat-actions .principal');
    expect(b.largeur).toBeGreaterThanOrEqual(240);
    expect(b.hauteur).toBeGreaterThanOrEqual(52);
    expect(b.centre, 'centre du bouton d’action du bilan').toBeGreaterThanOrEqual(0.72);
    expect(b.centre, 'centre du bouton d’action du bilan').toBeLessThanOrEqual(0.79);
    await expect(actif(page).locator('.btn-ticket')).toHaveCount(1);
    expect(await textesPeuLisibles(page), 'textes du bilan').toEqual([]);
    expect(erreurs).toEqual([]);
  });
}

test('grille : échec court, qui dit pourquoi, relancé en un toucher', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  // Joueur déjà guidé (la patience n'est plus gelée) qui ne sert personne : trois clients partent fâchés.
  await ouvrirAvec(page, { ...sauvegardeNeuve(), tutorielVu: true, guideFait: true }, '/?niveau=toit-1&vitesse=16');
  await jusquAuBilan(page, false);
  await expect(actif(page).locator('[data-titre-bilan]')).toHaveText('Le bistrot a fermé…');
  await expect(actif(page).locator('[data-phrase]')).toHaveText('3 clients sont partis fâchés : sers-les avant que leur jauge ne se vide.');
  await expect(actif(page).locator('.resultat-stats, .resultat-etoiles')).toHaveCount(0);
  expect(await delais(page)).toEqual([0, 300, 600, 900]);
  await page.waitForTimeout(1400);
  expect(await textesPeuLisibles(page), 'textes du bilan d’échec').toEqual([]);
  expect(await tropPetites(page, CIBLES), 'cibles du bilan d’échec').toEqual([]);
  const action = actif(page).locator('.resultat-actions .principal');
  await expect(action).toHaveAttribute('data-rejouer', '');
  await expect(actif(page).locator('.btn-ticket')).toHaveCount(1);
  // Un toucher : le même service est relancé.
  await action.tap();
  await expect.poll(() => ecran(page)).toBe('jeu');
  await expect(actif(page).locator('[data-commencer]')).toBeVisible();
  await expect(actif(page).locator('.intro-niveau')).toContainText('Premier service');
  expect(erreurs).toEqual([]);
});

test('grille : mouvement réduit, le bilan arrive sans délai', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?niveau=toit-1&vitesse=16');
  await jusquAuBilan(page, true);
  expect(new Set(await delais(page))).toEqual(new Set([0]));
  await expect(actif(page).locator('.resultat-pieces-valeur')).not.toHaveText('0');
});
