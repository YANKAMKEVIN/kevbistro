// Identité « ardoise du jour et nappe vichy » : le lettrage, le verbe, les deux formes de bouton,
// le mouvement signature (et son arrêt quand le joueur demande moins d'animations).
import { expect, test } from '@playwright/test';
import { actif, avancee, ecran, ouvrirAvec, surveillerErreurs } from './aides';
import { textesPeuLisibles, tropPetites } from './mesures';

const animation = (page: import('@playwright/test').Page, selecteur: string) =>
  actif(page).locator(selecteur).first().evaluate((el) => {
    const s = getComputedStyle(el);
    return { nom: s.animationName, tours: s.animationIterationCount, en_cours: el.getAnimations().some((a) => a.playState === 'running') };
  });

test('titre : enseigne en Lobster, ticket « Passer en cuisine » sur le pique-notes, menu à la craie', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirAvec(page, avancee());
  const jouer = actif(page).locator('[data-jouer]');
  await expect(jouer.locator('.ticket-verbe')).toHaveText('Passer en cuisine');
  await expect(jouer.locator('.ticket-detail')).toHaveText('Le Marché flottant · Service 1');
  await expect(actif(page).getByRole('heading', { level: 1, name: 'Kevbistro' })).toBeVisible();
  await expect(actif(page).getByRole('navigation', { name: 'Menu' }).getByRole('button')).toHaveText(['Carte', 'Boutique', 'Réglages']);

  // La police de titre est bien celle du dépôt (aucune requête hors du jeu), chargée et appliquée.
  await page.evaluate(() => document.fonts.ready);
  const polices = await page.evaluate(() => ({
    chargee: [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Lobster' && f.status === 'loaded'),
    nom: getComputedStyle(document.querySelector('.enseigne-nom')!).fontFamily,
    verbe: getComputedStyle(document.querySelector('.ticket-verbe')!).fontFamily,
    chiffres: getComputedStyle(document.querySelector('.titre-stats span')!).fontFamily,
    hors: performance.getEntriesByType('resource').map((r) => r.name).filter((u) => !u.startsWith(location.origin)),
  }));
  expect(polices.chargee).toBe(true);
  expect(polices.nom).toMatch(/^"?Lobster/);
  expect(polices.verbe).toMatch(/^"?Lobster/);
  expect(polices.chiffres).toMatch(/^"?Nunito/);
  expect(polices.hors).toEqual([]);

  // Matières : le ticket est en papier sur la nappe, le menu est sur une ardoise.
  const matieres = await actif(page).evaluate((racine) => {
    const fond = (sel: string): string => getComputedStyle(racine.querySelector(sel)!).backgroundColor;
    return { ticket: fond('[data-jouer]'), nappe: fond('.titre-table'), ardoise: fond('.titre-ardoise'), motif: getComputedStyle(racine.querySelector('.titre-table')!).backgroundImage };
  });
  expect(matieres.ticket).toBe('rgb(251, 247, 236)');
  expect(matieres.nappe).toBe('rgb(247, 241, 227)');
  expect(matieres.ardoise).toBe('rgb(43, 43, 43)');
  expect(matieres.motif).toContain('rgba(192, 57, 43');

  await page.waitForTimeout(400);
  expect(await textesPeuLisibles(page), 'textes du titre').toEqual([]);
  expect(await tropPetites(page, 'button'), 'cibles du titre').toEqual([]);
  expect(erreurs).toEqual([]);
});

test('mouvement signature : le ticket se balance sur le pique-notes, le trait de craie s’écrit', async ({ page }) => {
  await page.goto('/');
  await expect(actif(page).locator('[data-jouer]')).toBeVisible();
  const balance = await animation(page, '.titre-pique .pique-balance');
  expect(balance.nom).toBe('ticket-balance');
  expect(balance.tours).toBe('infinite');
  expect(balance.en_cours).toBe(true);
  // Le balancement n'emporte pas le bouton hors de sa place : sur un cycle entier (6 s), sa boîte bouge,
  // mais son centre reste à moins de 6 px.
  const centres: number[] = [];
  const largeurs = new Set<number>();
  for (let i = 0; i < 26; i++) {
    const b = (await actif(page).locator('[data-jouer]').boundingBox())!;
    centres.push(b.x + b.width / 2);
    largeurs.add(Math.round(b.width * 10));
    await page.waitForTimeout(250);
  }
  expect(Math.max(...centres) - Math.min(...centres)).toBeLessThan(6);
  expect(largeurs.size, 'le ticket a bien oscillé').toBeGreaterThan(1);
  expect((await animation(page, '.enseigne-devise .trait-craie path')).nom).toBe('craie-ecrit');
});

test('mouvement réduit : ni balancement ni tracé, le trait de craie est entier d’emblée', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(actif(page).locator('[data-jouer]')).toBeVisible();
  const balance = await animation(page, '.titre-pique .pique-balance');
  expect(balance.nom).toBe('none');
  expect(balance.en_cours).toBe(false);
  const trait = await actif(page).locator('.enseigne-devise .trait-craie path').evaluate((el) => {
    const s = getComputedStyle(el);
    return { nom: s.animationName, decalage: s.strokeDashoffset };
  });
  expect(trait).toEqual({ nom: 'none', decalage: '0px' });
  const a = (await actif(page).locator('[data-jouer]').boundingBox())!;
  await page.waitForTimeout(700);
  const b = (await actif(page).locator('[data-jouer]').boundingBox())!;
  expect(b).toEqual(a);

  // En service aussi : les bons de commande restent immobiles sur leur pique.
  await actif(page).locator('[data-jouer]').click();
  await actif(page).locator('[data-commencer]').click();
  await expect(actif(page).locator('.bon').first()).toBeVisible();
  expect((await animation(page, '.bon')).nom).toBe('none');
});

test('service : la commande arrive sur un ticket planté, les compteurs sont des souches, la consigne une ardoise', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto('/');
  await actif(page).locator('[data-jouer]').click({ force: true });
  await expect.poll(() => ecran(page)).toBe('jeu');
  const fiche = actif(page).locator('.intro-niveau');
  await expect(fiche.getByRole('heading', { level: 2 })).toHaveText('Premier service');
  await expect(fiche.locator('[data-commencer] .ticket-verbe')).toHaveText('Ouvrir le service');
  await actif(page).locator('[data-commencer]').click();
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);

  const bon = actif(page).locator('.siege .bon').first();
  await expect(bon).toBeVisible();
  await expect(bon.locator('.pique')).toHaveAttribute('aria-hidden', 'true');
  await expect(bon.locator('.bon-nom')).not.toBeEmpty();
  expect((await animation(page, '.siege .bon')).nom).toContain('bon-balance');
  const fonds = await actif(page).evaluate((racine) => {
    const fond = (sel: string): string => getComputedStyle(racine.querySelector(sel)!).backgroundColor;
    return { bon: fond('.bon'), souche: fond('.hud .souche-pieces'), consigne: fond('.tuto-ardoise'), pause: fond('.hud .pause'), coeurs: fond('.coeurs') };
  });
  expect(fonds).toEqual({ bon: 'rgb(251, 247, 236)', souche: 'rgb(251, 247, 236)', consigne: 'rgb(43, 43, 43)', pause: 'rgb(43, 43, 43)', coeurs: 'rgb(43, 43, 43)' });

  // Pause : une ardoise, le ticket « Reprendre » planté, deux lignes de craie.
  await actif(page).locator('.hud .pause').click();
  const pause = actif(page).locator('.voile:not(.fermee) .menu-pause');
  await expect(pause.getByRole('heading', { level: 2 })).toHaveText('Pause');
  await expect(pause.locator('.pique-notes [data-reprendre] .ticket-verbe')).toHaveText('Reprendre');
  await expect(pause.locator('.btn-craie')).toHaveText(['Recommencer', 'Quitter le service']);
  await page.waitForTimeout(400);
  expect(await textesPeuLisibles(page), 'textes de la pause').toEqual([]);
  expect(erreurs).toEqual([]);
});

test('clavier : le ticket et les lignes de craie montrent un focus en craie moutarde', async ({ page }) => {
  await ouvrirAvec(page, avancee());
  await expect(actif(page).locator('[data-jouer]')).toBeVisible();
  await page.keyboard.press('Tab');
  const vus: string[] = [];
  for (let i = 0; i < 4; i++) {
    const f = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement;
      const s = getComputedStyle(el);
      return { texte: (el.querySelector('.ticket-verbe') ?? el).textContent ?? '', visible: el.matches(':focus-visible'), style: s.outlineStyle, couleur: s.outlineColor, epaisseur: parseFloat(s.outlineWidth) };
    });
    expect(f.visible, f.texte).toBe(true);
    expect(f.style, f.texte).toBe('solid');
    expect(f.couleur, f.texte).toBe('rgb(242, 168, 29)');
    expect(f.epaisseur, f.texte).toBeGreaterThanOrEqual(4);
    vus.push(f.texte);
    await page.keyboard.press('Tab');
  }
  expect(vus.sort()).toEqual(['Boutique', 'Carte', 'Passer en cuisine', 'Réglages']);
  // Entrée sur une ligne de craie l'active comme un bouton.
  await actif(page).getByRole('button', { name: 'Réglages' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => ecran(page)).toBe('reglages');
  await expect(actif(page).getByRole('switch')).toHaveCount(3);
});
