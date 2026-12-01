import { describe, expect, it } from 'vitest';
import { niveau, NIVEAUX } from '../src/core/content/niveaux';
import {
  phrasePerformance, prochaineRecompense, raisonEchec, titreBilan, TITRE_CAISSE, TITRE_FERME, TITRES_VICTOIRE,
} from '../src/core/praise/praise';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import type { Bilan } from '../src/core/sim/score';

const def = niveau('toit-1'); // étoiles à 45, 70 et 85 pièces
const bilan = (b: Partial<Bilan> = {}): Bilan => ({
  niveauId: 'toit-1', etoiles: 3, pieces: 100, pourboires: 48, servis: 6, perdus: 0, gaspillage: 0, meilleurCombo: 6, reussi: true, ...b,
});
const avec = (etoiles: Record<string, number>): Sauvegarde => ({
  ...sauvegardeNeuve(1),
  niveaux: Object.fromEntries(Object.entries(etoiles).map(([id, n]) => [id, { etoiles: n, meilleur: 100 }])),
});

describe('bilan : titres', () => {
  it('six à huit titres de victoire, tous différents, courts', () => {
    expect(TITRES_VICTOIRE.length).toBeGreaterThanOrEqual(6);
    expect(TITRES_VICTOIRE.length).toBeLessThanOrEqual(8);
    expect(new Set(TITRES_VICTOIRE).size).toBe(TITRES_VICTOIRE.length);
    for (const t of TITRES_VICTOIRE) expect(t.length, t).toBeLessThanOrEqual(22);
  });

  it('le titre change d’un service au suivant et tous les titres sortent', () => {
    const b = bilan();
    const suite = Array.from({ length: TITRES_VICTOIRE.length }, (_, k) => titreBilan(k, b));
    expect(new Set(suite).size).toBe(TITRES_VICTOIRE.length);
    for (let k = 0; k < 20; k++) expect(titreBilan(k, b)).not.toBe(titreBilan(k + 1, b));
    expect(TITRES_VICTOIRE).toContain(titreBilan(-3, b));
    expect(TITRES_VICTOIRE).toContain(titreBilan(2.7, b));
  });

  it('un échec a son titre, qui dit déjà pourquoi', () => {
    expect(titreBilan(4, bilan({ reussi: false, etoiles: 0, perdus: 3 }))).toBe(TITRE_FERME);
    expect(titreBilan(4, bilan({ reussi: false, etoiles: 0, perdus: 1, pieces: 30 }))).toBe(TITRE_CAISSE);
  });
});

describe('bilan : la phrase nomme la performance', () => {
  it('sans faute, combo, aucun client perdu, ou service tenu malgré des départs', () => {
    expect(phrasePerformance(bilan(), def)).toBe('Sans faute : 6 clients servis, aucun n’est parti fâché.');
    expect(phrasePerformance(bilan({ etoiles: 2, perdus: 1, meilleurCombo: 5 }), def)).toBe('Un combo de ×5 et 6 clients servis : la salle en redemande.');
    expect(phrasePerformance(bilan({ etoiles: 2, meilleurCombo: 2, pourboires: 1 }), def)).toBe('Aucun client perdu : 6 clients servis, 1 pièce de pourboires.');
    expect(phrasePerformance(bilan({ etoiles: 1, meilleurCombo: 2, perdus: 2, servis: 4 }), def)).toBe('4 clients servis, malgré 2 clients partis fâchés.');
    expect(phrasePerformance(bilan({ etoiles: 1, meilleurCombo: 1, perdus: 1, servis: 1 }), def)).toBe('1 client servi, malgré 1 client parti fâché.');
  });

  it('un échec dit pourquoi : clients fâchés (la règle) ou recette trop maigre (le seuil)', () => {
    const ferme = bilan({ reussi: false, etoiles: 0, perdus: 3, pieces: 31 });
    expect(raisonEchec(ferme)).toBe('ferme');
    expect(phrasePerformance(ferme, def)).toBe('3 clients sont partis fâchés : sers-les avant que leur jauge ne se vide.');
    const maigre = bilan({ reussi: false, etoiles: 0, perdus: 2, pieces: 30 });
    expect(raisonEchec(maigre)).toBe('caisse');
    expect(phrasePerformance(maigre, def)).toBe('30 pièces en caisse : il en fallait 45 pour la première étoile.');
    expect(raisonEchec(bilan())).toBeNull();
  });

  it('reste courte (deux lignes au plus sur la carte)', () => {
    for (const b of [bilan(), bilan({ etoiles: 2, perdus: 2, meilleurCombo: 12, servis: 14 }), bilan({ reussi: false, etoiles: 0, perdus: 3 }), bilan({ reussi: false, etoiles: 0, pieces: 329 })]) {
      for (const n of NIVEAUX) expect(phrasePerformance(b, n).length).toBeLessThanOrEqual(80);
    }
  });
});

describe('bilan : la prochaine récompense', () => {
  it('annonce l’étoile suivante et ce qu’il manque', () => {
    expect(prochaineRecompense(bilan({ etoiles: 1, pieces: 50 }), def, avec({ 'toit-1': 1 }))).toBe('Encore 20 pièces pour la deuxième étoile.');
    expect(prochaineRecompense(bilan({ etoiles: 2, pieces: 84 }), def, avec({ 'toit-1': 2 }))).toBe('Encore 1 pièce pour la troisième étoile.');
  });

  it('à trois étoiles, annonce le prochain lieu', () => {
    expect(prochaineRecompense(bilan(), def, avec({ 'toit-1': 3 }))).toBe('Plus que 5 étoiles pour ouvrir Le Marché flottant.');
    const assez = avec({ 'toit-1': 3, 'toit-2': 3, 'toit-3': 3 });
    expect(prochaineRecompense(bilan({ niveauId: 'toit-3' }), niveau('toit-3'), assez)).toBe('Termine Le Toit pour ouvrir Le Marché flottant.');
  });

  it('tout ouvert : compte les étoiles, puis salue le sans-faute', () => {
    const tout = (n: number): Sauvegarde => avec(Object.fromEntries(NIVEAUX.map((x) => [x.id, n])));
    const presque = { ...tout(3), niveaux: { ...tout(3).niveaux, 'gare-5': { etoiles: 2, meilleur: 1 } } };
    expect(prochaineRecompense(bilan(), def, presque)).toBe('44 étoiles sur 45 : la toque d’or se rapproche.');
    expect(prochaineRecompense(bilan(), def, tout(3))).toBe('45 étoiles sur 45 : le coup de feu n’a plus de secret pour toi.');
  });

  it('après un échec : ce qu’on garde, et l’invitation à relancer', () => {
    expect(prochaineRecompense(bilan({ reussi: false, etoiles: 0, perdus: 3, pieces: 31 }), def, avec({}))).toBe('Tu gardes 15 pièces : un tour en boutique, et on rouvre.');
    expect(prochaineRecompense(bilan({ reussi: false, etoiles: 0, perdus: 3, pieces: 1 }), def, avec({}))).toBe('Rien n’est perdu : on rallume les fourneaux.');
  });

  it('ne laisse jamais passer « undefined » ou « NaN »', () => {
    for (const n of NIVEAUX) {
      for (const etoiles of [0, 1, 2, 3]) {
        const b = bilan({ niveauId: n.id, etoiles, reussi: etoiles > 0, pieces: etoiles > 0 ? n.etoiles[etoiles - 1]! : 10, perdus: etoiles > 0 ? 1 : 3 });
        const textes = [titreBilan(n.graine, b), phrasePerformance(b, n), prochaineRecompense(b, n, avec({ [n.id]: etoiles }))];
        for (const t of textes) expect(t).not.toMatch(/undefined|NaN|null/);
      }
    }
  });
});
