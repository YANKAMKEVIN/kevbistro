import type { NiveauDef } from '../types';

const TOUS = ['brique', 'pivoine', 'gus', 'lune', 'bobine', 'zephyr', 'tortille', 'mimi'];

export const NIVEAUX: readonly NiveauDef[] = [
  // ——— Le Toit ———
  {
    id: 'toit-1', venue: 'toit', numero: 1, titre: 'Premier service', clients: 6, patience: 40, arrivee: [7, 10],
    plats: [{ id: 'burger', poids: 3 }, { id: 'cheese', poids: 2 }], accompagnements: [], maxAccompagnements: 0, chanceAccompagnement: 0,
    etoiles: [45, 70, 85], clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille'], graine: 101, tutoriel: true,
    intro: 'Ce soir, le Kevbistro ouvre sur les toits ! Grille les steaks, monte les burgers et sers les habitués.',
    scenario: [
      { plat: 'burger', accompagnements: [] },
      { plat: 'cheese', accompagnements: [] },
    ],
  },
  {
    id: 'toit-2', venue: 'toit', numero: 2, titre: 'Ça frit !', clients: 8, patience: 38, arrivee: [6, 9],
    plats: [{ id: 'burger', poids: 2 }, { id: 'cheese', poids: 3 }], accompagnements: ['frites'], maxAccompagnements: 1, chanceAccompagnement: 0.6,
    etoiles: [85, 125, 160], clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille', 'bobine'], graine: 102,
    intro: 'Nouveau : la friteuse ! Les frites se servent directement au client. Attention, elles brûlent.',
  },
  {
    id: 'toit-3', venue: 'toit', numero: 3, titre: 'Soif de zinc', clients: 10, patience: 36, arrivee: [5.5, 8],
    plats: [{ id: 'burger', poids: 1 }, { id: 'cheese', poids: 2 }, { id: 'fraicheur', poids: 2 }], accompagnements: ['frites', 'limonade'], maxAccompagnements: 1, chanceAccompagnement: 0.7,
    etoiles: [140, 200, 250], clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille', 'bobine', 'gus'], graine: 103,
    intro: 'Nouveau : la limonade et le Burger Fraîcheur (salade + tomate).',
  },
  {
    id: 'toit-4', venue: 'toit', numero: 4, titre: 'Coup de feu', clients: 12, patience: 34, arrivee: [5, 7.5],
    plats: [{ id: 'cheese', poids: 2 }, { id: 'fraicheur', poids: 2 }, { id: 'grand_kev', poids: 1 }], accompagnements: ['frites', 'limonade'], maxAccompagnements: 2, chanceAccompagnement: 0.7,
    etoiles: [185, 270, 340], clientsPossibles: TOUS.filter((c) => c !== 'mimi'), graine: 104,
    intro: 'Le Grand Kev arrive à la carte ! Remplis la jauge de flamme puis déclenche le COUP DE FEU.',
  },
  {
    id: 'toit-5', venue: 'toit', numero: 5, titre: 'La star du toit', clients: 14, patience: 33, arrivee: [4.5, 7],
    plats: [{ id: 'burger', poids: 1 }, { id: 'cheese', poids: 2 }, { id: 'fraicheur', poids: 2 }, { id: 'grand_kev', poids: 2 }], accompagnements: ['frites', 'limonade'], maxAccompagnements: 2, chanceAccompagnement: 0.8,
    etoiles: [245, 355, 445], clientsPossibles: TOUS, graine: 105,
    intro: 'Mimi Paillettes est en ville. Elle est pressée, mais ses pourboires valent de l’or.',
  },
  // ——— Le Marché flottant ———
  {
    id: 'marche-1', venue: 'marche', numero: 1, titre: 'Lanternes allumées', clients: 8, patience: 40, arrivee: [6.5, 9],
    plats: [{ id: 'ramen', poids: 3 }, { id: 'ramen_oeuf', poids: 2 }], accompagnements: [], maxAccompagnements: 0, chanceAccompagnement: 0,
    etoiles: [75, 105, 135], clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille', 'bobine'], graine: 201,
    intro: 'Bienvenue sur le bateau-cantine ! Pose un bol de bouillon, ajoute les nouilles cuites et les garnitures.',
  },
  {
    id: 'marche-2', venue: 'marche', numero: 2, titre: 'Croustillant', clients: 10, patience: 38, arrivee: [6, 8.5],
    plats: [{ id: 'ramen', poids: 1 }, { id: 'ramen_oeuf', poids: 2 }, { id: 'ramen_tempura', poids: 2 }], accompagnements: ['the_glace'], maxAccompagnements: 1, chanceAccompagnement: 0.5,
    etoiles: [130, 185, 235], clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille', 'bobine', 'zephyr'], graine: 202,
    intro: 'Nouveau : la tempura de crevettes, frite à point. Et du thé glacé pour les assoiffés.',
  },
  {
    id: 'marche-3', venue: 'marche', numero: 3, titre: 'Braises du canal', clients: 12, patience: 36, arrivee: [5.5, 8],
    plats: [{ id: 'ramen_oeuf', poids: 2 }, { id: 'ramen_tempura', poids: 2 }], accompagnements: ['brochette', 'the_glace'], maxAccompagnements: 1, chanceAccompagnement: 0.7,
    etoiles: [190, 275, 345], clientsPossibles: TOUS.filter((c) => c !== 'mimi'), graine: 203,
    intro: 'Nouveau : le barbecue à brochettes. Surveille les braises !',
  },
  {
    id: 'marche-4', venue: 'marche', numero: 4, titre: 'Le Grand Bol', clients: 14, patience: 35, arrivee: [5, 7.5],
    plats: [{ id: 'ramen_oeuf', poids: 2 }, { id: 'ramen_tempura', poids: 2 }, { id: 'grand_bol', poids: 1 }], accompagnements: ['brochette', 'the_glace'], maxAccompagnements: 2, chanceAccompagnement: 0.7,
    etoiles: [280, 405, 510], clientsPossibles: TOUS, graine: 204,
    intro: 'Le Grand Bol : nouilles, œuf, tempura et ciboule. Le plat signature du canal.',
  },
  {
    id: 'marche-5', venue: 'marche', numero: 5, titre: 'Nuit des lanternes', clients: 16, patience: 34, arrivee: [4.5, 7],
    plats: [{ id: 'ramen', poids: 1 }, { id: 'ramen_oeuf', poids: 2 }, { id: 'ramen_tempura', poids: 2 }, { id: 'grand_bol', poids: 2 }], accompagnements: ['brochette', 'the_glace'], maxAccompagnements: 2, chanceAccompagnement: 0.8,
    etoiles: [320, 465, 585], clientsPossibles: TOUS, graine: 205,
    intro: 'Tout le marché est venu pour la fête. Garde ton sang-froid !',
  },
  // ——— La Gare des Nuages ———
  {
    id: 'gare-1', venue: 'gare', numero: 1, titre: 'Premier tramway', clients: 10, patience: 40, arrivee: [6, 8.5],
    plats: [{ id: 'crepe_choco', poids: 3 }, { id: 'crepe_fraise', poids: 2 }], accompagnements: ['cafe'], maxAccompagnements: 1, chanceAccompagnement: 0.4,
    etoiles: [100, 140, 180], clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille', 'bobine', 'zephyr'], graine: 301,
    intro: 'Au-dessus des nuages, la crêpe cuite sert de base : pose-la sur une assiette, puis garnis.',
  },
  {
    id: 'gare-2', venue: 'gare', numero: 2, titre: 'Caramba !', clients: 12, patience: 38, arrivee: [5.5, 8],
    plats: [{ id: 'crepe_choco', poids: 1 }, { id: 'crepe_fraise', poids: 2 }, { id: 'crepe_banane', poids: 2 }], accompagnements: ['cafe', 'chocolat_chaud'], maxAccompagnements: 1, chanceAccompagnement: 0.6,
    etoiles: [155, 225, 280], clientsPossibles: TOUS.filter((c) => c !== 'mimi'), graine: 302,
    intro: 'Nouveau : la Crêpe Caramba (banane + caramel) et le chocolat chaud.',
  },
  {
    id: 'gare-3', venue: 'gare', numero: 3, titre: 'Mer de nuages', clients: 14, patience: 36, arrivee: [5, 7.5],
    plats: [{ id: 'crepe_fraise', poids: 2 }, { id: 'crepe_banane', poids: 2 }, { id: 'nuageuse', poids: 2 }], accompagnements: ['cafe', 'chocolat_chaud'], maxAccompagnements: 1, chanceAccompagnement: 0.7,
    etoiles: [240, 345, 435], clientsPossibles: TOUS, graine: 303,
    intro: 'La Nuageuse : glace vanille, chocolat et chantilly. Légère comme l’aube.',
  },
  {
    id: 'gare-4', venue: 'gare', numero: 4, titre: 'Heure de pointe', clients: 16, patience: 35, arrivee: [4.5, 7],
    plats: [{ id: 'crepe_choco', poids: 1 }, { id: 'crepe_banane', poids: 2 }, { id: 'nuageuse', poids: 2 }, { id: 'gourmande', poids: 1 }], accompagnements: ['cafe', 'chocolat_chaud'], maxAccompagnements: 2, chanceAccompagnement: 0.7,
    etoiles: [290, 420, 530], clientsPossibles: TOUS, graine: 304,
    intro: 'Les voyageurs se pressent sur le quai. L’Aube Gourmande rejoint la carte.',
  },
  {
    id: 'gare-5', venue: 'gare', numero: 5, titre: 'Le grand banquet', clients: 18, patience: 34, arrivee: [4.2, 6.5],
    plats: [{ id: 'crepe_fraise', poids: 2 }, { id: 'crepe_banane', poids: 2 }, { id: 'nuageuse', poids: 2 }, { id: 'gourmande', poids: 2 }], accompagnements: ['cafe', 'chocolat_chaud'], maxAccompagnements: 2, chanceAccompagnement: 0.8,
    etoiles: [330, 480, 600], clientsPossibles: TOUS, graine: 305,
    intro: 'Le banquet final de la Gare des Nuages. Montre à toute la ville ce qu’est un vrai coup de feu !',
  },
];

export function niveau(id: string): NiveauDef {
  const n = NIVEAUX.find((x) => x.id === id);
  if (!n) throw new Error(`Niveau inconnu : ${id}`);
  return n;
}

export function niveauSuivant(id: string): NiveauDef | undefined {
  const i = NIVEAUX.findIndex((x) => x.id === id);
  return i >= 0 ? NIVEAUX[i + 1] : undefined;
}
