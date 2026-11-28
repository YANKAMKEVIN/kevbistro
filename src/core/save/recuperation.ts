/**
 * Récupération d'une sauvegarde mise de côté.
 *
 * Une sauvegarde illisible (somme de contrôle fausse, JSON tronqué, ou écrite par une version
 * plus récente du jeu) n'est jamais écrasée : `ecrire` la range sous CLE_ILLISIBLE. Ce module
 * permet au joueur, depuis les réglages, de savoir ce qu'elle contient, de la restaurer quand
 * c'est possible, de l'exporter dans un fichier, ou de l'oublier.
 */
import type { Sauvegarde, Stockage } from './sauvegarde';
import { CLE_ILLISIBLE, CLE_PRINCIPALE, deserialiser, ecrire, migrer, valider, VERSION_SAUVEGARDE } from './sauvegarde';

export type Diagnostic =
  /** Rien n'a été mis de côté. */
  | { etat: 'absente' }
  /** Écrite par une version plus récente du jeu : impossible à relire ici, mais intacte. */
  | { etat: 'future'; version: number; texte: string }
  /** Somme de contrôle fausse mais contenu lisible : peut être restaurée après confirmation. */
  | { etat: 'reparable'; sauvegarde: Sauvegarde; texte: string }
  /** Trop abîmée pour être relue : on peut seulement l'exporter (pour la confier à quelqu'un) ou l'oublier. */
  | { etat: 'irrecuperable'; texte: string };

type Brut = Record<string, unknown>;
const estObjet = (v: unknown): v is Brut => typeof v === 'object' && v !== null && !Array.isArray(v);

function lire(st: Stockage, cle: string): string | null {
  try {
    return st.getItem(cle);
  } catch {
    return null;
  }
}

/** Analyse un texte de sauvegarde en ignorant la somme de contrôle (lecture « de secours »). */
export function diagnostiquer(texte: string | null, maintenant = Date.now()): Diagnostic {
  if (!texte) return { etat: 'absente' };
  let brut: unknown;
  try {
    const env: unknown = JSON.parse(texte);
    brut = estObjet(env) && typeof env['donnees'] === 'string' ? JSON.parse(env['donnees']) : env;
  } catch {
    return { etat: 'irrecuperable', texte };
  }
  if (!estObjet(brut)) return { etat: 'irrecuperable', texte };
  const version = typeof brut['version'] === 'number' ? brut['version'] : typeof brut['v'] === 'number' ? brut['v'] : 0;
  if (version > VERSION_SAUVEGARDE) return { etat: 'future', version, texte };
  try {
    return { etat: 'reparable', sauvegarde: valider(migrer(brut), maintenant), texte };
  } catch {
    return { etat: 'irrecuperable', texte };
  }
}

/**
 * Au démarrage : si la sauvegarde principale existe mais ne se lit pas, on en garde tout de suite
 * une copie sous CLE_ILLISIBLE (sans toucher à la principale), pour pouvoir la proposer au joueur
 * avant même la première écriture. Renvoie vrai si une sauvegarde est mise de côté.
 */
export function mettreDeCote(st: Stockage, maintenant = Date.now()): boolean {
  const principale = lire(st, CLE_PRINCIPALE);
  if (principale && !deserialiser(principale, maintenant)) {
    try {
      st.setItem(CLE_ILLISIBLE, principale);
    } catch {
      /* stockage plein ou interdit : la principale reste en place, rien n'est perdu */
    }
  }
  return lire(st, CLE_ILLISIBLE) !== null;
}

export function diagnosticMisDeCote(st: Stockage, maintenant = Date.now()): Diagnostic {
  return diagnostiquer(lire(st, CLE_ILLISIBLE), maintenant);
}

/**
 * Restaure la sauvegarde mise de côté si elle est réparable. La progression actuelle n'est pas
 * perdue : `ecrire` en fait la copie de secours. Renvoie la sauvegarde restaurée, ou null.
 */
export function restaurer(st: Stockage, maintenant = Date.now()): Sauvegarde | null {
  const d = diagnosticMisDeCote(st, maintenant);
  if (d.etat !== 'reparable') return null;
  // La principale actuelle peut être l'illisible elle-même : on l'efface d'abord pour qu'`ecrire`
  // ne la remette pas de côté par-dessus.
  try {
    if (lire(st, CLE_PRINCIPALE) === d.texte) st.removeItem(CLE_PRINCIPALE);
  } catch {
    return null;
  }
  if (!ecrire(st, d.sauvegarde, maintenant)) return null;
  oublier(st);
  return d.sauvegarde;
}

/** Supprime la sauvegarde mise de côté (après export, ou à la demande du joueur). */
export function oublier(st: Stockage): void {
  try {
    st.removeItem(CLE_ILLISIBLE);
  } catch {
    /* rien à faire */
  }
}

/** Nom du fichier d'export, daté (AAAA-MM-JJ). */
export function nomExport(maintenant = Date.now()): string {
  return `kevbistro-sauvegarde-${new Date(maintenant).toISOString().slice(0, 10)}.json`;
}

/** Résumé lisible pour le joueur. */
export function resume(d: Diagnostic): string {
  switch (d.etat) {
    case 'absente': return '';
    case 'future': return `Elle vient d’une version plus récente du jeu (format ${d.version}). Mets le jeu à jour pour la retrouver, ou exporte-la pour la garder.`;
    case 'reparable': {
      const s = d.sauvegarde;
      const etoiles = Object.values(s.niveaux).reduce((t, r) => t + r.etoiles, 0);
      return `Elle a été abîmée, mais on peut la relire : ${etoiles} étoile${etoiles > 1 ? 's' : ''}, ${s.pieces} pièce${s.pieces > 1 ? 's' : ''}.`;
    }
    case 'irrecuperable': return 'Elle est trop abîmée pour être relue. Tu peux l’exporter dans un fichier pour la garder.';
  }
}
