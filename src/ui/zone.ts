/** Marges que l'écran réserve (encoche, coins arrondis, barre d'accueil des iPhone), en pixels CSS. */
export interface Marges {
  haut: number;
  droite: number;
  bas: number;
  gauche: number;
}

/** La fenêtre moins les marges ; jamais moins d'un pixel (fenêtre minuscule pendant une rotation). */
export function retirerMarges(largeur: number, hauteur: number, m: Marges): { largeur: number; hauteur: number } {
  return { largeur: Math.max(1, largeur - m.gauche - m.droite), hauteur: Math.max(1, hauteur - m.haut - m.bas) };
}

/** Zone utile de la fenêtre : `el` porte les marges env(safe-area-inset-*) en padding (.cadre). */
export function zoneUtile(el: HTMLElement): { largeur: number; hauteur: number } {
  const s = getComputedStyle(el);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return retirerMarges(window.innerWidth, window.innerHeight, { haut: px(s.paddingTop), droite: px(s.paddingRight), bas: px(s.paddingBottom), gauche: px(s.paddingLeft) });
}
