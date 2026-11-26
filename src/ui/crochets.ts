import { prochaineAction } from '../core/bot/bot';
import type { App } from './app';
import { controleurActif, selecteurAction } from './screens/jeu';

/**
 * Crochets de test exposés sur window (utilisés par le parcours automatisé Playwright).
 * Ils ne modifient jamais l'état : ils lisent l'écran courant et proposent la prochaine action du bot.
 */
export function exposerCrochets(app: App): void {
  const crochets = {
    ecran: (): string => app.route.ecran,
    sauvegarde: () => app.sauvegarde,
    enCours: (): boolean => controleurActif?.enCours() ?? false,
    finie: (): boolean => controleurActif?.partie.fin != null,
    /** Sélecteur CSS de la prochaine action conseillée, ou null. */
    prochaineCible: (): string | null => {
      const c = controleurActif;
      if (!c || !c.enCours()) return null;
      const a = prochaineAction(c.partie);
      return a ? selecteurAction(a) : null;
    },
  };
  (window as unknown as { __kevbistro: typeof crochets }).__kevbistro = crochets;
}
