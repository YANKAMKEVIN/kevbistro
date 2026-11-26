import { niveau } from '../src/core/content/niveaux';
import type { NiveauDef } from '../src/core/types';
import type { Partie } from '../src/core/sim/etat';
import { creerPartie } from '../src/core/sim/etat';
import { avancer } from '../src/core/sim/tick';

/** Avance par petits pas, comme la vraie boucle de jeu. */
export function attendre(p: Partie, secondes: number, pas = 1 / 30): void {
  for (let t = 0; t < secondes - 1e-9; t += pas) avancer(p, Math.min(pas, secondes - t));
}

/** Partie de test : un niveau du Toit avec une commande imposée et un client assis. */
export function partieAvecClient(plat = 'burger', accompagnements: string[] = [], base: Partial<NiveauDef> = {}): Partie {
  const def: NiveauDef = {
    ...niveau('toit-3'),
    clients: 1,
    arrivee: [100, 100],
    scenario: [{ plat, accompagnements }],
    tutoriel: false,
    ...base,
  };
  const p = creerPartie(def);
  attendre(p, 1.5 + 0.9);
  return p;
}
