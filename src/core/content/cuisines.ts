import type { CuisineDef, VenueId } from '../types';

const TOIT: CuisineDef = {
  venue: 'toit',
  sources: [
    { id: 'src_pain', item: 'pain' },
    { id: 'src_steak', item: 'steak_cru' },
    { id: 'src_fromage', item: 'fromage' },
    { id: 'src_salade', item: 'salade' },
    { id: 'src_tomate', item: 'tomate' },
    { id: 'src_patates', item: 'patates' },
    { id: 'src_limonade', item: 'verre_limonade' },
  ],
  postes: [
    {
      id: 'grill', nom: 'Grill', sprite: 'grill', emplacements: 2,
      cuissons: [{ entree: 'steak_cru', sortie: 'steak', duree: 5, brule: { apres: 6, sortie: 'steak_brule' } }],
    },
    {
      id: 'friteuse', nom: 'Friteuse', sprite: 'friteuse', emplacements: 1,
      cuissons: [{ entree: 'patates', sortie: 'frites', duree: 4, brule: { apres: 7, sortie: 'frites_brulees' } }],
    },
    {
      id: 'boissons', nom: 'Fontaine', sprite: 'distributeur', emplacements: 1,
      cuissons: [{ entree: 'verre_limonade', sortie: 'limonade', duree: 2.5 }],
    },
  ],
  plats: [
    { id: 'burger', nom: 'Burger du Toit', base: 'pain', garnitures: ['steak'], prix: 8 },
    { id: 'cheese', nom: 'Cheese Zinc', base: 'pain', garnitures: ['steak', 'fromage'], prix: 10 },
    { id: 'fraicheur', nom: 'Burger Fraîcheur', base: 'pain', garnitures: ['steak', 'salade', 'tomate'], prix: 12 },
    { id: 'grand_kev', nom: 'Le Grand Kev', base: 'pain', garnitures: ['steak', 'fromage', 'salade', 'tomate'], prix: 15 },
  ],
  accompagnements: [
    { item: 'frites', prix: 4 },
    { item: 'limonade', prix: 3 },
  ],
  ordreEmpilement: ['salade', 'tomate', 'steak', 'fromage'],
};

const MARCHE: CuisineDef = {
  venue: 'marche',
  sources: [
    { id: 'src_bol', item: 'bol' },
    { id: 'src_nouilles', item: 'nouilles_crues' },
    { id: 'src_oeuf', item: 'oeuf' },
    { id: 'src_ciboule', item: 'ciboule' },
    { id: 'src_crevette', item: 'crevette_crue' },
    { id: 'src_brochette', item: 'brochette_crue' },
    { id: 'src_the', item: 'verre_the' },
  ],
  postes: [
    {
      id: 'marmite', nom: 'Marmite', sprite: 'marmite', emplacements: 2,
      cuissons: [{ entree: 'nouilles_crues', sortie: 'nouilles', duree: 4.5 }],
    },
    {
      id: 'friteuse', nom: 'Friteuse', sprite: 'friteuse', emplacements: 1,
      cuissons: [{ entree: 'crevette_crue', sortie: 'tempura', duree: 4, brule: { apres: 6, sortie: 'tempura_brulee' } }],
    },
    {
      id: 'barbecue', nom: 'Barbecue', sprite: 'barbecue', emplacements: 2,
      cuissons: [{ entree: 'brochette_crue', sortie: 'brochette', duree: 5.5, brule: { apres: 6, sortie: 'brochette_brulee' } }],
    },
    {
      id: 'boissons', nom: 'Fontaine', sprite: 'distributeur', emplacements: 1,
      cuissons: [{ entree: 'verre_the', sortie: 'the_glace', duree: 2.5 }],
    },
  ],
  plats: [
    { id: 'ramen', nom: 'Bol du Canal', base: 'bol', garnitures: ['nouilles'], prix: 9 },
    { id: 'ramen_oeuf', nom: 'Bol Lanterne', base: 'bol', garnitures: ['nouilles', 'oeuf', 'ciboule'], prix: 12 },
    { id: 'ramen_tempura', nom: 'Bol Croustillant', base: 'bol', garnitures: ['nouilles', 'tempura'], prix: 13 },
    { id: 'grand_bol', nom: 'Le Grand Bol', base: 'bol', garnitures: ['nouilles', 'oeuf', 'tempura', 'ciboule'], prix: 17 },
  ],
  accompagnements: [
    { item: 'brochette', prix: 5 },
    { item: 'the_glace', prix: 3 },
  ],
  ordreEmpilement: ['nouilles', 'oeuf', 'tempura', 'ciboule'],
};

const GARE: CuisineDef = {
  venue: 'gare',
  sources: [
    { id: 'src_pate', item: 'pate' },
    { id: 'src_chocolat', item: 'chocolat' },
    { id: 'src_fraises', item: 'fraises' },
    { id: 'src_chantilly', item: 'chantilly' },
    { id: 'src_banane', item: 'banane' },
    { id: 'src_caramel', item: 'caramel' },
    { id: 'src_glace', item: 'glace' },
    { id: 'src_cafe', item: 'tasse_cafe' },
    { id: 'src_choco', item: 'tasse_choco' },
  ],
  postes: [
    {
      id: 'crepiere', nom: 'Crêpière', sprite: 'crepiere', emplacements: 2,
      cuissons: [{ entree: 'pate', sortie: 'crepe', duree: 4, brule: { apres: 5, sortie: 'crepe_brulee' } }],
    },
    {
      id: 'expresso', nom: 'Percolateur', sprite: 'expresso', emplacements: 2,
      cuissons: [
        { entree: 'tasse_cafe', sortie: 'cafe', duree: 3 },
        { entree: 'tasse_choco', sortie: 'chocolat_chaud', duree: 3.5 },
      ],
    },
  ],
  plats: [
    { id: 'crepe_choco', nom: 'Crêpe Cacao', base: 'crepe', garnitures: ['chocolat'], prix: 8 },
    { id: 'crepe_fraise', nom: 'Crêpe Nuage Rose', base: 'crepe', garnitures: ['fraises', 'chantilly'], prix: 11 },
    { id: 'crepe_banane', nom: 'Crêpe Caramba', base: 'crepe', garnitures: ['banane', 'caramel'], prix: 11 },
    { id: 'nuageuse', nom: 'La Nuageuse', base: 'crepe', garnitures: ['glace', 'chocolat', 'chantilly'], prix: 14 },
    { id: 'gourmande', nom: "L'Aube Gourmande", base: 'crepe', garnitures: ['fraises', 'banane', 'chocolat', 'chantilly'], prix: 16 },
  ],
  accompagnements: [
    { item: 'cafe', prix: 3 },
    { item: 'chocolat_chaud', prix: 4 },
  ],
  ordreEmpilement: ['banane', 'fraises', 'glace', 'chocolat', 'caramel', 'chantilly'],
};

export const CUISINES: Readonly<Record<VenueId, CuisineDef>> = { toit: TOIT, marche: MARCHE, gare: GARE };
