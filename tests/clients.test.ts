import { describe, expect, it } from 'vitest';
import { CLIENTS } from '../src/core/content/clients';
import { niveau } from '../src/core/content/niveaux';
import { appliquer } from '../src/core/sim/actions';
import { BONUS_PATIENCE, COEURS, creerPartie, DUREE_ARRIVEE, DUREE_DEPART, SIEGES } from '../src/core/sim/etat';
import type { ClientEtat, Partie } from '../src/core/sim/etat';
import { clientsEnAttente } from '../src/core/sim/regles';
import { avancer } from '../src/core/sim/tick';
import type { NiveauDef } from '../src/core/types';
import { attendre, partieAvecClient } from './aides';

const assis = (p: Partie): ClientEtat[] => p.sieges.filter((c): c is ClientEtat => c !== null);
const seul = (p: Partie): ClientEtat => {
  const c = assis(p)[0];
  if (!c) throw new Error('aucun client');
  return c;
};

/** Niveau de test : nombreux clients qui arrivent très vite. */
function niveauBonde(base: Partial<NiveauDef> = {}): NiveauDef {
  return { ...niveau('toit-3'), clients: 10, arrivee: [0.1, 0.1], tutoriel: false, scenario: undefined, ...base };
}

describe('arrivée et départ des clients', () => {
  it('le premier client arrive après 1,5 s (2,5 s au tutoriel)', () => {
    const p = creerPartie(niveau('toit-2'));
    attendre(p, 1.4);
    expect(assis(p)).toHaveLength(0);
    attendre(p, 0.2);
    expect(assis(p)).toHaveLength(1);
    const t = creerPartie(niveau('toit-1'));
    attendre(t, 2.4);
    expect(assis(t)).toHaveLength(0);
    attendre(t, 0.2);
    expect(assis(t)).toHaveLength(1);
  });

  it('un client s’installe pendant DUREE_ARRIVEE puis attend', () => {
    const p = creerPartie(niveau('toit-2'));
    attendre(p, 1.55);
    expect(seul(p).phase).toBe('arrive');
    attendre(p, DUREE_ARRIVEE);
    expect(seul(p).phase).toBe('attend');
  });

  it('la patience ne baisse pas pendant l’installation', () => {
    const p = creerPartie(niveau('toit-2'));
    attendre(p, 1.55);
    const c = seul(p);
    const avant = c.patience;
    attendre(p, DUREE_ARRIVEE - 0.1);
    expect(c.patience).toBe(avant);
  });

  it('jamais plus de SIEGES clients assis, le suivant attend qu’une place se libère', () => {
    const p = creerPartie(niveauBonde());
    attendre(p, 3);
    expect(assis(p)).toHaveLength(SIEGES);
    expect(p.aVenir).toBe(10 - SIEGES);
    expect(p.prochaineArrivee).toBeLessThanOrEqual(0);
  });

  it('un client parti libère son siège après DUREE_DEPART', () => {
    const p = partieAvecClient();
    const c = seul(p);
    attendre(p, c.patience + 0.05);
    expect(c.phase).toBe('part');
    expect(assis(p)).toHaveLength(1);
    attendre(p, DUREE_DEPART + 0.05);
    expect(assis(p)).toHaveLength(0);
  });

  it('chaque événement d’arrivée désigne le siège réellement occupé', () => {
    const p = creerPartie(niveauBonde());
    for (let i = 0; i < 200; i++) {
      avancer(p, 1 / 60);
      for (const e of p.evenements) if (e.type === 'arrivee') expect(p.sieges[e.siege]).not.toBeNull();
      p.evenements.length = 0;
    }
  });

  it('évite d’asseoir deux clients du même type quand c’est possible', () => {
    const p = creerPartie(niveauBonde({ clientsPossibles: ['brique', 'pivoine', 'lune', 'tortille', 'gus'] }));
    attendre(p, 3);
    const types = assis(p).map((c) => c.type);
    expect(new Set(types).size).toBe(types.length);
  });

  it('avec un seul type possible, les doublons sont acceptés', () => {
    const p = creerPartie(niveauBonde({ clientsPossibles: ['lune'] }));
    attendre(p, 3);
    expect(assis(p).every((c) => c.type === 'lune')).toBe(true);
    expect(assis(p)).toHaveLength(SIEGES);
  });

  it('les uid des clients sont uniques et croissants', () => {
    const p = creerPartie(niveauBonde({ clients: 4 }));
    attendre(p, 3);
    const uids = assis(p).map((c) => c.uid).sort((a, b) => a - b);
    expect(new Set(uids).size).toBe(4);
    expect(uids[0]).toBeGreaterThanOrEqual(1);
  });

  it('les arrivées respectent l’intervalle du niveau', () => {
    const n = niveauBonde({ arrivee: [3, 5], clients: SIEGES }); // assez de places : personne n'attend dehors
    const p = creerPartie(n);
    const instants: number[] = [];
    while (p.aVenir > 0 && p.temps < 60) {
      avancer(p, 1 / 60);
      if (p.evenements.some((e) => e.type === 'arrivee')) instants.push(p.temps);
      p.evenements.length = 0;
    }
    for (let i = 1; i < instants.length; i++) {
      const ecart = instants[i]! - instants[i - 1]!;
      expect(ecart).toBeGreaterThanOrEqual(3 - 0.02);
      expect(ecart).toBeLessThanOrEqual(5 + 0.02);
    }
  });
});

describe('patience', () => {
  it('la patience maximale suit le niveau, le type de client et les accompagnements', () => {
    const p = partieAvecClient('burger', ['frites', 'limonade']);
    const c = seul(p);
    const mult = CLIENTS[c.type]!.patience;
    expect(c.patienceMax).toBeCloseTo(p.niveau.patience * mult * (1 + 0.12 * 2));
  });

  it('les guirlandes allongent la patience de 10 % par niveau', () => {
    const def = { ...niveau('toit-3'), clients: 1, arrivee: [100, 100] as const, scenario: [{ plat: 'burger', accompagnements: [] }] };
    const sans = creerPartie(def);
    const avec = creerPartie(def, { toit_deco: 3 });
    attendre(sans, 2.5);
    attendre(avec, 2.5);
    expect(seul(avec).patienceMax / seul(sans).patienceMax).toBeCloseTo(1.3);
  });

  it('la patience baisse d’une seconde par seconde', () => {
    const p = partieAvecClient();
    const c = seul(p);
    const avant = c.patience;
    attendre(p, 4);
    expect(avant - c.patience).toBeCloseTo(4, 1);
  });

  it('le coup de feu gèle la patience', () => {
    const p = partieAvecClient();
    const c = seul(p);
    p.flamme = 1;
    appliquer(p, { type: 'coupDeFeu' });
    const avant = c.patience;
    attendre(p, 5);
    expect(c.patience).toBe(avant);
    attendre(p, 5); // le coup de feu est fini : ça redescend
    expect(c.patience).toBeLessThan(avant);
  });

  it('chaque élément servi rend une part de patience, sans dépasser le maximum', () => {
    const p = partieAvecClient('burger', ['limonade']);
    const c = seul(p);
    appliquer(p, { type: 'source', id: 'src_limonade' });
    attendre(p, 10);
    const avant = c.patience;
    appliquer(p, { type: 'emplacement', poste: 'boissons', index: 0 });
    expect(c.patience).toBeCloseTo(Math.min(c.patienceMax, avant + c.patienceMax * BONUS_PATIENCE));
    expect(c.patience).toBeLessThanOrEqual(c.patienceMax);
  });

  it('un client fâché remet le combo à zéro et coûte un cœur', () => {
    const p = partieAvecClient();
    p.combo = 4;
    attendre(p, seul(p).patience + 0.1);
    expect(p.combo).toBe(0);
    expect(p.coeurs).toBe(COEURS - 1);
    expect(p.perdus).toBe(1);
    expect(p.evenements.some((e) => e.type === 'colere')).toBe(true);
  });

  it('les clients les plus pressés sont servis en premier', () => {
    const p = creerPartie(niveauBonde({ clients: 4 }));
    attendre(p, 3);
    const file = clientsEnAttente(p);
    for (let i = 1; i < file.length; i++) {
      const a = file[i - 1]!.client;
      const b = file[i]!.client;
      expect(a.patience / a.patienceMax).toBeLessThanOrEqual(b.patience / b.patienceMax);
    }
  });

  it('une assiette va au client le plus pressé quand deux attendent le même plat', () => {
    const def = niveauBonde({ clients: 2, arrivee: [0.1, 0.1], scenario: [{ plat: 'burger', accompagnements: [] }, { plat: 'burger', accompagnements: [] }] });
    const p = creerPartie(def);
    attendre(p, 3);
    const [a, b] = assis(p);
    a!.patience = a!.patienceMax * 0.9;
    b!.patience = b!.patienceMax * 0.2;
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 5.1);
    appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 });
    appliquer(p, { type: 'assiette', index: 0 });
    expect(b!.commande.platServi).toBe(true);
    expect(a!.commande.platServi).toBe(false);
  });
});

describe('fin du service', () => {
  it('le service se termine quand tous les clients sont partis', () => {
    const p = partieAvecClient();
    attendre(p, 80);
    expect(p.fin).toBe('termine');
    expect(p.evenements.filter((e) => e.type === 'fin')).toHaveLength(1);
  });

  it('l’événement fin n’est émis qu’une fois', () => {
    const p = creerPartie(niveau('toit-2'));
    let fins = 0;
    for (let i = 0; i < 20000 && !p.fin; i++) {
      avancer(p, 1 / 30);
      fins += p.evenements.filter((e) => e.type === 'fin').length;
      p.evenements.length = 0;
    }
    avancer(p, 1);
    fins += p.evenements.filter((e) => e.type === 'fin').length;
    expect(fins).toBe(1);
  });

  it('un pas de temps nul ou négatif ne change rien', () => {
    const p = partieAvecClient();
    const t = p.temps;
    const pat = seul(p).patience;
    avancer(p, 0);
    avancer(p, -3);
    expect(p.temps).toBe(t);
    expect(seul(p).patience).toBe(pat);
  });
});
