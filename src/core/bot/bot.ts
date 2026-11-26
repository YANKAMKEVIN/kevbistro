import { item } from '../content/items';
import type { ItemId, PlatDef } from '../types';
import type { Action } from '../sim/actions';
import { appliquer } from '../sim/actions';
import type { Assiette, Partie } from '../sim/etat';
import { avancer } from '../sim/tick';
import {
  accompagnementsAttendus, correspond, entreePour, etatEmplacement, peutDevenir,
  platsAttendus, produitEmplacement, clientsEnAttente, platDef,
} from '../sim/regles';

/**
 * Bot de cuisine : choisit la prochaine action utile à partir de l'état.
 * Sert aux tests de campagne, au parcours automatisé de bout en bout et au mode démo.
 */
export function prochaineAction(p: Partie): Action | null {
  if (p.fin) return null;
  if (p.flamme >= 1 && p.coupDeFeu <= 0 && clientsEnAttente(p).length >= 2) return { type: 'coupDeFeu' };

  const attendus = platsAttendus(p);
  const accAttendus = accompagnementsAttendus(p);

  // 1. Jeter ce qui a brûlé.
  for (const poste of p.postes) {
    for (const [index, e] of poste.emplacements.entries()) {
      if (etatEmplacement(p, poste, e) === 'brule') return { type: 'emplacement', poste: poste.id, index };
    }
  }
  // 2. Servir une assiette prête.
  for (const [index, a] of p.assiettes.entries()) {
    if (a.base !== null && attendus.some((pl) => correspond(a, pl))) return { type: 'assiette', index };
  }
  // 3. Servir les accompagnements prêts.
  for (const poste of p.postes) {
    for (const [index, e] of poste.emplacements.entries()) {
      if (etatEmplacement(p, poste, e) !== 'pret') continue;
      const produit = produitEmplacement(p, poste, e);
      if (produit && item(produit).role === 'accompagnement' && (accAttendus.get(produit) ?? 0) > 0) {
        return { type: 'emplacement', poste: poste.id, index };
      }
    }
  }
  // 4. Débarrasser une assiette devenue inutile.
  const inutile = p.assiettes.findIndex((a) => a.base !== null && !attendus.some((pl) => peutDevenir(a, pl)));
  if (inutile >= 0) {
    if (p.selection !== inutile) return { type: 'assiette', index: inutile };
    return { type: 'poubelle' };
  }
  // 5. Associer chaque plat attendu à une assiette.
  const plan = planifier(p, attendus);
  for (const { plat, assiette } of plan) {
    const action = avancerPlat(p, plat, assiette);
    if (action) return action;
  }
  // 6. Lancer les accompagnements manquants.
  for (const [produit, n] of accAttendus) {
    if (enPreparation(p, produit) < n) {
      const action = lancerCuisson(p, produit);
      if (action) return action;
    }
  }
  return null;
}

interface Affectation {
  plat: PlatDef;
  assiette: number;
}

function planifier(p: Partie, attendus: PlatDef[]): Affectation[] {
  const prises = new Set<number>();
  const plan: Affectation[] = [];
  // D'abord les assiettes déjà commencées (les plus avancées en premier).
  for (const plat of attendus) {
    let meilleure = -1;
    p.assiettes.forEach((a, i) => {
      if (prises.has(i) || a.base === null || !peutDevenir(a, plat)) return;
      if (meilleure < 0 || a.garnitures.length > (p.assiettes[meilleure]?.garnitures.length ?? 0)) meilleure = i;
    });
    if (meilleure >= 0) {
      prises.add(meilleure);
      plan.push({ plat, assiette: meilleure });
    }
  }
  const restants = attendus.filter((pl) => !plan.some((x) => x.plat === pl) || plan.filter((x) => x.plat === pl).length < attendus.filter((y) => y === pl).length);
  for (const plat of restants) {
    if (plan.some((x) => x.plat === plat)) continue;
    const vide = p.assiettes.findIndex((a, i) => !prises.has(i) && a.base === null);
    if (vide < 0) break;
    prises.add(vide);
    plan.push({ plat, assiette: vide });
  }
  return plan;
}

function avancerPlat(p: Partie, plat: PlatDef, index: number): Action | null {
  const a = p.assiettes[index];
  if (!a) return null;
  if (a.base === null) return obtenir(p, plat.base, index);
  for (const g of plat.garnitures) {
    if (a.garnitures.includes(g)) continue;
    const action = obtenir(p, g, index);
    if (action) return action;
  }
  return null;
}

/** Action pour amener un objet sur une assiette précise (ou préparer sa cuisson). */
function obtenir(p: Partie, objet: ItemId, index: number): Action | null {
  const source = p.cuisine.sources.find((s) => s.item === objet);
  if (source) {
    if (p.selection !== index) return { type: 'assiette', index };
    return { type: 'source', id: source.id };
  }
  // Objet cuit : est-il prêt quelque part ?
  for (const poste of p.postes) {
    for (const [k, e] of poste.emplacements.entries()) {
      if (etatEmplacement(p, poste, e) === 'pret' && produitEmplacement(p, poste, e) === objet) {
        if (p.selection !== index) return { type: 'assiette', index };
        return { type: 'emplacement', poste: poste.id, index: k };
      }
    }
  }
  const besoin = besoinCuit(p, objet);
  if (enPreparation(p, objet) < besoin) return lancerCuisson(p, objet);
  return null;
}

function besoinCuit(p: Partie, objet: ItemId): number {
  let n = 0;
  for (const plat of platsAttendus(p)) {
    if (plat.base === objet || plat.garnitures.includes(objet)) n++;
  }
  // Retirer ce qui est déjà sur les assiettes.
  const surAssiettes = p.assiettes.filter((a: Assiette) => a.base === objet || a.garnitures.includes(objet)).length;
  return Math.max(0, n - surAssiettes);
}

function enPreparation(p: Partie, produit: ItemId): number {
  let n = 0;
  for (const poste of p.postes) {
    for (const e of poste.emplacements) {
      const etat = etatEmplacement(p, poste, e);
      if (etat === 'vide' || etat === 'brule') continue;
      const src = entreePour(p.cuisine, produit);
      if (src && e.entree === src.cuisson.entree) n++;
    }
  }
  return n;
}

function lancerCuisson(p: Partie, produit: ItemId): Action | null {
  const src = entreePour(p.cuisine, produit);
  if (!src) return null;
  const poste = p.postes.find((x) => x.id === src.poste.id);
  if (!poste || !poste.emplacements.some((e) => e.entree === null)) return null;
  const source = p.cuisine.sources.find((s) => s.item === src.cuisson.entree);
  return source ? { type: 'source', id: source.id } : null;
}

export interface OptionsBot {
  /** Délai de réaction entre deux actions (secondes). */
  reaction: number;
  pas: number;
  maxTemps: number;
}

/** Joue une partie complète en simulation pure. */
export function jouerPartie(p: Partie, o: Partial<OptionsBot> = {}): Partie {
  const { reaction = 0.45, pas = 1 / 20, maxTemps = 900 } = o;
  let attente = 0;
  while (!p.fin && p.temps < maxTemps) {
    attente -= pas;
    if (attente <= 0) {
      const a = prochaineAction(p);
      if (a) {
        appliquer(p, a);
        attente = reaction;
      }
    }
    avancer(p, pas);
    p.evenements.length = 0;
  }
  return p;
}

export { platDef };
