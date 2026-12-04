import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { CLE_ILLISIBLE, somme } from '../src/core/save/sauvegarde';
import { actif, avancee, ecran, ouvrirAvec, surveillerErreurs } from './aides';

/** La sauvegarde « avancée » dont la somme de contrôle a été abîmée. */
const abimee = (): string => JSON.stringify({ somme: 'deadbeef', donnees: JSON.stringify(avancee()) });
const future = (): string => {
  const donnees = JSON.stringify({ ...avancee(), version: 9 });
  return JSON.stringify({ somme: somme(donnees), donnees });
};

test('sauvegarde abîmée : signalée sur le titre, restaurée depuis les réglages', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, abimee());
  // Le jeu démarre sur une partie neuve, mais signale la sauvegarde mise de côté.
  await expect(page.locator('[data-jouer]')).toContainText('Premier service');
  const alerte = actif(page).locator('[data-alerte-recup]');
  await expect(alerte).toBeVisible();
  await alerte.click({ force: true });
  await expect.poll(() => ecran(page)).toBe('reglages');
  const encart = actif(page).locator('[data-recup="reparable"]');
  await expect(encart).toContainText('10 étoiles, 640 pièces');

  // Refuser la confirmation ne change rien.
  page.once('dialog', (d) => void d.dismiss());
  await encart.locator('[data-recup-restaurer]').click({ force: true });
  expect((await page.evaluate(() => window.__kevbistro.sauvegarde())).pieces).toBe(0);

  page.once('dialog', (d) => void d.accept());
  await encart.locator('[data-recup-restaurer]').click({ force: true });
  await expect(actif(page).locator('[data-recup]')).toHaveCount(0);
  expect((await page.evaluate(() => window.__kevbistro.sauvegarde())).pieces).toBe(640);

  // La progression restaurée survit au rechargement, et l'alerte a disparu.
  await page.reload();
  await expect(page.locator('[data-jouer]')).toContainText(/Passer en cuisine.* · Service \d/);
  await expect(page.locator('.titre-stats')).toContainText('640');
  await expect(actif(page).locator('[data-alerte-recup]')).toHaveCount(0);
  expect(await page.evaluate((cle) => localStorage.getItem(cle), CLE_ILLISIBLE)).toBeNull();
  expect(erreurs).toEqual([]);
});

test('sauvegarde d’une version future : exportée à l’identique, jamais écrasée', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  const texte = future();
  await ouvrirAvec(page, texte);
  await actif(page).locator('[data-alerte-recup]').click({ force: true });
  const encart = actif(page).locator('[data-recup="future"]');
  await expect(encart).toContainText('version plus récente');
  await expect(encart.locator('[data-recup-restaurer]')).toHaveCount(0);

  const [telechargement] = await Promise.all([
    page.waitForEvent('download'),
    encart.locator('[data-recup-exporter]').click({ force: true }),
  ]);
  expect(telechargement.suggestedFilename()).toMatch(/^kevbistro-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
  expect(await readFile((await telechargement.path())!, 'utf8')).toBe(texte);
  await expect(encart.locator('.recup-message')).toContainText('téléchargements');

  // Jouer (ici : changer un réglage, ce qui écrit la sauvegarde) n'efface pas la sauvegarde future.
  await page.locator('[data-reglage="vibrations"]').click({ force: true });
  expect(await page.evaluate((cle) => localStorage.getItem(cle), CLE_ILLISIBLE)).toBe(texte);

  // Oublier, après confirmation, la retire pour de bon.
  page.once('dialog', (d) => void d.accept());
  await encart.locator('[data-recup-oublier]').click({ force: true });
  await expect(actif(page).locator('[data-recup]')).toHaveCount(0);
  expect(await page.evaluate((cle) => localStorage.getItem(cle), CLE_ILLISIBLE)).toBeNull();
  expect(erreurs).toEqual([]);
});
