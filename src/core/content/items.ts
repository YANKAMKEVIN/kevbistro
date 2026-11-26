import type { ItemDef, ItemId } from '../types';

const BRULE = 'brightness(0.35) saturate(0.4)';

const LISTE: readonly ItemDef[] = [
  // Le Toit (burgers)
  { id: 'pain', nom: 'Pain', role: 'base', sprite: 'pain_bas' },
  { id: 'steak_cru', nom: 'Steak cru', role: 'brut', sprite: 'steak_cru' },
  { id: 'steak', nom: 'Steak grillé', role: 'garniture', sprite: 'steak_cuit' },
  { id: 'steak_brule', nom: 'Steak brûlé', role: 'rate', sprite: 'steak_brule' },
  { id: 'fromage', nom: 'Cheddar', role: 'garniture', sprite: 'fromage' },
  { id: 'salade', nom: 'Salade', role: 'garniture', sprite: 'salade' },
  { id: 'tomate', nom: 'Tomate', role: 'garniture', sprite: 'tomate' },
  { id: 'patates', nom: 'Pommes de terre', role: 'brut', sprite: 'patates' },
  { id: 'frites', nom: 'Frites', role: 'accompagnement', sprite: 'frites' },
  { id: 'frites_brulees', nom: 'Frites brûlées', role: 'rate', sprite: 'frites_brulees' },
  { id: 'verre_limonade', nom: 'Verre', role: 'brut', sprite: 'limonade', filtre: 'saturate(0) opacity(0.55)' },
  { id: 'limonade', nom: 'Limonade', role: 'accompagnement', sprite: 'limonade' },
  // Le Marché flottant (nouilles)
  { id: 'bol', nom: 'Bol de bouillon', role: 'base', sprite: 'bol_bouillon' },
  { id: 'nouilles_crues', nom: 'Nouilles crues', role: 'brut', sprite: 'nouilles_crues' },
  { id: 'nouilles', nom: 'Nouilles', role: 'garniture', sprite: 'nouilles_cuites' },
  { id: 'oeuf', nom: 'Œuf mollet', role: 'garniture', sprite: 'oeuf' },
  { id: 'ciboule', nom: 'Ciboule', role: 'garniture', sprite: 'ciboule' },
  { id: 'crevette_crue', nom: 'Crevettes crues', role: 'brut', sprite: 'crevette_crue' },
  { id: 'tempura', nom: 'Tempura', role: 'garniture', sprite: 'tempura' },
  { id: 'tempura_brulee', nom: 'Tempura brûlée', role: 'rate', sprite: 'tempura_brulee' },
  { id: 'brochette_crue', nom: 'Brochette crue', role: 'brut', sprite: 'brochette_crue' },
  { id: 'brochette', nom: 'Brochette', role: 'accompagnement', sprite: 'brochette' },
  { id: 'brochette_brulee', nom: 'Brochette brûlée', role: 'rate', sprite: 'brochette', filtre: BRULE },
  { id: 'verre_the', nom: 'Verre', role: 'brut', sprite: 'the_glace', filtre: 'saturate(0) opacity(0.55)' },
  { id: 'the_glace', nom: 'Thé glacé', role: 'accompagnement', sprite: 'the_glace' },
  // La Gare des Nuages (crêpes)
  { id: 'pate', nom: 'Pâte à crêpe', role: 'brut', sprite: 'pate' },
  { id: 'crepe', nom: 'Crêpe', role: 'base', sprite: 'crepe' },
  { id: 'crepe_brulee', nom: 'Crêpe brûlée', role: 'rate', sprite: 'crepe_brulee' },
  { id: 'chocolat', nom: 'Chocolat', role: 'garniture', sprite: 'chocolat' },
  { id: 'fraises', nom: 'Fraises', role: 'garniture', sprite: 'fraises' },
  { id: 'chantilly', nom: 'Chantilly', role: 'garniture', sprite: 'chantilly' },
  { id: 'banane', nom: 'Banane', role: 'garniture', sprite: 'banane' },
  { id: 'caramel', nom: 'Caramel', role: 'garniture', sprite: 'caramel' },
  { id: 'glace', nom: 'Glace vanille', role: 'garniture', sprite: 'glace' },
  { id: 'tasse_cafe', nom: 'Tasse', role: 'brut', sprite: 'tasse_vide' },
  { id: 'cafe', nom: 'Café crème', role: 'accompagnement', sprite: 'cafe' },
  { id: 'tasse_choco', nom: 'Grande tasse', role: 'brut', sprite: 'tasse_vide', filtre: 'sepia(0.6) hue-rotate(-20deg)' },
  { id: 'chocolat_chaud', nom: 'Chocolat chaud', role: 'accompagnement', sprite: 'chocolat_chaud' },
];

export const ITEMS: Readonly<Record<ItemId, ItemDef>> = Object.fromEntries(LISTE.map((i) => [i.id, i]));

export function item(id: ItemId): ItemDef {
  const def = ITEMS[id];
  if (!def) throw new Error(`Objet inconnu : ${id}`);
  return def;
}
