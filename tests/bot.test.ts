import { describe, expect, it } from 'vitest';
import { NIVEAUX, niveau } from '../src/core/content/niveaux';
import { jouerPartie, prochaineAction } from '../src/core/bot/bot';
import { appliquer } from '../src/core/sim/actions';
import type { Action } from '../src/core/sim/actions';
import { COEURS, creerPartie } from '../src/core/sim/etat';
import type { Partie } from '../src/core/sim/etat';
import { bilan } from '../src/core/sim/score';
import { avancer } from '../src/core/sim/tick';
import { aleatoire, choisir, creerRng } from '../src/core/rng';

/** Vérifie les invariants du moteur ; renvoie la liste des violations. */
function invariants(p: Partie, piecesAvant: number): string[] {
  const v: string[] = [];
  if (p.pieces < piecesAvant) v.push(`pièces en baisse ${piecesAvant} → ${p.pieces}`);
  if (p.coeurs < 0 || p.coeurs > COEURS) v.push(`cœurs ${p.coeurs}`);
  if (p.flamme < 0 || p.flamme > 1) v.push(`flamme ${p.flamme}`);
  if (p.coupDeFeu < 0) v.push(`coup de feu ${p.coupDeFeu}`);
  if (p.selection !== null && (p.selection < 0 || p.selection >= p.assiettes.length)) v.push(`sélection ${p.selection}`);
  if (p.servis + p.perdus > p.niveau.clients) v.push('plus de clients comptés que prévus');
  if (p.aVenir < 0) v.push(`aVenir ${p.aVenir}`);
  for (const a of p.assiettes) {
    if (new Set(a.garnitures).size !== a.garnitures.length) v.push('garniture en double');
    if (a.base === null && a.garnitures.length > 0) v.push('garnitures sans base');
  }
  for (const c of p.sieges) {
    if (c && (c.patience < 0 || c.patience > c.patienceMax + 1e-9)) v.push(`patience ${c.patience}/${c.patienceMax}`);
  }
  return v;
}

describe('bot cuisinier', () => {
  it('ne tente jamais une action refusée par le moteur, sur tous les niveaux', () => {
    for (const n of NIVEAUX) {
      const p = creerPartie(n);
      let refus = 0;
      let attente = 0;
      while (!p.fin && p.temps < 900) {
        attente -= 0.05;
        if (attente <= 0) {
          const a = prochaineAction(p);
          if (a) {
            if (!appliquer(p, a)) refus++;
            attente = 0.5;
          }
        }
        avancer(p, 0.05);
        refus += p.evenements.filter((e) => e.type === 'erreur').length;
        p.evenements.length = 0;
      }
      expect(refus, n.id).toBe(0);
      expect(p.fin, n.id).toBe('termine');
    }
  });

  it('réussit chaque service avec 5 graines différentes (pas de chance sur une graine fixe)', () => {
    for (const n of NIVEAUX) {
      for (let g = 1; g <= 5; g++) {
        const b = bilan(jouerPartie(creerPartie(n, {}, g * 7919 + 13), { reaction: 0.5 }));
        expect(b.reussi, `${n.id} graine ${g}`).toBe(true);
        expect(b.perdus, `${n.id} graine ${g}`).toBe(0);
      }
    }
  });

  it('respecte les invariants du moteur à chaque pas', () => {
    for (const id of ['toit-5', 'marche-5', 'gare-5']) {
      const p = creerPartie(niveau(id));
      let pieces = 0;
      let attente = 0;
      while (!p.fin) {
        attente -= 1 / 60;
        if (attente <= 0) {
          const a = prochaineAction(p);
          if (a) { appliquer(p, a); attente = 0.4; }
        }
        avancer(p, 1 / 60);
        p.evenements.length = 0;
        expect(invariants(p, pieces), `${id} à ${p.temps.toFixed(2)} s`).toEqual([]);
        pieces = p.pieces;
      }
    }
  });

  it('déclenche le coup de feu quand la flamme est pleine et que la salle est chargée', () => {
    const p = jouerPartie(creerPartie(niveau('toit-5')), { reaction: 0.45 });
    expect(p.coupsDeFeu).toBeGreaterThan(0);
  });

  it('ne propose rien une fois la partie finie', () => {
    const p = jouerPartie(creerPartie(niveau('toit-1')));
    expect(p.fin).not.toBeNull();
    expect(prochaineAction(p)).toBeNull();
  });

  it('jouerPartie s’arrête au temps maximum même si rien ne finit', () => {
    const p = creerPartie({ ...niveau('toit-2'), clients: 1, arrivee: [9999, 9999] });
    p.prochaineArrivee = 1e9; // personne ne vient jamais
    jouerPartie(p, { maxTemps: 30 });
    expect(p.fin).toBeNull();
    expect(p.temps).toBeGreaterThanOrEqual(30);
  });
});

describe('joueur au hasard (fuzz)', () => {
  it('des touchers aléatoires ne cassent jamais le moteur', () => {
    for (const n of NIVEAUX) {
      for (let g = 0; g < 3; g++) {
        const r = creerRng(1000 + g);
        const p = creerPartie(n, {}, g + 1);
        const actions: Action[] = [
          ...p.cuisine.sources.map((s) => ({ type: 'source' as const, id: s.id })),
          ...p.postes.flatMap((po) => po.emplacements.map((_, index) => ({ type: 'emplacement' as const, poste: po.id, index }))),
          ...p.assiettes.map((_, index) => ({ type: 'assiette' as const, index })),
          { type: 'poubelle' }, { type: 'coupDeFeu' },
          { type: 'assiette', index: -1 }, { type: 'source', id: '' }, { type: 'emplacement', poste: 'grill', index: 99 },
        ];
        let pieces = 0;
        const violations: string[] = [];
        while (!p.fin && p.temps < 900) {
          if (aleatoire(r) < 0.25) appliquer(p, choisir(r, actions));
          avancer(p, 1 / 30);
          p.evenements.length = 0;
          violations.push(...invariants(p, pieces));
          pieces = p.pieces;
        }
        expect(violations, `${n.id} graine ${g}`).toEqual([]);
        expect(p.fin, `${n.id} graine ${g}`).not.toBeNull();
        if (p.fin === 'termine') expect(p.servis + p.perdus).toBe(n.clients);
        if (p.fin === 'ferme') expect(p.coeurs).toBe(0);
      }
    }
  });
});

describe('générateur pseudo-aléatoire', () => {
  it('même graine, même suite', () => {
    const a = creerRng(42);
    const b = creerRng(42);
    for (let i = 0; i < 100; i++) expect(aleatoire(a)).toBe(aleatoire(b));
  });

  it('reste dans [0, 1) et se répartit à peu près uniformément', () => {
    const r = creerRng(3);
    const cases = new Array<number>(10).fill(0);
    for (let i = 0; i < 20000; i++) {
      const x = aleatoire(r);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      cases[Math.floor(x * 10)]!++;
    }
    for (const c of cases) expect(Math.abs(c - 2000)).toBeLessThan(250);
  });

  it('choisir refuse une liste vide', () => {
    expect(() => choisir(creerRng(1), [])).toThrow();
  });
});
