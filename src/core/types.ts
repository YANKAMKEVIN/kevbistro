/** Types partagés du cœur du jeu (aucune dépendance au DOM). */

export type VenueId = 'toit' | 'marche' | 'gare';

/** Identifiant d'un objet manipulable (ingrédient, produit cuit, boisson…). */
export type ItemId = string;

/** Rôle d'un objet dans la cuisine. */
export type ItemRole =
  | 'base' // pose une assiette (pain, bol, crêpe cuite)
  | 'garniture' // s'ajoute sur une assiette déjà commencée
  | 'brut' // doit passer par un poste de cuisson
  | 'accompagnement' // servi directement au client (frites, boisson…)
  | 'rate'; // produit brûlé : part à la poubelle

export interface ItemDef {
  readonly id: ItemId;
  readonly nom: string;
  readonly role: ItemRole;
  /** Clé d'image dans le manifeste des assets. */
  readonly sprite: string;
  /** Filtre CSS optionnel (ex. version brûlée sans image dédiée). */
  readonly filtre?: string;
}

export interface Cuisson {
  readonly entree: ItemId;
  readonly sortie: ItemId;
  /** Secondes pour cuire. */
  readonly duree: number;
  /** Secondes supplémentaires avant de brûler (absent : ne brûle jamais). */
  readonly brule?: { readonly apres: number; readonly sortie: ItemId };
}

export interface PosteDef {
  readonly id: string;
  readonly nom: string;
  readonly sprite: string;
  readonly emplacements: number;
  readonly cuissons: readonly Cuisson[];
}

/** Une source infinie d'ingrédient (cagette, bocal, machine…). */
export interface SourceDef {
  readonly id: string;
  readonly item: ItemId;
}

export interface PlatDef {
  readonly id: string;
  readonly nom: string;
  readonly base: ItemId;
  /** Garnitures exactes requises (ordre libre). */
  readonly garnitures: readonly ItemId[];
  readonly prix: number;
}

export interface AccompagnementDef {
  readonly item: ItemId;
  readonly prix: number;
}

export interface CuisineDef {
  readonly venue: VenueId;
  readonly sources: readonly SourceDef[];
  readonly postes: readonly PosteDef[];
  readonly plats: readonly PlatDef[];
  readonly accompagnements: readonly AccompagnementDef[];
  /** Ordre d'empilement visuel des garnitures sur l'assiette. */
  readonly ordreEmpilement: readonly ItemId[];
}

export interface ClientType {
  readonly id: string;
  readonly nom: string;
  readonly sprite: string;
  /** Multiplicateur de patience (1 = normal). */
  readonly patience: number;
  /** Multiplicateur de pourboire. */
  readonly pourboire: number;
  readonly replique: string;
}

export interface NiveauDef {
  readonly id: string;
  readonly venue: VenueId;
  readonly numero: number;
  readonly titre: string;
  readonly clients: number;
  /** Patience de base en secondes. */
  readonly patience: number;
  /** Intervalle d'arrivée des clients [min, max] en secondes. */
  readonly arrivee: readonly [number, number];
  /** Plats proposés avec leur poids de tirage. */
  readonly plats: readonly { readonly id: string; readonly poids: number }[];
  /** Accompagnements possibles. */
  readonly accompagnements: readonly ItemId[];
  /** Nombre maximum d'accompagnements par commande. */
  readonly maxAccompagnements: number;
  /** Probabilité qu'une commande ait au moins un accompagnement. */
  readonly chanceAccompagnement: number;
  /** Seuils de pièces pour 1, 2 et 3 étoiles. */
  readonly etoiles: readonly [number, number, number];
  readonly clientsPossibles: readonly string[];
  readonly graine: number;
  /** Texte de présentation (nouvelle recette…). */
  readonly intro: string;
  /** Commandes imposées au début (tutoriel). */
  readonly scenario?: readonly { readonly plat: string; readonly accompagnements: readonly ItemId[] }[];
  readonly tutoriel?: boolean;
}

export type AmeliorationEffet =
  | { readonly type: 'emplacements'; readonly poste: string }
  | { readonly type: 'vitesse'; readonly poste: string }
  | { readonly type: 'assiettes' }
  | { readonly type: 'patience' }
  | { readonly type: 'brulure' };

export interface AmeliorationDef {
  readonly id: string;
  readonly venue: VenueId;
  readonly nom: string;
  readonly description: string;
  readonly couts: readonly number[];
  readonly effet: AmeliorationEffet;
}

/** Niveau atteint par amélioration (0 = non achetée). */
export type NiveauxAmeliorations = Readonly<Record<string, number>>;
