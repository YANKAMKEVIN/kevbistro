/** Bouton retour d'Android : ce qu'il fait selon l'écran (logique pure, testée). */
export type ActionRetour = 'quitter' | 'echap';

export interface EtatRetour {
  /** Écran courant : 'titre', 'carte', 'jeu', 'resultat', 'boutique', 'reglages'. */
  ecran: string;
  /** Une fenêtre (pause, présentation du service, confirmation) est ouverte. */
  fenetre: boolean;
}

/**
 * Écran titre sans fenêtre : l'appli se ferme. Partout ailleurs, le retour fait ce que fait Échap :
 * une fenêtre se ferme (la pause reprend le service), un service en cours se met en pause, un écran
 * de menu suit son bouton Retour (carte, boutique, réglages) ; sans bouton Retour (bilan), rien.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  return e.ecran === 'titre' && !e.fenetre ? 'quitter' : 'echap';
}
