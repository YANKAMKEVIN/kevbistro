import type { AmeliorationDef } from '../types';

export const AMELIORATIONS: readonly AmeliorationDef[] = [
  // Le Toit
  { id: 'toit_grill_place', venue: 'toit', nom: 'Grand grill', description: 'Une place de plus sur le grill.', couts: [60, 160], effet: { type: 'emplacements', poste: 'grill' } },
  { id: 'toit_grill_vite', venue: 'toit', nom: 'Fonte chauffée', description: 'Les steaks cuisent 15 % plus vite.', couts: [50, 120, 220], effet: { type: 'vitesse', poste: 'grill' } },
  { id: 'toit_friteuse', venue: 'toit', nom: 'Double panier', description: 'Une place de plus dans la friteuse.', couts: [80], effet: { type: 'emplacements', poste: 'friteuse' } },
  { id: 'toit_boissons', venue: 'toit', nom: 'Fontaine double', description: 'Deux limonades à la fois.', couts: [70], effet: { type: 'emplacements', poste: 'boissons' } },
  { id: 'toit_assiette', venue: 'toit', nom: 'Assiette en plus', description: 'Une assiette de plus sur le comptoir.', couts: [120], effet: { type: 'assiettes' } },
  { id: 'toit_deco', venue: 'toit', nom: 'Guirlandes', description: 'Les clients patientent 10 % plus longtemps.', couts: [60, 140, 260], effet: { type: 'patience' } },
  // Le Marché flottant
  { id: 'marche_marmite', venue: 'marche', nom: 'Marmite géante', description: 'Une place de plus dans la marmite.', couts: [140], effet: { type: 'emplacements', poste: 'marmite' } },
  { id: 'marche_marmite_vite', venue: 'marche', nom: 'Bouillon vif', description: 'Les nouilles cuisent 15 % plus vite.', couts: [110, 220], effet: { type: 'vitesse', poste: 'marmite' } },
  { id: 'marche_friteuse', venue: 'marche', nom: 'Bain d’huile', description: 'Une place de plus dans la friteuse.', couts: [150], effet: { type: 'emplacements', poste: 'friteuse' } },
  { id: 'marche_bbq', venue: 'marche', nom: 'Braises ardentes', description: 'Les brochettes cuisent 15 % plus vite.', couts: [120, 240], effet: { type: 'vitesse', poste: 'barbecue' } },
  { id: 'marche_minuteur', venue: 'marche', nom: 'Sablier', description: 'Les fritures brûlent 40 % moins vite.', couts: [130], effet: { type: 'brulure' } },
  { id: 'marche_deco', venue: 'marche', nom: 'Lanternes', description: 'Les clients patientent 10 % plus longtemps.', couts: [120, 240, 380], effet: { type: 'patience' } },
  // La Gare des Nuages
  { id: 'gare_crepiere', venue: 'gare', nom: 'Seconde billig', description: 'Une place de plus sur la crêpière.', couts: [200], effet: { type: 'emplacements', poste: 'crepiere' } },
  { id: 'gare_crepiere_vite', venue: 'gare', nom: 'Pâte légère', description: 'Les crêpes cuisent 15 % plus vite.', couts: [160, 300], effet: { type: 'vitesse', poste: 'crepiere' } },
  { id: 'gare_expresso', venue: 'gare', nom: 'Percolateur pro', description: 'Une tasse de plus à la fois.', couts: [180], effet: { type: 'emplacements', poste: 'expresso' } },
  { id: 'gare_assiette', venue: 'gare', nom: 'Assiette en plus', description: 'Une assiette de plus sur le comptoir.', couts: [260], effet: { type: 'assiettes' } },
  { id: 'gare_minuteur', venue: 'gare', nom: 'Minuteur', description: 'Les crêpes brûlent 40 % moins vite.', couts: [170], effet: { type: 'brulure' } },
  { id: 'gare_deco', venue: 'gare', nom: 'Verrière fleurie', description: 'Les clients patientent 10 % plus longtemps.', couts: [180, 320, 480], effet: { type: 'patience' } },
];

export function amelioration(id: string): AmeliorationDef {
  const a = AMELIORATIONS.find((x) => x.id === id);
  if (!a) throw new Error(`Amélioration inconnue : ${id}`);
  return a;
}
