import type { CuisineDef, Cuisson, ItemId, PlatDef, PosteDef } from '../types';
import type { Assiette, ClientEtat, Emplacement, Partie, PosteEtat } from './etat';

export type EtatEmplacement = 'vide' | 'cuisson' | 'pret' | 'brule';

/** Index des postes par cuisine : évite une recherche linéaire (et une fermeture) à chaque image. */
const INDEX_POSTES = new WeakMap<CuisineDef, Map<string, PosteDef>>();

export function posteDef(c: CuisineDef, id: string): PosteDef {
  let index = INDEX_POSTES.get(c);
  if (!index) {
    index = new Map(c.postes.map((x) => [x.id, x]));
    INDEX_POSTES.set(c, index);
  }
  const p = index.get(id);
  if (!p) throw new Error(`Poste inconnu : ${id}`);
  return p;
}

export function cuissonDe(def: PosteDef, entree: ItemId): Cuisson | undefined {
  const cuissons = def.cuissons;
  for (let i = 0; i < cuissons.length; i++) {
    const c = cuissons[i]!;
    if (c.entree === entree) return c;
  }
  return undefined;
}

export function platDef(c: CuisineDef, id: string): PlatDef {
  const p = c.plats.find((x) => x.id === id);
  if (!p) throw new Error(`Plat inconnu : ${id}`);
  return p;
}

export function prixAccompagnement(c: CuisineDef, item: ItemId): number {
  return c.accompagnements.find((a) => a.item === item)?.prix ?? 0;
}

/** Le poste (et sa cuisson) capable de transformer cet ingrédient brut. */
export function posteQuiCuit(c: CuisineDef, entree: ItemId): PosteDef | undefined {
  return c.postes.find((p) => cuissonDe(p, entree));
}

/** L'ingrédient brut qui produit cet objet, s'il existe. */
export function entreePour(c: CuisineDef, sortie: ItemId): { poste: PosteDef; cuisson: Cuisson } | undefined {
  for (const poste of c.postes) {
    const cuisson = poste.cuissons.find((x) => x.sortie === sortie);
    if (cuisson) return { poste, cuisson };
  }
  return undefined;
}

export function etatEmplacement(p: Partie, poste: PosteEtat, e: Emplacement): EtatEmplacement {
  if (!e.entree) return 'vide';
  const cuisson = cuissonDe(posteDef(p.cuisine, poste.id), e.entree);
  if (!cuisson) return 'vide';
  if (e.cuisson < cuisson.duree) return 'cuisson';
  if (cuisson.brule && e.attente >= cuisson.brule.apres * p.brulureMult) return 'brule';
  return 'pret';
}

/** L'objet actuellement visible dans l'emplacement. */
export function produitEmplacement(p: Partie, poste: PosteEtat, e: Emplacement): ItemId | null {
  if (!e.entree) return null;
  const cuisson = cuissonDe(posteDef(p.cuisine, poste.id), e.entree);
  if (!cuisson) return null;
  const etat = etatEmplacement(p, poste, e);
  if (etat === 'cuisson') return e.entree;
  if (etat === 'brule' && cuisson.brule) return cuisson.brule.sortie;
  return cuisson.sortie;
}

export interface Progression {
  cuisson: number;
  brulure: number;
}

/**
 * Progression 0..1 de la cuisson, puis 0..1 vers la brûlure.
 * `sortie` permet de réutiliser un objet (aucune allocation dans la boucle de rendu).
 */
export function progression(p: Partie, poste: PosteEtat, e: Emplacement, sortie: Progression = { cuisson: 0, brulure: 0 }): Progression {
  sortie.cuisson = 0;
  sortie.brulure = 0;
  if (!e.entree) return sortie;
  const cuisson = cuissonDe(posteDef(p.cuisine, poste.id), e.entree);
  if (!cuisson) return sortie;
  sortie.cuisson = Math.min(1, e.cuisson / cuisson.duree);
  sortie.brulure = cuisson.brule ? Math.min(1, e.attente / (cuisson.brule.apres * p.brulureMult)) : 0;
  return sortie;
}

/** Cette garniture peut-elle aller sur une assiette de cette base ? */
export function garnitureCompatible(c: CuisineDef, base: ItemId, item: ItemId): boolean {
  return c.plats.some((pl) => pl.base === base && pl.garnitures.includes(item));
}

export function assietteVide(a: Assiette): boolean {
  return a.base === null;
}

/** L'assiette correspond-elle exactement au plat ? */
export function correspond(a: Assiette, plat: PlatDef): boolean {
  if (a.base !== plat.base) return false;
  if (a.garnitures.length !== plat.garnitures.length) return false;
  return plat.garnitures.every((g) => a.garnitures.includes(g));
}

/** L'assiette peut-elle encore devenir ce plat ? */
export function peutDevenir(a: Assiette, plat: PlatDef): boolean {
  if (a.base !== null && a.base !== plat.base) return false;
  return a.garnitures.every((g) => plat.garnitures.includes(g));
}

export function clientsEnAttente(p: Partie): { siege: number; client: ClientEtat }[] {
  const res: { siege: number; client: ClientEtat }[] = [];
  p.sieges.forEach((c, siege) => {
    if (c && c.phase === 'attend') res.push({ siege, client: c });
  });
  // Les plus impatients d'abord.
  return res.sort((a, b) => a.client.patience / a.client.patienceMax - b.client.patience / b.client.patienceMax);
}

/** Plats encore attendus par les clients assis. */
export function platsAttendus(p: Partie): PlatDef[] {
  return clientsEnAttente(p)
    .filter(({ client }) => !client.commande.platServi)
    .map(({ client }) => platDef(p.cuisine, client.commande.plat));
}

/** Nombre d'exemplaires de chaque accompagnement encore attendus. */
export function accompagnementsAttendus(p: Partie): Map<ItemId, number> {
  const m = new Map<ItemId, number>();
  for (const { client } of clientsEnAttente(p)) {
    client.commande.accompagnements.forEach((item, i) => {
      if (!client.commande.accServis[i]) m.set(item, (m.get(item) ?? 0) + 1);
    });
  }
  return m;
}

export function commandeComplete(c: ClientEtat): boolean {
  return c.commande.platServi && c.commande.accServis.every(Boolean);
}

/** Ingrédients réellement utiles à un niveau (pour n'afficher que les postes et sources nécessaires). */
export function objetsUtiles(c: CuisineDef, plats: readonly string[], accompagnements: readonly ItemId[]): Set<ItemId> {
  const utiles = new Set<ItemId>();
  const ajouter = (objet: ItemId): void => {
    utiles.add(objet);
    const src = entreePour(c, objet);
    if (src) utiles.add(src.cuisson.entree);
  };
  for (const id of plats) {
    const pl = platDef(c, id);
    ajouter(pl.base);
    pl.garnitures.forEach(ajouter);
  }
  accompagnements.forEach(ajouter);
  return utiles;
}
