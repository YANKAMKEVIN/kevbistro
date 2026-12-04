import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import { actif, avancee, ecran, ouvrirAvec, surveillerErreurs } from './aides';

test('changer d’appareil : exporter sa partie, puis l’importer sur un navigateur neuf', async ({ page, browser }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee());
  await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
  await expect.poll(() => ecran(page)).toBe('reglages');
  const [telechargement] = await Promise.all([
    page.waitForEvent('download'),
    actif(page).locator('[data-transfert-exporter]').click({ force: true }),
  ]);
  expect(telechargement.suggestedFilename()).toMatch(/^kevbistro-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
  const chemin = (await telechargement.path())!;
  const texte = await readFile(chemin, 'utf8');
  expect(texte).toContain('"somme"');

  // Deuxième « appareil » : un contexte neuf, partie vierge.
  const autre = await browser.newContext({ ...test.info().project.use });
  const p2 = await autre.newPage();
  const erreurs2 = surveillerErreurs(p2);
  await p2.goto('/');
  await expect(p2.locator('[data-jouer]')).toContainText('Premier service');
  await actif(p2).getByRole('button', { name: 'Réglages' }).click({ force: true });
  await expect.poll(() => ecran(p2)).toBe('reglages');

  // Un fichier qui n'est pas une sauvegarde : message, aucune question.
  await actif(p2).locator('[data-transfert-fichier]').setInputFiles({ name: 'photo.json', mimeType: 'application/json', buffer: Buffer.from('{"pas":"une sauvegarde"') });
  await expect(actif(p2).locator('[data-transfert-message]')).toContainText('n’est pas une sauvegarde');

  // Refuser la confirmation ne change rien.
  p2.once('dialog', (d) => { expect(d.message()).toContain('10 étoiles, 640 pièces'); void d.dismiss(); });
  await actif(p2).locator('[data-transfert-fichier]').setInputFiles(chemin);
  await p2.waitForTimeout(300);
  expect((await p2.evaluate(() => window.__kevbistro.sauvegarde())).pieces).toBe(0);

  p2.once('dialog', (d) => void d.accept());
  await actif(p2).locator('[data-transfert-fichier]').setInputFiles(chemin);
  await expect.poll(() => p2.evaluate(() => window.__kevbistro.sauvegarde().pieces)).toBe(640);
  // La partie importée survit au rechargement.
  await p2.reload();
  await expect(p2.locator('[data-jouer]')).toContainText(/Passer en cuisine.* · Service \d/);
  await expect(p2.locator('.titre-stats')).toContainText('640');
  await autre.close();
  expect(erreurs).toEqual([]);
  expect(erreurs2).toEqual([]);
});

test('importer une sauvegarde d’une version future : refusée, la partie reste intacte', async ({ page }) => {
  await ouvrirAvec(page, { ...sauvegardeNeuve(), pieces: 12, tutorielVu: true });
  await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
  const donnees = JSON.stringify({ ...avancee(), version: 99 });
  await actif(page).locator('[data-transfert-fichier]').setInputFiles({ name: 'futur.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ somme: 'x', donnees })) });
  await expect(actif(page).locator('[data-transfert-message]')).toContainText('version plus récente');
  expect((await page.evaluate(() => window.__kevbistro.sauvegarde())).pieces).toBe(12);
});
