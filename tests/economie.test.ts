import { describe, expect, it } from 'vitest';
import { AMELIORATIONS } from '../src/core/content/ameliorations';
import { CLIENTS } from '../src/core/content/clients';
import { NIVEAUX, niveau } from '../src/core/content/niveaux';
import { appliquer, calculerPourboire } from '../src/core/sim/actions';
import { creerPartie, DUREE_COUP_DE_FEU, effetsAmeliorations, GAIN_FLAMME, PALIERS_COMBO } from '../src/core/sim/etat';
import type { Partie } from '../src/core/sim/etat';
import { platDef } from '../src/core/sim/regles';
import { bilan } from '../src/core/sim/score';
import { jouerPartie } from '../src/core/bot/bot';
import { enregistrerBilan } from '../src/core/save/progression';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import { attendre, partieAvecClient } from './aides';

/** Sert un burger complet au client assis (Le Toit). */
function servirBurger(p: Partie): void {
  appliquer(p, { type: 'source', id: 'src_pain' });
  appliquer(p, { type: 'source', id: 'src_steak' });
  attendre(p, 5.05);
  const grill = p.postes.find((x) => x.id === 'grill')!;
  const i = grill.emplacements.findIndex((e) => e.entree);
  appliquer(p, { type: 'emplacement', poste: 'grill', index: i });
  appliquer(p, { type: 'assiette', index: p.assiettes.findIndex((a) => a.base) });
}

describe('pourboires', () => {
  it('croît avec la patience restante', () => {
    let avant = -1;
    for (let r = 0; r <= 1.0001; r += 0.05) {
      const v = calculerPourboire(20, r, 1, 1, false);
      expect(v).toBeGreaterThanOrEqual(avant);
      avant = v;
    }
  });

  it('suit les paliers de combo puis plafonne', () => {
    const vals = PALIERS_COMBO.map((_, combo) => calculerPourboire(100, 1, 1, combo, false));
    for (let i = 1; i < vals.length; i++) expect(vals[i]).toBeGreaterThanOrEqual(vals[i - 1]!);
    expect(calculerPourboire(100, 1, 1, 50, false)).toBe(vals.at(-1));
    expect(calculerPourboire(100, 1, 1, PALIERS_COMBO.length - 1, false)).toBe(120);
  });

  it('jamais négatif, toujours entier', () => {
    for (const ratio of [-5, -0.1, 0, 0.33, 0.77, 1]) {
      for (const combo of [0, 1, 3, 9]) {
        const v = calculerPourboire(13, ratio, 1.3, combo, ratio > 0.5);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(v)).toBe(true);
      }
    }
  });

  it('Mimi Paillettes donne les plus gros pourboires, Pr Tortille les plus petits', () => {
    const mults = Object.values(CLIENTS).map((c) => c.pourboire);
    expect(CLIENTS['mimi']!.pourboire).toBe(Math.max(...mults));
    expect(CLIENTS['tortille']!.pourboire).toBe(Math.min(...mults));
  });
});

describe('paiement', () => {
  it('le client paie le prix du plat et des accompagnements, plus le pourboire', () => {
    const p = partieAvecClient('burger', ['limonade']);
    appliquer(p, { type: 'source', id: 'src_limonade' });
    attendre(p, 2.6);
    appliquer(p, { type: 'emplacement', poste: 'boissons', index: 0 });
    expect(p.pieces).toBe(0); // pas encore payé
    servirBurger(p);
    const paye = p.evenements.find((e) => e.type === 'paye');
    expect(paye).toMatchObject({ type: 'paye', prix: platDef(p.cuisine, 'burger').prix + 3 });
    if (paye?.type !== 'paye') throw new Error('pas de paiement');
    expect(p.pieces).toBe(paye.prix + paye.pourboire);
    expect(p.pourboires).toBe(paye.pourboire);
    expect(p.servis).toBe(1);
  });

  it('le combo monte à chaque client servi et le meilleur combo est retenu', () => {
    const p = partieAvecClient('burger');
    servirBurger(p);
    expect(p.combo).toBe(1);
    expect(p.meilleurCombo).toBe(1);
  });

  it('servir vite rapporte plus que servir tard', () => {
    const vite = partieAvecClient('burger');
    servirBurger(vite);
    const tard = partieAvecClient('burger');
    attendre(tard, 20);
    servirBurger(tard);
    expect(vite.pieces).toBeGreaterThan(tard.pieces);
  });
});

describe('flamme et coup de feu', () => {
  it('chaque client servi remplit la flamme de GAIN_FLAMME', () => {
    const p = partieAvecClient('burger');
    servirBurger(p);
    expect(p.flamme).toBeCloseTo(GAIN_FLAMME);
  });

  it('la flamme pleine émet flammePleine une seule fois et ne déborde pas', () => {
    const p = partieAvecClient('burger');
    p.flamme = 1 - GAIN_FLAMME / 2;
    servirBurger(p);
    expect(p.flamme).toBe(1);
    expect(p.evenements.filter((e) => e.type === 'flammePleine')).toHaveLength(1);
  });

  it('le coup de feu exige une flamme pleine', () => {
    const p = partieAvecClient();
    p.flamme = 0.99;
    expect(appliquer(p, { type: 'coupDeFeu' })).toBe(false);
    expect(p.coupsDeFeu).toBe(0);
  });

  it('on ne peut pas relancer un coup de feu en cours', () => {
    const p = partieAvecClient();
    p.flamme = 1;
    expect(appliquer(p, { type: 'coupDeFeu' })).toBe(true);
    p.flamme = 1;
    expect(appliquer(p, { type: 'coupDeFeu' })).toBe(false);
    expect(p.coupsDeFeu).toBe(1);
  });

  it('le coup de feu dure DUREE_COUP_DE_FEU secondes', () => {
    const p = partieAvecClient();
    p.flamme = 1;
    appliquer(p, { type: 'coupDeFeu' });
    attendre(p, DUREE_COUP_DE_FEU - 0.1);
    expect(p.coupDeFeu).toBeGreaterThan(0);
    attendre(p, 0.2);
    expect(p.coupDeFeu).toBe(0);
  });

  it('pendant le coup de feu, servir double le pourboire et ne remplit pas la flamme', () => {
    const normal = partieAvecClient('burger');
    servirBurger(normal);
    const feu = partieAvecClient('burger');
    feu.flamme = 1;
    appliquer(feu, { type: 'coupDeFeu' });
    servirBurger(feu);
    expect(feu.flamme).toBe(0);
    expect(feu.pourboires).toBeGreaterThan(normal.pourboires);
  });
});

describe('améliorations', () => {
  it('les effets ne s’appliquent qu’au lieu concerné', () => {
    const e = effetsAmeliorations('marche', { toit_grill_place: 2, toit_deco: 3 });
    expect(e).toEqual({ emplacements: {}, vitesse: {}, assiettes: 0, patience: 0, brulure: 0 });
  });

  it('un niveau d’amélioration au-delà du maximum est plafonné', () => {
    const e = effetsAmeliorations('toit', { toit_grill_place: 99, toit_deco: 99 });
    expect(e.emplacements['grill']).toBe(2);
    expect(e.patience).toBe(3);
  });

  it('le minuteur ralentit la brûlure de 40 %', () => {
    const p = creerPartie(niveau('gare-1'), { gare_minuteur: 1 });
    expect(p.brulureMult).toBeCloseTo(1.4);
  });

  it('tout acheter coûte une somme finie et croissante par lieu', () => {
    const total = (v: string): number => AMELIORATIONS.filter((a) => a.venue === v).reduce((s, a) => s + a.couts.reduce((x, y) => x + y, 0), 0);
    expect(total('toit')).toBeLessThan(total('marche'));
    expect(total('marche')).toBeLessThan(total('gare'));
  });

  it('les améliorations aident vraiment le bot sur un service difficile', () => {
    const n = niveau('gare-5');
    const max = Object.fromEntries(AMELIORATIONS.filter((a) => a.venue === 'gare').map((a) => [a.id, a.couts.length]));
    const sans = bilan(jouerPartie(creerPartie(n, {}, 5), { reaction: 0.9 }));
    const avec = bilan(jouerPartie(creerPartie(n, max, 5), { reaction: 0.9 }));
    expect(avec.pieces).toBeGreaterThan(sans.pieces);
  });
});

describe('économie de la campagne', () => {
  it('jouer toute la campagne une fois rapporte de quoi équiper le Toit', () => {
    let s = sauvegardeNeuve();
    for (const n of NIVEAUX) s = enregistrerBilan(s, bilan(jouerPartie(creerPartie(n), { reaction: 0.6 })));
    const toit = AMELIORATIONS.filter((a) => a.venue === 'toit').reduce((t, a) => t + a.couts.reduce((x, y) => x + y, 0), 0);
    expect(s.pieces).toBeGreaterThan(toit);
    expect(s.stats.piecesGagnees).toBe(s.pieces);
  });

  it('les seuils d’étoiles sont atteignables : le bot expert décroche 3 étoiles partout', () => {
    for (const n of NIVEAUX) {
      const b = bilan(jouerPartie(creerPartie(n), { reaction: 0.35 }));
      expect(b.etoiles, n.id).toBe(3);
    }
  });

  it('les seuils ne sont pas triviaux : un joueur très lent n’a jamais 3 étoiles hors tutoriel', () => {
    for (const n of NIVEAUX.filter((x) => !x.tutoriel)) {
      const b = bilan(jouerPartie(creerPartie(n), { reaction: 2.5 }));
      expect(b.etoiles, n.id).toBeLessThan(3);
    }
  });
});
