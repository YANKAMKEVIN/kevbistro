import { expect, test, type Page } from '@playwright/test';
import { actif, avancee, ouvrirAvec } from './aides';

/**
 * Sons dans le vrai navigateur : on espionne le vrai Web Audio de Chromium (chaque départ de
 * note ou de bruit est compté, en distinguant ce qui passe par le bus de musique).
 */
declare global {
  interface Window {
    __sons: { bruitages: number; musique: number; departs: { t: number; maintenant: number }[]; etat: () => string };
  }
}

async function espionner(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const s = { bruitages: 0, musique: 0, departs: [] as { t: number; maintenant: number }[], etat: () => 'aucun' };
    window.__sons = s;
    const cibles = new WeakMap<AudioNode, AudioNode>();
    const gains: GainNode[] = [];
    const connect = AudioNode.prototype.connect as unknown as (this: AudioNode, n: unknown, ...r: number[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, n: unknown, ...r: number[]) {
      if (n instanceof AudioNode) cibles.set(this, n);
      return connect.call(this, n, ...r);
    } as typeof AudioNode.prototype.connect;
    const createGain = BaseAudioContext.prototype.createGain;
    BaseAudioContext.prototype.createGain = function (this: BaseAudioContext) {
      const g = createGain.call(this);
      gains.push(g);
      s.etat = () => (this as AudioContext).state;
      return g;
    };
    const start = AudioScheduledSourceNode.prototype.start as (this: AudioScheduledSourceNode, ...a: number[]) => void;
    AudioScheduledSourceNode.prototype.start = function (this: AudioScheduledSourceNode, ...a: number[]) {
      // Le bus de musique est le deuxième gain créé par le jeu (le premier est le maître).
      let musique = false;
      let c = cibles.get(this);
      while (c) { if (c === gains[1]) musique = true; c = cibles.get(c); }
      if (musique) s.musique++; else s.bruitages++;
      s.departs.push({ t: a[0] ?? 0, maintenant: this.context.currentTime });
      return start.apply(this, a);
    } as typeof AudioScheduledSourceNode.prototype.start;
  });
}

const sons = (page: Page) => page.evaluate(() => ({ bruitages: window.__sons.bruitages, musique: window.__sons.musique }));

async function jouerUnPeu(page: Page, ms: number): Promise<void> {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    const cible = await page.evaluate(() => window.__kevbistro.prochaineCible());
    if (cible) await actif(page).locator(cible).first().dispatchEvent('pointerdown', { button: 0 });
    await page.waitForTimeout(80);
  }
}

test('son activé : bruitages et musique jouent pendant le service', async ({ page }) => {
  await espionner(page);
  await ouvrirAvec(page, avancee(), '/?niveau=toit-3&vitesse=2');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await jouerUnPeu(page, 4000);
  const n = await sons(page);
  expect(n.bruitages).toBeGreaterThan(5);
  expect(n.musique).toBeGreaterThan(10);
});

test('son et musique coupés dans les réglages : silence total pendant un service', async ({ page }) => {
  await espionner(page);
  await ouvrirAvec(page, avancee(), '/?vitesse=2');
  await actif(page).getByRole('button', { name: 'Réglages' }).click({ force: true });
  await page.locator('[data-reglage="sons"]').click({ force: true });
  await page.locator('[data-reglage="musique"]').click({ force: true });
  // Le clic de l'interrupteur « sons » a pu jouer avant la coupure : on repart de zéro.
  await page.evaluate(() => { window.__sons.bruitages = 0; window.__sons.musique = 0; });
  await page.locator('[data-retour]').click({ force: true });
  await actif(page).locator('[data-ouvrir-carte]').click({ force: true });
  await actif(page).locator('[data-niveau="toit-3"]').click({ force: true });
  await actif(page).locator('[data-commencer]').click({ force: true });
  await jouerUnPeu(page, 4000);
  // Le hihat de la musique passe par le bus maître : il doit lui aussi se taire.
  expect(await sons(page)).toEqual({ bruitages: 0, musique: 0 });
});

test('onglet caché puis rendu : contexte suspendu, aucune rafale de notes au retour', async ({ page }) => {
  await espionner(page);
  await ouvrirAvec(page, avancee(), '/?niveau=toit-3');
  await actif(page).locator('[data-commencer]').click({ force: true });
  await jouerUnPeu(page, 1500);
  const cacher = (oui: boolean) => page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, oui);
  await cacher(true);
  await expect.poll(() => page.evaluate(() => window.__sons.etat())).toBe('suspended');
  const avantAbsence = (await sons(page)).musique;
  await page.waitForTimeout(4000);
  // Pendant l'absence, la musique n'a rien programmé.
  expect((await sons(page)).musique).toBe(avantAbsence);
  await cacher(false);
  await expect.poll(() => page.evaluate(() => window.__sons.etat())).toBe('running');
  const indice = await page.evaluate(() => window.__sons.departs.length);
  await page.waitForTimeout(500);
  const apres = await page.evaluate((i) => window.__sons.departs.slice(i), indice);
  // Au retour : quelques croches de musique (le jeu est en pause), pas des centaines de notes empilées.
  expect(apres.length).toBeLessThan(40);
  for (const d of apres) expect(d.t).toBeGreaterThanOrEqual(d.maintenant - 0.01);
  await expect(actif(page).locator('.menu-pause')).toBeVisible();
});
