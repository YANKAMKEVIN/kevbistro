import { describe, expect, it } from 'vitest';
import { niveau } from '../src/core/content/niveaux';
import { appliquer, calculerPourboire } from '../src/core/sim/actions';
import { creerPartie, DUREE_COUP_DE_FEU } from '../src/core/sim/etat';
import { etatEmplacement, produitEmplacement } from '../src/core/sim/regles';
import { bilan, etoilesObtenues } from '../src/core/sim/score';
import { avancer } from '../src/core/sim/tick';
import { jouerPartie } from '../src/core/bot/bot';
import { attendre, partieAvecClient } from './aides';

const grill = (p: ReturnType<typeof partieAvecClient>) => p.postes.find((x) => x.id === 'grill')!;

describe('cuisson', () => {
  it('un steak cru cuit en 5 s puis brûle 6 s plus tard', () => {
    const p = partieAvecClient();
    expect(appliquer(p, { type: 'source', id: 'src_steak' })).toBe(true);
    const g = grill(p);
    expect(etatEmplacement(p, g, g.emplacements[0]!)).toBe('cuisson');
    attendre(p, 5.05);
    expect(etatEmplacement(p, g, g.emplacements[0]!)).toBe('pret');
    expect(produitEmplacement(p, g, g.emplacements[0]!)).toBe('steak');
    attendre(p, 6.1);
    expect(etatEmplacement(p, g, g.emplacements[0]!)).toBe('brule');
    expect(produitEmplacement(p, g, g.emplacements[0]!)).toBe('steak_brule');
  });

  it('le grill refuse un steak quand il est plein', () => {
    const p = partieAvecClient();
    appliquer(p, { type: 'source', id: 'src_steak' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    p.evenements.length = 0;
    expect(appliquer(p, { type: 'source', id: 'src_steak' })).toBe(false);
    expect(p.evenements.some((e) => e.type === 'erreur')).toBe(true);
  });

  it('on ne peut pas retirer un produit pas encore cuit', () => {
    const p = partieAvecClient();
    appliquer(p, { type: 'source', id: 'src_steak' });
    expect(appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 })).toBe(false);
  });

  it('jeter un produit brûlé compte comme gaspillage', () => {
    const p = partieAvecClient();
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 11.5);
    expect(appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 })).toBe(true);
    expect(p.gaspillage).toBe(1);
    expect(grill(p).emplacements[0]!.entree).toBeNull();
  });

  it('le coup de feu double la vitesse de cuisson', () => {
    const p = partieAvecClient();
    p.flamme = 1;
    expect(appliquer(p, { type: 'coupDeFeu' })).toBe(true);
    expect(p.coupDeFeu).toBe(DUREE_COUP_DE_FEU);
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 2.6);
    expect(etatEmplacement(p, grill(p), grill(p).emplacements[0]!)).toBe('pret');
  });

  it('les améliorations ajoutent des places et accélèrent', () => {
    const p = creerPartie(niveau('toit-1'), { toit_grill_place: 2, toit_grill_vite: 1, toit_assiette: 1 });
    expect(grill(p).emplacements).toHaveLength(4);
    expect(grill(p).vitesse).toBeCloseTo(1.15);
    expect(p.assiettes).toHaveLength(4);
  });
});

describe('assiettes et service', () => {
  it('monte et sert un burger au bon client', () => {
    const p = partieAvecClient('cheese');
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 5.1);
    appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 });
    appliquer(p, { type: 'source', id: 'src_fromage' });
    expect(p.assiettes[0]).toEqual({ base: 'pain', garnitures: ['steak', 'fromage'] });
    expect(appliquer(p, { type: 'assiette', index: 0 })).toBe(true);
    expect(p.servis).toBe(1);
    expect(p.pieces).toBeGreaterThanOrEqual(10);
    expect(p.assiettes[0]!.base).toBeNull();
  });

  it('une garniture sans base est refusée', () => {
    const p = partieAvecClient();
    expect(appliquer(p, { type: 'source', id: 'src_fromage' })).toBe(false);
  });

  it('une assiette qui ne correspond à personne est sélectionnée puis jetée', () => {
    const p = partieAvecClient('burger');
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_salade' });
    appliquer(p, { type: 'assiette', index: 0 });
    expect(p.selection).toBe(0);
    expect(appliquer(p, { type: 'poubelle' })).toBe(true);
    expect(p.assiettes[0]!.base).toBeNull();
    expect(p.gaspillage).toBe(1);
  });

  it('la poubelle sans sélection ne fait rien', () => {
    const p = partieAvecClient();
    expect(appliquer(p, { type: 'poubelle' })).toBe(false);
  });

  it('les accompagnements se servent directement et le client paie à la fin', () => {
    const p = partieAvecClient('burger', ['frites']);
    appliquer(p, { type: 'source', id: 'src_patates' });
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 5.1);
    appliquer(p, { type: 'emplacement', poste: 'friteuse', index: 0 });
    expect(p.servis).toBe(0);
    appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 });
    appliquer(p, { type: 'assiette', index: 0 });
    expect(p.servis).toBe(1);
  });

  it('une garniture va sur la sélection en priorité', () => {
    const p = partieAvecClient('cheese');
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'assiette', index: 1 });
    appliquer(p, { type: 'source', id: 'src_fromage' });
    expect(p.assiettes[1]!.garnitures).toEqual(['fromage']);
    expect(p.assiettes[0]!.garnitures).toEqual([]);
  });
});

describe('patience, pourboires et fin', () => {
  it('un client trop longtemps ignoré part fâché et coûte un cœur', () => {
    const p = partieAvecClient();
    attendre(p, 60);
    expect(p.perdus).toBe(1);
    expect(p.coeurs).toBe(2);
    expect(p.combo).toBe(0);
  });

  it('le pourboire dépend de la patience, du client, du combo et du coup de feu', () => {
    expect(calculerPourboire(10, 1, 1, 1, false)).toBe(6);
    expect(calculerPourboire(10, 0.5, 1, 1, false)).toBe(3);
    expect(calculerPourboire(10, 1, 2, 1, false)).toBe(12);
    expect(calculerPourboire(10, 1, 1, 5, false)).toBe(12);
    expect(calculerPourboire(10, 1, 1, 1, true)).toBe(12);
    expect(calculerPourboire(10, -1, 1, 1, false)).toBe(0);
  });

  it('le restaurant ferme après trois clients perdus', () => {
    const p = creerPartie(niveau('toit-2'));
    attendre(p, 200);
    expect(p.fin).toBe('ferme');
    expect(bilan(p).etoiles).toBe(0);
    expect(bilan(p).reussi).toBe(false);
  });

  it('le tutoriel peut geler la patience', () => {
    const p = partieAvecClient();
    p.pausePatience = true;
    const avant = p.sieges.find((c) => c)!.patience;
    attendre(p, 10);
    expect(p.sieges.find((c) => c)!.patience).toBe(avant);
  });

  it('les étoiles suivent les seuils', () => {
    const n = niveau('toit-1');
    expect(etoilesObtenues(n, 0, false)).toBe(0);
    expect(etoilesObtenues(n, n.etoiles[0], false)).toBe(1);
    expect(etoilesObtenues(n, n.etoiles[2], false)).toBe(3);
    expect(etoilesObtenues(n, 9999, true)).toBe(0);
  });

  it('la simulation est déterministe pour une même graine', () => {
    const a = jouerPartie(creerPartie(niveau('marche-2'), {}, 42));
    const b = jouerPartie(creerPartie(niveau('marche-2'), {}, 42));
    expect(bilan(a)).toEqual(bilan(b));
  });

  it('rien ne bouge une fois la partie finie', () => {
    const p = jouerPartie(creerPartie(niveau('toit-1')));
    const t = p.temps;
    avancer(p, 5);
    expect(p.temps).toBe(t);
    expect(appliquer(p, { type: 'source', id: 'src_pain' })).toBe(false);
  });
});

describe('autres cuisines', () => {
  it('au marché : bol + nouilles cuites + œuf + ciboule', () => {
    const p = partieAvecClient('ramen_oeuf', [], { ...niveau('marche-1'), clients: 1, arrivee: [100, 100], scenario: [{ plat: 'ramen_oeuf', accompagnements: [] }] });
    appliquer(p, { type: 'source', id: 'src_bol' });
    appliquer(p, { type: 'source', id: 'src_nouilles' });
    attendre(p, 4.6);
    appliquer(p, { type: 'emplacement', poste: 'marmite', index: 0 });
    appliquer(p, { type: 'source', id: 'src_oeuf' });
    appliquer(p, { type: 'source', id: 'src_ciboule' });
    expect(appliquer(p, { type: 'assiette', index: 0 })).toBe(true);
    expect(p.servis).toBe(1);
  });

  it('à la gare : la crêpe cuite sert de base', () => {
    const p = partieAvecClient('crepe_choco', [], { ...niveau('gare-1'), clients: 1, arrivee: [100, 100], scenario: [{ plat: 'crepe_choco', accompagnements: [] }] });
    appliquer(p, { type: 'source', id: 'src_pate' });
    attendre(p, 4.1);
    appliquer(p, { type: 'emplacement', poste: 'crepiere', index: 0 });
    expect(p.assiettes[0]!.base).toBe('crepe');
    appliquer(p, { type: 'source', id: 'src_chocolat' });
    appliquer(p, { type: 'assiette', index: 0 });
    expect(p.servis).toBe(1);
  });
});
