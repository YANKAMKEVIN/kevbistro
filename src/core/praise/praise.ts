import { LIEUX } from '../content/lieux';
import { NIVEAUX } from '../content/niveaux';
import { etoilesTotales, lieuDebloque } from '../save/progression';
import type { Sauvegarde } from '../save/sauvegarde';
import { COEURS } from '../sim/etat';
import type { Bilan } from '../sim/score';
import type { NiveauDef } from '../types';

/**
 * Mots du bilan de fin de service (purs, sans DOM) : un titre qui change d'un service à l'autre,
 * une phrase qui nomme ce que le joueur a fait, et ce qui l'attend ensuite.
 */

/** Titres de victoire : ils tournent, pour que deux bilans de suite ne se ressemblent pas. */
export const TITRES_VICTOIRE = [
  'Coup de maître !',
  'Salle comblée !',
  'Service en or !',
  'Chapeau, chef !',
  'Quel coup de feu !',
  'Aux petits oignons !',
  'Tablée ravie !',
  'Du grand art !',
] as const;

export const TITRE_FERME = 'Le bistrot a fermé…';
export const TITRE_CAISSE = 'Caisse trop légère…';

/** Pourquoi le service est raté : trois clients fâchés (fermeture) ou recette sous la première étoile. */
export type RaisonEchec = 'ferme' | 'caisse';

export function raisonEchec(b: Bilan): RaisonEchec | null {
  if (b.reussi) return null;
  return b.perdus >= COEURS ? 'ferme' : 'caisse';
}

/** Titre du bilan. `graine` change à chaque service (le nombre de parties jouées, par exemple). */
export function titreBilan(graine: number, b: Bilan): string {
  const raison = raisonEchec(b);
  if (raison === 'ferme') return TITRE_FERME;
  if (raison === 'caisse') return TITRE_CAISSE;
  const i = Math.abs(Math.trunc(graine) + b.pieces + b.servis) % TITRES_VICTOIRE.length;
  return TITRES_VICTOIRE[i]!;
}

const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

/** Une phrase qui nomme la performance, ou qui dit pourquoi le service est raté. */
export function phrasePerformance(b: Bilan, def: NiveauDef): string {
  const raison = raisonEchec(b);
  if (raison === 'ferme') return `${pluriel(b.perdus, 'client est parti fâché', 'clients sont partis fâchés')} : sers-les avant que leur jauge ne se vide.`;
  if (raison === 'caisse') return `${pluriel(b.pieces, 'pièce', 'pièces')} en caisse : il en fallait ${def.etoiles[0]} pour la première étoile.`;
  const servis = pluriel(b.servis, 'client servi', 'clients servis');
  if (b.perdus === 0 && b.etoiles >= 3) return `Sans faute : ${servis}, aucun n’est parti fâché.`;
  if (b.meilleurCombo >= 4) return `Un combo de ×${b.meilleurCombo} et ${servis} : la salle en redemande.`;
  if (b.perdus === 0) return `Aucun client perdu : ${servis}, ${pluriel(b.pourboires, 'pièce', 'pièces')} de pourboires.`;
  return `${servis}, malgré ${pluriel(b.perdus, 'client parti fâché', 'clients partis fâchés')}.`;
}

const RANG_ETOILE = ['première', 'deuxième', 'troisième'] as const;
const ETOILES_MAX = NIVEAUX.length * 3;

/**
 * Ce qui attend le joueur, affiché en dernier sur le bilan.
 * `s` est la sauvegarde après l'enregistrement du bilan.
 */
export function prochaineRecompense(b: Bilan, def: NiveauDef, s: Sauvegarde): string {
  if (!b.reussi) {
    const gardees = Math.floor(b.pieces / 2);
    return gardees > 0
      ? `Tu gardes ${pluriel(gardees, 'pièce', 'pièces')} : un tour en boutique, et on rouvre.`
      : 'Rien n’est perdu : on rallume les fourneaux.';
  }
  const seuil = def.etoiles[b.etoiles];
  if (b.etoiles < 3 && seuil !== undefined) {
    return `Encore ${pluriel(Math.max(1, seuil - b.pieces), 'pièce', 'pièces')} pour la ${RANG_ETOILE[b.etoiles]} étoile.`;
  }
  const total = etoilesTotales(s);
  const i = LIEUX.findIndex((l) => !lieuDebloque(s, l.id));
  const ferme = LIEUX[i];
  if (ferme) {
    const manque = ferme.etoilesRequises - total;
    if (manque > 0) return `Plus que ${pluriel(manque, 'étoile', 'étoiles')} pour ouvrir ${ferme.nom}.`;
    return `Termine ${LIEUX[i - 1]?.nom ?? 'ce lieu'} pour ouvrir ${ferme.nom}.`;
  }
  if (total < ETOILES_MAX) return `${total} étoiles sur ${ETOILES_MAX} : la toque d’or se rapproche.`;
  return `${ETOILES_MAX} étoiles sur ${ETOILES_MAX} : le coup de feu n’a plus de secret pour toi.`;
}
