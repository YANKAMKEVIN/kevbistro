import type { CuisineDef, ItemId, NiveauDef, NiveauxAmeliorations, VenueId } from '../types';
import type { Rng } from '../rng';
import { creerRng } from '../rng';
import { CUISINES } from '../content/cuisines';
import { AMELIORATIONS } from '../content/ameliorations';

export const SIEGES = 4;
export const ASSIETTES_BASE = 3;
export const COEURS = 3;
export const DUREE_COUP_DE_FEU = 8;
export const DUREE_ARRIVEE = 0.8;
export const DUREE_DEPART = 0.9;
/** Part de patience rendue à chaque élément servi. */
export const BONUS_PATIENCE = 0.15;
/** Remplissage de la jauge de flamme par client servi. */
export const GAIN_FLAMME = 0.2;
export const PALIERS_COMBO = [1, 1, 1.25, 1.5, 1.75, 2] as const;

export interface Emplacement {
  /** Ingrédient brut posé (null : vide). */
  entree: ItemId | null;
  /** Avancement de la cuisson en secondes. */
  cuisson: number;
  /** Secondes écoulées depuis que c'est prêt. */
  attente: number;
}

export interface PosteEtat {
  readonly id: string;
  readonly emplacements: Emplacement[];
  readonly vitesse: number;
}

export interface Assiette {
  base: ItemId | null;
  garnitures: ItemId[];
}

export interface Commande {
  readonly plat: string;
  readonly accompagnements: readonly ItemId[];
  platServi: boolean;
  readonly accServis: boolean[];
}

export type PhaseClient = 'arrive' | 'attend' | 'part';

export interface ClientEtat {
  readonly uid: number;
  readonly type: string;
  readonly commande: Commande;
  patience: number;
  readonly patienceMax: number;
  phase: PhaseClient;
  /** Temps passé dans la phase courante. */
  t: number;
  content: boolean;
}

export type Evenement =
  | { type: 'arrivee'; siege: number }
  /** `depuis` : d'où part l'objet servi (`assiette:2`, `emplacement:grill:0`), pour l'animer. */
  | { type: 'servi'; siege: number; item: ItemId; depuis: string }
  | { type: 'paye'; siege: number; prix: number; pourboire: number; combo: number }
  | { type: 'colere'; siege: number }
  | { type: 'cuit'; poste: string; index: number }
  | { type: 'brule'; poste: string; index: number }
  | { type: 'pose'; cible: string }
  | { type: 'poubelle' }
  | { type: 'erreur'; cible: string }
  | { type: 'coupDeFeu' }
  | { type: 'flammePleine' }
  | { type: 'fin' };

export type Fin = 'termine' | 'ferme';

export interface Partie {
  readonly niveau: NiveauDef;
  readonly venue: VenueId;
  readonly cuisine: CuisineDef;
  readonly rng: Rng;
  temps: number;
  readonly postes: PosteEtat[];
  readonly assiettes: Assiette[];
  selection: number | null;
  readonly sieges: (ClientEtat | null)[];
  aVenir: number;
  prochaineArrivee: number;
  scenario: number;
  pieces: number;
  pourboires: number;
  combo: number;
  meilleurCombo: number;
  coeurs: number;
  servis: number;
  perdus: number;
  gaspillage: number;
  flamme: number;
  coupDeFeu: number;
  coupsDeFeu: number;
  readonly patienceMult: number;
  /** Gèle la patience des clients (tutoriel). */
  pausePatience: boolean;
  readonly brulureMult: number;
  fin: Fin | null;
  evenements: Evenement[];
  uid: number;
}

export interface Effets {
  emplacements: Record<string, number>;
  vitesse: Record<string, number>;
  assiettes: number;
  patience: number;
  brulure: number;
}

/** Calcule les effets cumulés des améliorations achetées pour un lieu. */
export function effetsAmeliorations(venue: VenueId, niveaux: NiveauxAmeliorations): Effets {
  const e: Effets = { emplacements: {}, vitesse: {}, assiettes: 0, patience: 0, brulure: 0 };
  for (const a of AMELIORATIONS) {
    if (a.venue !== venue) continue;
    const n = Math.min(niveaux[a.id] ?? 0, a.couts.length);
    if (n <= 0) continue;
    switch (a.effet.type) {
      case 'emplacements':
        e.emplacements[a.effet.poste] = (e.emplacements[a.effet.poste] ?? 0) + n;
        break;
      case 'vitesse':
        e.vitesse[a.effet.poste] = (e.vitesse[a.effet.poste] ?? 0) + n;
        break;
      case 'assiettes':
        e.assiettes += n;
        break;
      case 'patience':
        e.patience += n;
        break;
      case 'brulure':
        e.brulure += n;
        break;
    }
  }
  return e;
}

export function creerPartie(niveau: NiveauDef, ameliorations: NiveauxAmeliorations = {}, graine?: number): Partie {
  const cuisine = CUISINES[niveau.venue];
  const e = effetsAmeliorations(niveau.venue, ameliorations);
  return {
    niveau,
    venue: niveau.venue,
    cuisine,
    rng: creerRng(graine ?? niveau.graine),
    temps: 0,
    postes: cuisine.postes.map((p) => ({
      id: p.id,
      vitesse: 1 + 0.15 * (e.vitesse[p.id] ?? 0),
      emplacements: Array.from({ length: p.emplacements + (e.emplacements[p.id] ?? 0) }, () => ({ entree: null, cuisson: 0, attente: 0 })),
    })),
    assiettes: Array.from({ length: ASSIETTES_BASE + e.assiettes }, () => ({ base: null, garnitures: [] })),
    selection: null,
    sieges: Array.from({ length: SIEGES }, () => null),
    aVenir: niveau.clients,
    prochaineArrivee: niveau.tutoriel ? 2.5 : 1.5,
    scenario: 0,
    pieces: 0,
    pourboires: 0,
    combo: 0,
    meilleurCombo: 0,
    coeurs: COEURS,
    servis: 0,
    perdus: 0,
    gaspillage: 0,
    flamme: 0,
    coupDeFeu: 0,
    coupsDeFeu: 0,
    patienceMult: 1 + 0.1 * e.patience,
    pausePatience: false,
    brulureMult: 1 + 0.4 * e.brulure,
    fin: null,
    evenements: [],
    uid: 1,
  };
}

/** Vide et renvoie la file d'événements (consommée par l'interface). */
export function viderEvenements(p: Partie): Evenement[] {
  const ev = p.evenements;
  p.evenements = [];
  return ev;
}

/**
 * Passe chaque événement en attente à `traiter` puis vide la file en place.
 * Contrairement à `viderEvenements`, n'alloue aucun tableau : c'est la version de la boucle de jeu.
 */
export function consommerEvenements(p: Partie, traiter: (e: Evenement) => void): number {
  const file = p.evenements;
  let n = 0;
  // Un traitement peut en ajouter d'autres : ils sont traités dans la même passe.
  for (; n < file.length; n++) traiter(file[n]!);
  file.length = 0;
  return n;
}
