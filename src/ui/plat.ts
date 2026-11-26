import { item } from '../core/content/items';
import type { CuisineDef, ItemId } from '../core/types';
import { url } from './assets';
import { h } from './dom';

export function imageObjet(id: ItemId, classe = 'objet'): HTMLImageElement {
  const def = item(id);
  const img = h('img', { class: classe, src: url(def.sprite), alt: def.nom, draggable: 'false' });
  if (def.filtre) img.style.filter = def.filtre;
  return img;
}

/** Positions des garnitures posées « sur » un bol ou une crêpe (en % de la boîte). */
const DESSUS: readonly [number, number][] = [[50, 38], [30, 46], [70, 46], [42, 28], [60, 30], [50, 54]];

/**
 * Compose visuellement un plat : base + garnitures.
 * Burger : empilement vertical ; bol et crêpe : garnitures posées dessus.
 */
export function composerPlat(cuisine: CuisineDef, base: ItemId | null, garnitures: readonly ItemId[], complet = false): HTMLElement {
  const boite = h('div', { class: `plat plat-${cuisine.venue}` });
  if (!base) return boite;
  const ordonnees = [...garnitures].sort((a, b) => cuisine.ordreEmpilement.indexOf(a) - cuisine.ordreEmpilement.indexOf(b));
  if (cuisine.venue === 'toit') {
    boite.append(imageObjet(base, 'couche couche-base'));
    ordonnees.forEach((g, i) => {
      const img = imageObjet(g, 'couche');
      img.style.setProperty('--i', String(i + 1));
      boite.append(img);
    });
    if (complet || garnitures.includes('steak')) {
      const chapeau = h('img', { class: 'couche couche-chapeau', src: url('pain_haut'), alt: '', draggable: 'false' });
      chapeau.style.setProperty('--i', String(ordonnees.length + 1));
      boite.append(chapeau);
    }
    boite.style.setProperty('--couches', String(ordonnees.length + 2));
  } else {
    boite.append(imageObjet(base, 'plat-base'));
    ordonnees.forEach((g, i) => {
      const img = imageObjet(g, 'plat-garniture');
      const [x, y] = DESSUS[i % DESSUS.length] ?? [50, 40];
      img.style.left = `${x}%`;
      img.style.top = `${y}%`;
      boite.append(img);
    });
  }
  return boite;
}

/** Clé de rendu d'une assiette (pour ne recomposer qu'en cas de changement). */
export function clePlat(base: ItemId | null, garnitures: readonly ItemId[]): string {
  return `${base ?? ''}|${[...garnitures].sort().join(',')}`;
}
