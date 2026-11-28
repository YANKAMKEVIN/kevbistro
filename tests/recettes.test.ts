import { describe, expect, it } from 'vitest';
import { CUISINES } from '../src/core/content/cuisines';
import { item } from '../src/core/content/items';
import { NIVEAUX, niveau } from '../src/core/content/niveaux';
import { appliquer, assiettePourGarniture } from '../src/core/sim/actions';
import type { Partie } from '../src/core/sim/etat';
import {
  correspond, entreePour, garnitureCompatible, objetsUtiles, peutDevenir, platDef, posteDef, posteQuiCuit,
  prixAccompagnement, produitEmplacement,
} from '../src/core/sim/regles';
import type { ItemId, PlatDef, VenueId } from '../src/core/types';
import { attendre, partieAvecClient } from './aides';

const PREMIER: Record<VenueId, string> = { toit: 'toit-3', marche: 'marche-1', gare: 'gare-1' };

function partiePour(venue: VenueId, plat: string, accompagnements: ItemId[] = []): Partie {
  return partieAvecClient(plat, accompagnements, { ...niveau(PREMIER[venue]), clients: 1, arrivee: [100, 100], scenario: [{ plat, accompagnements }], tutoriel: false });
}

/** Amène un objet (cru, cuit ou tiré d'une source) là où le jeu le place, comme le ferait le joueur. */
function produire(p: Partie, objet: ItemId): void {
  const source = p.cuisine.sources.find((s) => s.item === objet);
  if (source) {
    expect(appliquer(p, { type: 'source', id: source.id }), `source ${objet}`).toBe(true);
    return;
  }
  const src = entreePour(p.cuisine, objet);
  if (!src) throw new Error(`Objet impossible à produire : ${objet}`);
  const brut = p.cuisine.sources.find((s) => s.item === src.cuisson.entree);
  expect(brut, `source de ${src.cuisson.entree}`).toBeDefined();
  expect(appliquer(p, { type: 'source', id: brut!.id })).toBe(true);
  attendre(p, src.cuisson.duree + 0.05);
  const poste = p.postes.find((x) => x.id === src.poste.id)!;
  const index = poste.emplacements.findIndex((e) => produitEmplacement(p, poste, e) === objet);
  expect(index, `${objet} prêt`).toBeGreaterThanOrEqual(0);
  expect(appliquer(p, { type: 'emplacement', poste: poste.id, index })).toBe(true);
}

function monter(p: Partie, plat: PlatDef, ordre: readonly ItemId[] = plat.garnitures): void {
  produire(p, plat.base);
  for (const g of ordre) produire(p, g);
}

describe('chaque recette de chaque lieu se prépare et se sert', () => {
  for (const venue of ['toit', 'marche', 'gare'] as const) {
    for (const plat of CUISINES[venue].plats) {
      it(`${venue} : ${plat.nom}`, () => {
        const p = partiePour(venue, plat.id);
        monter(p, plat);
        const a = p.assiettes.find((x) => x.base !== null)!;
        expect(correspond(a, plat)).toBe(true);
        const avant = p.pieces;
        expect(appliquer(p, { type: 'assiette', index: p.assiettes.indexOf(a) })).toBe(true);
        expect(p.servis).toBe(1);
        expect(p.pieces - avant).toBeGreaterThanOrEqual(plat.prix);
      });
    }
  }

  it('l’ordre des garnitures n’a pas d’importance', () => {
    const plat = platDef(CUISINES.gare, 'gourmande');
    const p = partiePour('gare', plat.id);
    monter(p, plat, [...plat.garnitures].reverse());
    expect(appliquer(p, { type: 'assiette', index: 0 })).toBe(true);
    expect(p.servis).toBe(1);
  });

  for (const venue of ['toit', 'marche', 'gare'] as const) {
    for (const acc of CUISINES[venue].accompagnements) {
      it(`${venue} : l’accompagnement ${item(acc.item).nom} se sert directement`, () => {
        const plat = CUISINES[venue].plats[0]!;
        const p = partiePour(venue, plat.id, [acc.item]);
        produire(p, acc.item);
        const c = p.sieges.find((x) => x)!;
        expect(c.commande.accServis).toEqual([true]);
        expect(p.servis).toBe(0); // le plat manque encore
        monter(p, plat);
        appliquer(p, { type: 'assiette', index: 0 });
        expect(p.servis).toBe(1);
        expect(p.pieces).toBeGreaterThanOrEqual(plat.prix + acc.prix);
      });
    }
  }
});

describe('règles des assiettes', () => {
  const burger = platDef(CUISINES.toit, 'burger');
  const cheese = platDef(CUISINES.toit, 'cheese');

  it('correspond exige la base et exactement les garnitures', () => {
    expect(correspond({ base: 'pain', garnitures: ['steak'] }, burger)).toBe(true);
    expect(correspond({ base: 'pain', garnitures: ['fromage', 'steak'] }, cheese)).toBe(true);
    expect(correspond({ base: 'pain', garnitures: ['steak', 'fromage'] }, burger)).toBe(false);
    expect(correspond({ base: 'pain', garnitures: [] }, burger)).toBe(false);
    expect(correspond({ base: null, garnitures: ['steak'] }, burger)).toBe(false);
    expect(correspond({ base: 'bol', garnitures: ['steak'] }, burger)).toBe(false);
  });

  it('peutDevenir accepte une assiette vide ou en cours, refuse une garniture en trop', () => {
    expect(peutDevenir({ base: null, garnitures: [] }, cheese)).toBe(true);
    expect(peutDevenir({ base: 'pain', garnitures: ['fromage'] }, cheese)).toBe(true);
    expect(peutDevenir({ base: 'pain', garnitures: ['salade'] }, cheese)).toBe(false);
    expect(peutDevenir({ base: 'bol', garnitures: [] }, cheese)).toBe(false);
  });

  it('une garniture n’est compatible qu’avec la base d’un plat qui l’utilise', () => {
    expect(garnitureCompatible(CUISINES.toit, 'pain', 'fromage')).toBe(true);
    expect(garnitureCompatible(CUISINES.toit, 'pain', 'oeuf')).toBe(false);
    expect(garnitureCompatible(CUISINES.marche, 'bol', 'tempura')).toBe(true);
    expect(garnitureCompatible(CUISINES.gare, 'crepe', 'caramel')).toBe(true);
  });

  it('une même garniture ne va jamais deux fois sur la même assiette', () => {
    const p = partiePour('toit', 'cheese');
    appliquer(p, { type: 'source', id: 'src_pain' });
    expect(appliquer(p, { type: 'source', id: 'src_fromage' })).toBe(true);
    expect(appliquer(p, { type: 'source', id: 'src_fromage' })).toBe(false);
    expect(p.assiettes[0]!.garnitures).toEqual(['fromage']);
  });

  it('une deuxième garniture identique passe sur une autre assiette commencée', () => {
    const p = partiePour('toit', 'cheese');
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_fromage' });
    appliquer(p, { type: 'source', id: 'src_fromage' });
    expect(p.assiettes.filter((a) => a.garnitures.includes('fromage'))).toHaveLength(2);
  });

  it('la garniture préfère une assiette qui peut encore devenir un plat attendu', () => {
    const p = partiePour('toit', 'cheese');
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_salade' }); // assiette 0 : pain + salade (inutile pour un cheese)
    appliquer(p, { type: 'source', id: 'src_pain' }); // assiette 1 : pain seul
    expect(assiettePourGarniture(p, 'fromage')).toBe(1);
  });

  it('la base se pose sur l’assiette vide sélectionnée', () => {
    const p = partiePour('toit', 'burger');
    appliquer(p, { type: 'assiette', index: 2 });
    expect(p.selection).toBe(2);
    appliquer(p, { type: 'source', id: 'src_pain' });
    expect(p.assiettes[2]!.base).toBe('pain');
    expect(p.assiettes[0]!.base).toBeNull();
  });

  it('plus d’assiette libre : la base est refusée avec un événement d’erreur', () => {
    const p = partiePour('toit', 'burger');
    for (let i = 0; i < p.assiettes.length; i++) expect(appliquer(p, { type: 'source', id: 'src_pain' })).toBe(true);
    p.evenements.length = 0;
    expect(appliquer(p, { type: 'source', id: 'src_pain' })).toBe(false);
    expect(p.evenements).toContainEqual({ type: 'erreur', cible: 'src_pain' });
  });

  it('une crêpe cuite sans assiette libre reste sur la crêpière', () => {
    const p = partiePour('gare', 'crepe_choco');
    for (let i = 0; i < p.assiettes.length; i++) p.assiettes[i]!.base = 'crepe';
    appliquer(p, { type: 'source', id: 'src_pate' });
    attendre(p, 4.1);
    expect(appliquer(p, { type: 'emplacement', poste: 'crepiere', index: 0 })).toBe(false);
    expect(p.postes.find((x) => x.id === 'crepiere')!.emplacements[0]!.entree).toBe('pate');
  });

  it('un accompagnement que personne n’attend reste sur le poste', () => {
    const p = partiePour('toit', 'burger');
    appliquer(p, { type: 'source', id: 'src_limonade' });
    attendre(p, 2.6);
    expect(appliquer(p, { type: 'emplacement', poste: 'boissons', index: 0 })).toBe(false);
    expect(p.postes.find((x) => x.id === 'boissons')!.emplacements[0]!.entree).toBe('verre_limonade');
  });

  it('une source inconnue ou un emplacement inexistant sont refusés sans planter', () => {
    const p = partiePour('toit', 'burger');
    expect(appliquer(p, { type: 'source', id: 'src_inconnue' })).toBe(false);
    expect(appliquer(p, { type: 'emplacement', poste: 'four', index: 0 })).toBe(false);
    expect(appliquer(p, { type: 'emplacement', poste: 'grill', index: 9 })).toBe(false);
    expect(appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 })).toBe(false); // vide
    expect(appliquer(p, { type: 'assiette', index: 42 })).toBe(false);
  });

  it('toucher une assiette vide la sélectionne puis la désélectionne', () => {
    const p = partiePour('toit', 'burger');
    appliquer(p, { type: 'assiette', index: 1 });
    expect(p.selection).toBe(1);
    appliquer(p, { type: 'assiette', index: 1 });
    expect(p.selection).toBeNull();
  });

  it('servir l’assiette sélectionnée efface la sélection', () => {
    const p = partiePour('toit', 'burger');
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'assiette', index: 0 }); // pas encore prête : sélectionnée
    expect(p.selection).toBe(0);
    produire(p, 'steak');
    appliquer(p, { type: 'assiette', index: 0 });
    expect(p.servis).toBe(1);
    expect(p.selection).toBeNull();
  });
});

describe('données des cuisines', () => {
  it('chaque ingrédient brut a exactement un poste qui le cuit', () => {
    for (const c of Object.values(CUISINES)) {
      for (const s of c.sources) {
        if (item(s.item).role !== 'brut') continue;
        expect(posteQuiCuit(c, s.item), s.item).toBeDefined();
        expect(c.postes.filter((p) => p.cuissons.some((cu) => cu.entree === s.item))).toHaveLength(1);
      }
    }
  });

  it('les produits brûlés sont bien des ratés', () => {
    for (const c of Object.values(CUISINES)) {
      for (const p of c.postes) for (const cu of p.cuissons) if (cu.brule) expect(item(cu.brule.sortie).role).toBe('rate');
    }
  });

  it('les prix des accompagnements sont connus, 0 pour un objet qui n’en est pas un', () => {
    expect(prixAccompagnement(CUISINES.toit, 'frites')).toBe(4);
    expect(prixAccompagnement(CUISINES.toit, 'steak')).toBe(0);
  });

  it('posteDef et platDef signalent un identifiant inconnu', () => {
    expect(() => posteDef(CUISINES.toit, 'four')).toThrow(/Poste inconnu/);
    expect(() => platDef(CUISINES.toit, 'pizza')).toThrow(/Plat inconnu/);
  });

  it('chaque niveau n’affiche que des objets disponibles dans sa cuisine', () => {
    for (const n of NIVEAUX) {
      const c = CUISINES[n.venue];
      const utiles = objetsUtiles(c, n.plats.map((x) => x.id), n.accompagnements);
      for (const objet of utiles) {
        const dispo = c.sources.some((s) => s.item === objet) || entreePour(c, objet) !== undefined;
        expect(dispo, `${n.id} : ${objet}`).toBe(true);
      }
    }
  });
});
