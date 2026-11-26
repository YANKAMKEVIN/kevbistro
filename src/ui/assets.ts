/** Manifeste des images (WebP générées par outils/assets.py). */

export const IMAGES = [
  'titre', 'carte', 'chef_kev', 'plan_travail',
  'fond_toit', 'fond_marche', 'fond_gare', 'comptoir_toit', 'comptoir_marche', 'comptoir_gare',
  'client_brique', 'client_pivoine', 'client_gus', 'client_lune', 'client_bobine', 'client_zephyr', 'client_tortille', 'client_mimi',
  // planche burger
  'pain_bas', 'pain_haut', 'steak_cru', 'steak_cuit', 'steak_brule', 'fromage', 'salade', 'tomate', 'patates', 'frites', 'limonade', 'frites_brulees',
  // planche nouilles
  'bol_vide', 'bol_bouillon', 'nouilles_crues', 'nouilles_cuites', 'oeuf', 'crevette_crue', 'tempura', 'tempura_brulee', 'ciboule', 'brochette_crue', 'brochette', 'the_glace',
  // planche crêpes
  'pate', 'crepe', 'crepe_brulee', 'chocolat', 'fraises', 'chantilly', 'banane', 'glace', 'tasse_vide', 'cafe', 'chocolat_chaud', 'caramel',
  // planche cuisine
  'grill', 'friteuse', 'distributeur', 'marmite', 'crepiere', 'expresso', 'assiette', 'poubelle', 'cagette', 'barbecue', 'sonnette', 'plateau',
  // planche interface
  'piece', 'pieces', 'etoile', 'etoile_vide', 'coeur', 'flamme', 'chrono', 'toque', 'cadenas', 'coeur_brise', 'eclair', 'sac',
] as const;

export type CleImage = (typeof IMAGES)[number];

const BASE = `${import.meta.env.BASE_URL}img/`;

export function url(cle: string): string {
  return `${BASE}${cle}.webp`;
}

/** Précharge (et décode) toutes les images, avec progression. */
export async function precharger(surProgres: (ratio: number) => void): Promise<void> {
  let faits = 0;
  await Promise.all(
    IMAGES.map(async (cle) => {
      const img = new Image();
      img.src = url(cle);
      try {
        await img.decode();
      } catch {
        console.warn(`Image manquante : ${cle}`);
      }
      faits++;
      surProgres(faits / IMAGES.length);
    }),
  );
}
