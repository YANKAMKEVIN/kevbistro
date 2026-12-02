import { expect, test } from '@playwright/test';
import { actif, surveillerErreurs } from './aides';

// Téléphone couché (844 × 390) : le service s'étale sur toute la largeur, salle à gauche, cuisine à droite.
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

test('paysage : les menus restent en colonne', async ({ page }) => {
  await page.goto('/');
  await expect(actif(page)).toBeVisible();
  await expect(page.locator('.cadre')).not.toHaveClass(/paysage/);
});
