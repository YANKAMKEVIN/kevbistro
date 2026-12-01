import type { Action } from '../sim/actions';
import type { Partie } from '../sim/etat';
import { etatEmplacement } from '../sim/regles';

/**
 * Guide du premier service (pur, sans DOM) : selon l'état de la partie, il dit quoi faire
 * et quelle action désigner. Une règle à la fois, apprise en jouant.
 * Les quatre premières étapes sont « guidées » (main fantôme et cible éclairée) : elles mènent
 * au premier burger servi. Les suivantes ne sont que des conseils du chef, sans main.
 */
export interface EtapeGuide {
  readonly id: string;
  readonly texte: string;
  /** Vrai : la main fantôme montre le geste. Faux : simple conseil dans la bulle. */
  readonly guidee: boolean;
  /** La patience des clients est gelée pendant l'étape : le joueur apprend sans pression. */
  readonly gelerPatience: boolean;
  /** L'action à désigner, ou null s'il faut seulement attendre (cuisson, client qui s'installe). */
  cible(p: Partie): Action | null;
  /** L'étape est terminée quand cette condition est vraie. */
  finie(p: Partie): boolean;
}

/** Premier emplacement du grill dont le steak est cuit à point (−1 : aucun). */
function steakPret(p: Partie): number {
  const grill = p.postes.find((x) => x.id === 'grill');
  return grill ? grill.emplacements.findIndex((e) => etatEmplacement(p, grill, e) === 'pret') : -1;
}

const steakPose = (p: Partie): boolean => p.assiettes.some((a) => a.garnitures.includes('steak'));
const clientAttend = (p: Partie): boolean => p.sieges.some((c) => c?.phase === 'attend');

export const ETAPES_GUIDE: readonly EtapeGuide[] = [
  {
    id: 'pain',
    texte: 'Bienvenue, chef ! Un client arrive. Touche le pain pour le poser sur une assiette.',
    guidee: true,
    gelerPatience: true,
    cible: () => ({ type: 'source', id: 'src_pain' }),
    finie: (p) => p.assiettes.some((a) => a.base !== null) || p.servis >= 1,
  },
  {
    id: 'steak',
    texte: 'Il veut un Burger du Toit. Mets un steak sur le grill.',
    guidee: true,
    gelerPatience: true,
    cible: () => ({ type: 'source', id: 'src_steak' }),
    finie: (p) => p.postes.some((x) => x.emplacements.some((e) => e.entree !== null)) || steakPose(p) || p.servis >= 1,
  },
  {
    id: 'cuisson',
    texte: 'Ça grésille… Quand il est doré, touche-le pour le poser sur le pain. Ne le laisse pas brûler !',
    guidee: true,
    gelerPatience: true,
    cible: (p) => {
      const i = steakPret(p);
      return i >= 0 ? { type: 'emplacement', poste: 'grill', index: i } : null;
    },
    finie: (p) => steakPose(p) || p.servis >= 1,
  },
  {
    id: 'service',
    texte: 'Parfait ! Touche l’assiette pour servir le client.',
    guidee: true,
    gelerPatience: true,
    cible: (p) => {
      const i = p.assiettes.findIndex((a) => a.garnitures.includes('steak'));
      // Tant que le client s'installe, servir ne ferait que sélectionner l'assiette : on attend.
      return i >= 0 && clientAttend(p) ? { type: 'assiette', index: i } : null;
    },
    finie: (p) => p.servis >= 1,
  },
  {
    id: 'pourboire',
    texte: 'Plus il est servi vite, plus le pourboire est gros. Le suivant veut un Cheese Zinc : steak + cheddar.',
    guidee: false,
    gelerPatience: false,
    cible: () => null,
    finie: (p) => p.servis >= 2 || p.temps > 60,
  },
  {
    id: 'poubelle',
    texte: 'Une erreur ? Touche l’assiette pour la sélectionner, puis la poubelle. À toi de jouer, chef !',
    guidee: false,
    gelerPatience: false,
    cible: () => null,
    finie: (p) => p.servis >= 3 || p.temps > 75,
  },
];

/** Avance dans les étapes tant que la courante est finie ; renvoie l'indice de l'étape en cours (ou la longueur si tout est fait). */
export function avancerGuide(etape: number, p: Partie, etapes: readonly EtapeGuide[] = ETAPES_GUIDE): number {
  let i = Math.max(0, etape);
  while (i < etapes.length && etapes[i]!.finie(p)) i++;
  return i;
}

export interface Consigne {
  readonly id: string;
  readonly texte: string;
  /** Action désignée par la main fantôme (null : rien à désigner pour l'instant). */
  readonly cible: Action | null;
  readonly gelerPatience: boolean;
}

/** Ce qu'il faut montrer à l'étape donnée, ou null quand le guide a tout dit. */
export function consigne(etape: number, p: Partie, etapes: readonly EtapeGuide[] = ETAPES_GUIDE): Consigne | null {
  const e = etapes[etape];
  if (!e) return null;
  return { id: e.id, texte: e.texte, cible: e.guidee ? e.cible(p) : null, gelerPatience: e.gelerPatience };
}

/** Vrai dès que le premier geste complet est acquis (un client servi) : la main ne reviendra plus. */
export function premierGesteFait(etape: number, etapes: readonly EtapeGuide[] = ETAPES_GUIDE): boolean {
  const e = etapes[etape];
  return !e || !e.guidee;
}

/** Faut-il guider ce service ? Seulement au niveau tutoriel, tant que le premier geste n'est pas acquis. */
export function guideUtile(niveauTutoriel: boolean, guideFait: boolean): boolean {
  return niveauTutoriel && !guideFait;
}
