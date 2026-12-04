import { expect, test } from '@playwright/test';
import { actif, avancee, ecran, ouvrirAvec, surveillerErreurs } from './aides';
import { textesPeuLisibles, tropPetites } from './mesures';

// Téléphone couché (844 × 390) : le service s'étale sur toute la largeur, salle à gauche, cuisine à droite ;
// le titre aussi (illustration à gauche, table à droite). Les autres menus restent en colonne.
test.use({ viewport: { width: 844, height: 390 } });

const boite = (page: import('@playwright/test').Page, sel: string) => actif(page).locator(sel).first().boundingBox();

test('paysage : salle à gauche, cuisine à droite, deux fois plus grand qu’en colonne', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto('/?niveau=toit-3');
  await expect(page.locator('.cadre')).toHaveClass(/paysage/);
  await actif(page).locator('[data-commencer]').click();
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);

  const echelle = await page.evaluate(() => Number(getComputedStyle(document.getElementById('scene')!).getPropertyValue('--echelle')));
  // En colonne, la scène de 1400 px tiendrait à 390 / 1400 ≈ 0,28 : ici, presque le double.
  expect(echelle).toBeGreaterThan(0.45);

  const salle = (await boite(page, '.assiettes'))!;
  const cuisine = (await boite(page, '.cuisine'))!;
  const barre = (await boite(page, '.barre'))!;
  const assiettes = await actif(page).locator('[data-assiette]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right));
  expect(Math.max(...assiettes)).toBeLessThanOrEqual(cuisine.x + 1);
  expect(salle.x).toBeLessThan(cuisine.x);
  expect(barre.x).toBeGreaterThanOrEqual(cuisine.x - 1);
  expect(barre.y + barre.height).toBeLessThanOrEqual(391);
  // Les cibles du service restent à l'écran et assez grandes au doigt (le bouton pause agrandit sa zone, voir cibles.spec.ts).
  const cibles = await actif(page).locator('[data-source], [data-emplacement], [data-assiette], [data-poubelle]').evaluateAll((els) =>
    els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.width, h: r.height, b: r.bottom, d: r.right }; }));
  for (const c of cibles) {
    expect(Math.min(c.l, c.h), JSON.stringify(c)).toBeGreaterThanOrEqual(44);
    expect(c.b).toBeLessThanOrEqual(391);
    expect(c.d).toBeLessThanOrEqual(845);
  }

  // Un geste complet : pain posé sur une assiette.
  await actif(page).locator('[data-source="src_pain"]').click();
  await expect(actif(page).locator('[data-assiette] .assiette-plat img')).not.toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('paysage : la carte, la boutique et les réglages restent en colonne', async ({ page }) => {
  await ouvrirAvec(page, avancee());
  await expect(actif(page)).toBeVisible();
  for (const bouton of ['Carte', 'Boutique']) {
    await actif(page).getByRole('button', { name: bouton }).click({ force: true });
    await expect.poll(() => ecran(page)).toBe(bouton.toLowerCase());
    await expect(page.locator('.cadre')).not.toHaveClass(/paysage/);
  }
  await page.goto('/');
  await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
  await expect.poll(() => ecran(page)).toBe('reglages');
  await expect(page.locator('.cadre')).not.toHaveClass(/paysage/);
});

test('paysage : le titre s’étale, illustration à gauche, table à droite, tout tient à l’écran', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee());
  await expect(actif(page).locator('[data-jouer]')).toBeVisible();
  await expect(page.locator('.cadre')).toHaveClass(/paysage/);
  await page.waitForTimeout(400);
  const illustration = (await boite(page, '.titre-illustration'))!;
  const table = (await boite(page, '.titre-table'))!;
  const ticket = (await boite(page, '[data-jouer]'))!;
  expect(illustration.x).toBeLessThan(table.x);
  expect(ticket.x).toBeGreaterThanOrEqual(table.x);
  // Le ticket principal : au moins 240 × 52 px CSS, entièrement à l'écran.
  expect(ticket.width).toBeGreaterThanOrEqual(240);
  expect(ticket.height).toBeGreaterThanOrEqual(52);
  for (const sel of ['[data-jouer]', '.titre-ardoise', '.enseigne-ardoise']) {
    const b = (await boite(page, sel))!;
    expect(b.x, sel).toBeGreaterThanOrEqual(0);
    expect(b.y, sel).toBeGreaterThanOrEqual(-1);
    expect(b.x + b.width, sel).toBeLessThanOrEqual(845);
    expect(b.y + b.height, sel).toBeLessThanOrEqual(391);
  }
  expect(await tropPetites(page, 'button'), 'cibles du titre en paysage').toEqual([]);
  expect(await textesPeuLisibles(page), 'textes du titre en paysage').toEqual([]);
  // Du titre au service sans quitter le paysage ; la fiche (six recettes) tient dans la hauteur.
  await page.goto('/?niveau=gare-5');
  await expect(page.locator('.cadre')).toHaveClass(/paysage/);
  await page.waitForTimeout(500);
  const fiche = (await boite(page, '.intro-niveau'))!;
  const ouvrir = (await boite(page, '[data-commencer]'))!;
  expect(fiche.y).toBeGreaterThanOrEqual(0);
  expect(ouvrir.y + ouvrir.height).toBeLessThanOrEqual(390);
  expect(await tropPetites(page, '.voile button'), 'ticket de la fiche en paysage').toEqual([]);
  expect(erreurs).toEqual([]);
});
