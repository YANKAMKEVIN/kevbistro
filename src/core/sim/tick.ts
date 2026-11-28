import { CLIENTS } from '../content/clients';
import { aleatoire, choisir, choisirPondere, entre } from '../rng';
import type { ItemId } from '../types';
import type { ClientEtat, Commande, Partie } from './etat';
import { DUREE_ARRIVEE, DUREE_DEPART } from './etat';
import { cuissonDe, posteDef } from './regles';

/** Avance la simulation de dt secondes. Déterministe. */
export function avancer(p: Partie, dt: number): void {
  if (p.fin || dt <= 0) return;
  p.temps += dt;
  const enFeu = p.coupDeFeu > 0;
  if (enFeu) p.coupDeFeu = Math.max(0, p.coupDeFeu - dt);
  cuire(p, dt, enFeu);
  arrivees(p, dt);
  patience(p, dt, enFeu);
  verifierFin(p);
}

function cuire(p: Partie, dt: number, enFeu: boolean): void {
  for (const poste of p.postes) {
    const def = posteDef(p.cuisine, poste.id);
    const emplacements = poste.emplacements;
    for (let index = 0; index < emplacements.length; index++) {
      const e = emplacements[index]!;
      if (!e.entree) continue;
      const c = cuissonDe(def, e.entree);
      if (!c) continue;
      if (e.cuisson < c.duree) {
        e.cuisson += dt * poste.vitesse * (enFeu ? 2 : 1);
        if (e.cuisson >= c.duree) {
          e.attente = 0;
          p.evenements.push({ type: 'cuit', poste: poste.id, index });
        }
      } else if (c.brule) {
        const limite = c.brule.apres * p.brulureMult;
        const avant = e.attente;
        e.attente += dt;
        if (avant < limite && e.attente >= limite) p.evenements.push({ type: 'brule', poste: poste.id, index });
      }
    }
  }
}

function arrivees(p: Partie, dt: number): void {
  if (p.aVenir <= 0) return;
  p.prochaineArrivee -= dt;
  if (p.prochaineArrivee > 0) return;
  if (!p.sieges.includes(null)) return; // salle pleine : le client attendra (sans allouer à chaque image)
  const libres = p.sieges.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  const siege = choisir(p.rng, libres);
  p.sieges[siege] = nouveauClient(p);
  p.aVenir--;
  p.prochaineArrivee = entre(p.rng, p.niveau.arrivee[0], p.niveau.arrivee[1]);
  p.evenements.push({ type: 'arrivee', siege });
}

export function nouvelleCommande(p: Partie): Commande {
  const n = p.niveau;
  const imposee = n.scenario?.[p.scenario];
  if (imposee) {
    p.scenario++;
    return { plat: imposee.plat, accompagnements: [...imposee.accompagnements], platServi: false, accServis: imposee.accompagnements.map(() => false) };
  }
  const plat = choisirPondere(p.rng, n.plats).id;
  const acc: ItemId[] = [];
  if (n.accompagnements.length > 0 && n.maxAccompagnements > 0 && aleatoire(p.rng) < n.chanceAccompagnement) {
    const nb = n.maxAccompagnements >= 2 && aleatoire(p.rng) < 0.35 ? 2 : 1;
    const dispo = [...n.accompagnements];
    for (let k = 0; k < nb && dispo.length > 0; k++) {
      const choix = choisir(p.rng, dispo);
      acc.push(choix);
      dispo.splice(dispo.indexOf(choix), 1);
    }
  }
  return { plat, accompagnements: acc, platServi: false, accServis: acc.map(() => false) };
}

function nouveauClient(p: Partie): ClientEtat {
  const assis = new Set(p.sieges.filter((c): c is ClientEtat => c !== null).map((c) => c.type));
  const candidats = p.niveau.clientsPossibles.filter((t) => !assis.has(t));
  const type = choisir(p.rng, candidats.length > 0 ? candidats : p.niveau.clientsPossibles);
  const mult = CLIENTS[type]?.patience ?? 1;
  const commande = nouvelleCommande(p);
  // Les commandes chargées laissent un peu plus de temps.
  const bonusCommande = 1 + 0.12 * commande.accompagnements.length;
  const patienceMax = p.niveau.patience * mult * p.patienceMult * bonusCommande;
  return { uid: p.uid++, type, commande, patience: patienceMax, patienceMax, phase: 'arrive', t: 0, content: false };
}

function patience(p: Partie, dt: number, enFeu: boolean): void {
  for (let siege = 0; siege < p.sieges.length; siege++) {
    const c = p.sieges[siege];
    if (!c) continue;
    c.t += dt;
    if (c.phase === 'arrive' && c.t >= DUREE_ARRIVEE) {
      c.phase = 'attend';
      c.t = 0;
    } else if (c.phase === 'attend') {
      if (!enFeu && !p.pausePatience) c.patience -= dt;
      if (c.patience <= 0) {
        c.patience = 0;
        c.phase = 'part';
        c.t = 0;
        c.content = false;
        p.coeurs--;
        p.perdus++;
        p.combo = 0;
        p.evenements.push({ type: 'colere', siege });
      }
    } else if (c.phase === 'part' && c.t >= DUREE_DEPART) {
      p.sieges[siege] = null;
    }
  }
}

function verifierFin(p: Partie): void {
  if (p.coeurs <= 0) {
    p.fin = 'ferme';
  } else if (p.aVenir <= 0 && salleVide(p)) {
    p.fin = 'termine';
  }
  if (p.fin) p.evenements.push({ type: 'fin' });
}

function salleVide(p: Partie): boolean {
  for (let i = 0; i < p.sieges.length; i++) if (p.sieges[i] !== null) return false;
  return true;
}
