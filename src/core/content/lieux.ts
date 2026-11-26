import type { VenueId } from '../types';

export interface LieuDef {
  readonly id: VenueId;
  readonly nom: string;
  readonly sousTitre: string;
  readonly fond: string;
  readonly comptoir: string;
  /** Étoiles totales nécessaires pour débloquer le lieu. */
  readonly etoilesRequises: number;
  readonly couleur: string;
  /** Tempo de la musique (battements par minute). */
  readonly tempo: number;
}

export const LIEUX: readonly LieuDef[] = [
  { id: 'toit', nom: 'Le Toit', sousTitre: 'Burgers sous les guirlandes', fond: 'fond_toit', comptoir: 'comptoir_toit', etoilesRequises: 0, couleur: '#E8452C', tempo: 112 },
  { id: 'marche', nom: 'Le Marché flottant', sousTitre: 'Nouilles au fil de l’eau', fond: 'fond_marche', comptoir: 'comptoir_marche', etoilesRequises: 8, couleur: '#F5B82E', tempo: 98 },
  { id: 'gare', nom: 'La Gare des Nuages', sousTitre: 'Crêpes au lever du jour', fond: 'fond_gare', comptoir: 'comptoir_gare', etoilesRequises: 18, couleur: '#3DBE8B', tempo: 124 },
];

export function lieu(id: VenueId): LieuDef {
  const l = LIEUX.find((x) => x.id === id);
  if (!l) throw new Error(`Lieu inconnu : ${id}`);
  return l;
}
