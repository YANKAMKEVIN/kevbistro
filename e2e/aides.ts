import type { Page } from '@playwright/test';
import { CLE_PRINCIPALE, sauvegardeNeuve, serialiser } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';

// Les crochets window.__kevbistro sont déclarés dans parcours.spec.ts.
export const ecran = (page: Page): Promise<string> => page.evaluate(() => window.__kevbistro?.ecran() ?? '');
/** L'écran affiché (l'ancien reste 260 ms dans le DOM pendant son fondu de sortie). */
export const actif = (page: Page) => page.locator('.ecran:not(.sortie)');

/** Démarre le jeu avec une sauvegarde donnée (écrite une seule fois, avant le premier chargement). */
export async function ouvrirAvec(page: Page, s: Sauvegarde | string, chemin = '/'): Promise<void> {
  const texte = typeof s === 'string' ? s : serialiser(s);
  await page.addInitScript(([cle, valeur]) => {
    if (!sessionStorage.getItem('__seme')) {
      localStorage.setItem(cle, valeur);
      sessionStorage.setItem('__seme', '1');
    }
  }, [CLE_PRINCIPALE, texte] as const);
  await page.goto(chemin);
}

/** Partie entamée : le Toit fini à deux étoiles, 640 pièces. */
export function avancee(): Sauvegarde {
  return {
    ...sauvegardeNeuve(),
    pieces: 640,
    tutorielVu: true,
    niveaux: Object.fromEntries(['toit-1', 'toit-2', 'toit-3', 'toit-4', 'toit-5'].map((id) => [id, { etoiles: 2, meilleur: 100 }])),
  };
}

export function surveillerErreurs(page: Page): string[] {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  return erreurs;
}
