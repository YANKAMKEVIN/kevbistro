import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { actif } from './aides';

/**
 * Mesure de performance automatisée : 5 secondes au cœur du service le plus chargé
 * (La Gare des Nuages, service 5 : 18 clients, quatre crêpes, deux boissons), le bot jouant
 * au doigt toutes les 60 ms. Les seuils sont volontairement larges : ils attrapent une
 * régression grossière (allocation par image, boucle qui s'emballe, rendu complet à chaque
 * image), pas une variation de quelques pour cent d'une machine de CI à l'autre.
 * Les chiffres sont écrits dans rapport-perf/perf.json (artefact de la CI).
 */
const DUREE_MS = 5000;
const SEUILS = {
  imagesMin: 120, // ≥ 24 images/s (60 attendues)
  jsMoyenMaxMs: 6, // temps JS moyen de la boucle de jeu par image
  jsP95MaxMs: 12,
  longuesImagesMax: 15, // images de plus de 50 ms
  navigateurParImageMaxMs: 14, // script + style + mise en page (mesures Chrome), par image
  noeudsDomCroissanceMax: 400, // pas de fuite de nœuds pendant la mesure
};

declare global {
  interface Window {
    __perf: { actif: boolean; js: number[]; intervalles: number[]; derniere: number };
  }
}

test('performance : 5 s de service chargé, images et temps JS par image', async ({ page }, testInfo) => {
  test.slow();
  // Chronomètre chaque rappel requestAnimationFrame (la boucle de jeu en est un) et chaque intervalle entre images.
  await page.addInitScript(() => {
    const m = { actif: false, js: [] as number[], intervalles: [] as number[], derniere: 0 };
    window.__perf = m;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => {
      const d = performance.now();
      cb(t);
      if (m.actif) m.js.push(performance.now() - d);
    });
    const compter = (t: number): void => {
      if (m.actif && m.derniere) m.intervalles.push(t - m.derniere);
      m.derniere = t;
      raf(compter);
    };
    raf(compter);
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');

  await page.goto('/?niveau=gare-5&vitesse=2');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await expect.poll(() => page.evaluate(() => window.__kevbistro.enCours())).toBe(true);

  // Le bot joue en continu (comme un joueur qui tapote) pendant la montée en charge puis la mesure.
  let jouer = true;
  const bot = (async () => {
    while (jouer) {
      const cible = await page.evaluate(() => window.__kevbistro.prochaineCible()).catch(() => null);
      if (cible) await page.locator(cible).first().dispatchEvent('pointerdown', { button: 0 }).catch(() => undefined);
      await page.waitForTimeout(60);
    }
  })();

  // Montée en charge : la salle se remplit.
  await page.waitForTimeout(6000);
  const metriques = async (): Promise<Record<string, number>> =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const avant = await metriques();
  const noeudsAvant = await page.evaluate(() => document.getElementsByTagName('*').length);
  await page.evaluate(() => { window.__perf.actif = true; window.__perf.derniere = 0; });
  await page.waitForTimeout(DUREE_MS);
  await page.evaluate(() => { window.__perf.actif = false; });
  const apres = await metriques();
  const noeudsApres = await page.evaluate(() => document.getElementsByTagName('*').length);
  jouer = false;
  await bot;
  const m = await page.evaluate(() => window.__perf);
  const enCours = await page.evaluate(() => window.__kevbistro.enCours());

  const tri = [...m.js].sort((a, b) => a - b);
  const quantile = (q: number): number => tri[Math.min(tri.length - 1, Math.floor(q * tri.length))] ?? 0;
  const images = m.intervalles.length;
  const delta = (cle: string): number => ((apres[cle] ?? 0) - (avant[cle] ?? 0)) * 1000;
  const navigateurMs = delta('ScriptDuration') + delta('RecalcStyleDuration') + delta('LayoutDuration');
  const rapport = {
    niveau: 'gare-5',
    dureeMs: DUREE_MS,
    images,
    imagesParSeconde: Math.round((images / DUREE_MS) * 1000 * 10) / 10,
    longuesImages: m.intervalles.filter((x) => x > 50).length,
    intervalleMaxMs: Math.round(Math.max(0, ...m.intervalles) * 10) / 10,
    jsParImage: {
      moyenneMs: Math.round((m.js.reduce((t, x) => t + x, 0) / Math.max(1, m.js.length)) * 1000) / 1000,
      medianeMs: Math.round(quantile(0.5) * 1000) / 1000,
      p95Ms: Math.round(quantile(0.95) * 1000) / 1000,
      maxMs: Math.round((tri.at(-1) ?? 0) * 1000) / 1000,
    },
    navigateur: {
      scriptMs: Math.round(delta('ScriptDuration')),
      styleMs: Math.round(delta('RecalcStyleDuration')),
      miseEnPageMs: Math.round(delta('LayoutDuration')),
      parImageMs: Math.round((navigateurMs / Math.max(1, images)) * 100) / 100,
      tasJsMo: Math.round(((apres['JSHeapUsedSize'] ?? 0) / 1048576) * 10) / 10,
    },
    noeudsDom: { avant: noeudsAvant, apres: noeudsApres },
    seuils: SEUILS,
  };
  await mkdir('rapport-perf', { recursive: true });
  await writeFile('rapport-perf/perf.json', JSON.stringify(rapport, null, 2));
  await testInfo.attach('perf.json', { body: JSON.stringify(rapport, null, 2), contentType: 'application/json' });
  console.warn(`perf : ${JSON.stringify(rapport)}`);

  // La mesure a bien eu lieu pendant le service, pas après sa fin.
  expect(enCours).toBe(true);
  expect(images).toBeGreaterThanOrEqual(SEUILS.imagesMin);
  expect(rapport.jsParImage.moyenneMs).toBeLessThan(SEUILS.jsMoyenMaxMs);
  expect(rapport.jsParImage.p95Ms).toBeLessThan(SEUILS.jsP95MaxMs);
  expect(rapport.longuesImages).toBeLessThanOrEqual(SEUILS.longuesImagesMax);
  expect(rapport.navigateur.parImageMs).toBeLessThan(SEUILS.navigateurParImageMaxMs);
  expect(noeudsApres - noeudsAvant).toBeLessThan(SEUILS.noeudsDomCroissanceMax);
});
