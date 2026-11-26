import type { NiveauDef } from '../types';
import type { Partie } from './etat';

/** Nombre d'étoiles obtenues (0 si le restaurant a fermé). */
export function etoilesObtenues(niveau: NiveauDef, pieces: number, ferme: boolean): number {
  if (ferme) return 0;
  return niveau.etoiles.filter((seuil) => pieces >= seuil).length;
}

export interface Bilan {
  readonly niveauId: string;
  readonly etoiles: number;
  readonly pieces: number;
  readonly pourboires: number;
  readonly servis: number;
  readonly perdus: number;
  readonly gaspillage: number;
  readonly meilleurCombo: number;
  readonly reussi: boolean;
}

export function bilan(p: Partie): Bilan {
  const etoiles = etoilesObtenues(p.niveau, p.pieces, p.fin === 'ferme');
  return {
    niveauId: p.niveau.id,
    etoiles,
    pieces: p.pieces,
    pourboires: p.pourboires,
    servis: p.servis,
    perdus: p.perdus,
    gaspillage: p.gaspillage,
    meilleurCombo: p.meilleurCombo,
    reussi: etoiles >= 1,
  };
}
