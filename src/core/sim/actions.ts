import { CLIENTS } from '../content/clients';
import type { ItemId } from '../types';
import { item } from '../content/items';
import type { ClientEtat, Partie } from './etat';
import { BONUS_PATIENCE, DUREE_COUP_DE_FEU, PALIERS_COMBO, GAIN_FLAMME } from './etat';
import {
  clientsEnAttente, commandeComplete, correspond, etatEmplacement, garnitureCompatible,
  peutDevenir, platDef, platsAttendus, posteQuiCuit, prixAccompagnement, produitEmplacement,
} from './regles';

/** Toutes les actions possibles du joueur (aussi utilisées par le bot et les tests). */
export type Action =
  | { type: 'source'; id: string }
  | { type: 'emplacement'; poste: string; index: number }
  | { type: 'assiette'; index: number }
  | { type: 'poubelle' }
  | { type: 'coupDeFeu' };

function erreur(p: Partie, cible: string): false {
  p.evenements.push({ type: 'erreur', cible });
  return false;
}

export function appliquer(p: Partie, a: Action): boolean {
  if (p.fin) return false;
  switch (a.type) {
    case 'source':
      return toucherSource(p, a.id);
    case 'emplacement':
      return toucherEmplacement(p, a.poste, a.index);
    case 'assiette':
      return toucherAssiette(p, a.index);
    case 'poubelle':
      return jeterSelection(p);
    case 'coupDeFeu':
      return declencherCoupDeFeu(p);
  }
}

export function toucherSource(p: Partie, sourceId: string): boolean {
  const src = p.cuisine.sources.find((s) => s.id === sourceId);
  if (!src) return erreur(p, sourceId);
  const def = item(src.item);
  switch (def.role) {
    case 'brut':
      return mettreAuFeu(p, src.item, sourceId);
    case 'base':
      return poserBase(p, src.item, sourceId);
    case 'garniture':
      return ajouterGarniture(p, src.item, sourceId);
    default:
      return erreur(p, sourceId);
  }
}

function mettreAuFeu(p: Partie, entree: ItemId, cible: string): boolean {
  const def = posteQuiCuit(p.cuisine, entree);
  const poste = def && p.postes.find((x) => x.id === def.id);
  if (!poste) return erreur(p, cible);
  const libre = poste.emplacements.find((e) => e.entree === null);
  if (!libre) return erreur(p, `poste:${poste.id}`);
  libre.entree = entree;
  libre.cuisson = 0;
  libre.attente = 0;
  p.evenements.push({ type: 'pose', cible: `poste:${poste.id}` });
  return true;
}

function poserBase(p: Partie, base: ItemId, cible: string): boolean {
  const sel = p.selection;
  const i = sel !== null && p.assiettes[sel]?.base === null ? sel : p.assiettes.findIndex((a) => a.base === null);
  if (i < 0) return erreur(p, cible);
  const a = p.assiettes[i];
  if (!a) return erreur(p, cible);
  a.base = base;
  a.garnitures = [];
  p.evenements.push({ type: 'pose', cible: `assiette:${i}` });
  return true;
}

/** Choisit l'assiette qui reçoit une garniture : sélection, puis assiette utile, puis la première possible. */
export function assiettePourGarniture(p: Partie, g: ItemId): number {
  const possibles = p.assiettes
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => a.base !== null && !a.garnitures.includes(g) && garnitureCompatible(p.cuisine, a.base, g));
  if (possibles.length === 0) return -1;
  if (p.selection !== null && possibles.some(({ i }) => i === p.selection)) return p.selection;
  const attendus = platsAttendus(p);
  const utile = possibles.find(({ a }) => attendus.some((pl) => peutDevenir({ base: a.base, garnitures: [...a.garnitures, g] }, pl)));
  return (utile ?? possibles[0])?.i ?? -1;
}

function ajouterGarniture(p: Partie, g: ItemId, cible: string): boolean {
  const i = assiettePourGarniture(p, g);
  const a = p.assiettes[i];
  if (!a) return erreur(p, cible);
  a.garnitures.push(g);
  p.evenements.push({ type: 'pose', cible: `assiette:${i}` });
  return true;
}

export function toucherEmplacement(p: Partie, posteId: string, index: number): boolean {
  const poste = p.postes.find((x) => x.id === posteId);
  const e = poste?.emplacements[index];
  const cible = `emplacement:${posteId}:${index}`;
  if (!poste || !e || !e.entree) return erreur(p, cible);
  const etat = etatEmplacement(p, poste, e);
  if (etat === 'cuisson') return erreur(p, cible);
  const produit = produitEmplacement(p, poste, e);
  if (!produit) return erreur(p, cible);
  const vider = (): void => {
    e.entree = null;
    e.cuisson = 0;
    e.attente = 0;
  };
  if (etat === 'brule') {
    vider();
    p.gaspillage++;
    p.evenements.push({ type: 'poubelle' });
    return true;
  }
  const role = item(produit).role;
  if (role === 'garniture') {
    if (!ajouterGarniture(p, produit, cible)) return false;
    vider();
    return true;
  }
  if (role === 'base') {
    if (!poserBase(p, produit, cible)) return false;
    vider();
    return true;
  }
  if (role === 'accompagnement') {
    if (!servirAccompagnement(p, produit, cible)) return erreur(p, cible);
    vider();
    return true;
  }
  return erreur(p, cible);
}

function servirAccompagnement(p: Partie, produit: ItemId, depuis: string): boolean {
  for (const { siege, client } of clientsEnAttente(p)) {
    const i = client.commande.accompagnements.findIndex((x, k) => x === produit && !client.commande.accServis[k]);
    if (i >= 0) {
      client.commande.accServis[i] = true;
      servir(p, siege, client, produit, depuis);
      return true;
    }
  }
  return false;
}

export function toucherAssiette(p: Partie, index: number): boolean {
  const a = p.assiettes[index];
  if (!a) return false;
  if (a.base !== null) {
    for (const { siege, client } of clientsEnAttente(p)) {
      if (client.commande.platServi) continue;
      if (correspond(a, platDef(p.cuisine, client.commande.plat))) {
        client.commande.platServi = true;
        a.base = null;
        a.garnitures = [];
        if (p.selection === index) p.selection = null;
        servir(p, siege, client, client.commande.plat, `assiette:${index}`);
        return true;
      }
    }
  }
  // Pas de client pour cette assiette : on la (dé)sélectionne.
  p.selection = p.selection === index ? null : index;
  return true;
}

export function jeterSelection(p: Partie): boolean {
  const i = p.selection;
  const a = i === null ? undefined : p.assiettes[i];
  if (!a || a.base === null) return erreur(p, 'poubelle');
  a.base = null;
  a.garnitures = [];
  p.selection = null;
  p.gaspillage++;
  p.evenements.push({ type: 'poubelle' });
  return true;
}

export function declencherCoupDeFeu(p: Partie): boolean {
  if (p.flamme < 1 || p.coupDeFeu > 0) return erreur(p, 'coupDeFeu');
  p.flamme = 0;
  p.coupDeFeu = DUREE_COUP_DE_FEU;
  p.coupsDeFeu++;
  p.evenements.push({ type: 'coupDeFeu' });
  return true;
}

function servir(p: Partie, siege: number, client: ClientEtat, quoi: ItemId, depuis: string): void {
  client.patience = Math.min(client.patienceMax, client.patience + client.patienceMax * BONUS_PATIENCE);
  p.evenements.push({ type: 'servi', siege, item: quoi, depuis });
  if (commandeComplete(client)) payer(p, siege, client);
}

/** Calcule le pourboire selon la patience restante, le type de client, le combo et le coup de feu. */
export function calculerPourboire(prix: number, ratioPatience: number, multClient: number, combo: number, coupDeFeu: boolean): number {
  const palier = PALIERS_COMBO[Math.min(combo, PALIERS_COMBO.length - 1)] ?? 1;
  return Math.round(prix * 0.6 * Math.max(0, ratioPatience) * multClient * palier * (coupDeFeu ? 2 : 1));
}

function payer(p: Partie, siege: number, client: ClientEtat): void {
  const plat = platDef(p.cuisine, client.commande.plat);
  const prix = plat.prix + client.commande.accompagnements.reduce((s, a) => s + prixAccompagnement(p.cuisine, a), 0);
  p.combo++;
  p.meilleurCombo = Math.max(p.meilleurCombo, p.combo);
  const multClient = clientMultPourboire(client.type);
  const pourboire = calculerPourboire(prix, client.patience / client.patienceMax, multClient, p.combo, p.coupDeFeu > 0);
  p.pieces += prix + pourboire;
  p.pourboires += pourboire;
  p.servis++;
  client.phase = 'part';
  client.t = 0;
  client.content = true;
  if (p.coupDeFeu <= 0 && p.flamme < 1) {
    p.flamme = Math.min(1, p.flamme + GAIN_FLAMME);
    if (p.flamme >= 1) p.evenements.push({ type: 'flammePleine' });
  }
  p.evenements.push({ type: 'paye', siege, prix, pourboire, combo: p.combo });
}


function clientMultPourboire(type: string): number {
  return CLIENTS[type]?.pourboire ?? 1;
}
