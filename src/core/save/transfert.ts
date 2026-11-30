/**
 * Transfert de partie : exporter la sauvegarde actuelle dans un fichier, et importer un fichier
 * (exporté ici, ou mis de côté puis exporté depuis un autre appareil).
 *
 * L'import n'écrit rien tant que le fichier n'a pas été entièrement relu et validé ; la partie
 * actuelle devient la copie de secours (`ecrire`), elle n'est donc jamais perdue.
 */
import { diagnostiquer, oublier } from './recuperation';
import type { Sauvegarde, Stockage } from './sauvegarde';
import { CLE_ILLISIBLE, ecrire, serialiser } from './sauvegarde';

/** Taille maximale d'un fichier de sauvegarde accepté (une vraie sauvegarde fait quelques Ko). */
export const TAILLE_MAX_IMPORT = 512 * 1024;

export type LectureImport =
  | { ok: true; sauvegarde: Sauvegarde }
  | { ok: false; raison: 'vide' | 'trop-gros' | 'future' | 'illisible' };

/** Texte du fichier d'export de la partie actuelle (même enveloppe que le stockage). */
export function texteExport(s: Sauvegarde): string {
  return serialiser(s);
}

/** Relit un fichier sans rien écrire. La somme de contrôle est ignorée : une copie abîmée mais lisible est acceptée. */
export function lireImport(texte: string, maintenant = Date.now()): LectureImport {
  if (!texte.trim()) return { ok: false, raison: 'vide' };
  if (texte.length > TAILLE_MAX_IMPORT) return { ok: false, raison: 'trop-gros' };
  const d = diagnostiquer(texte, maintenant);
  if (d.etat === 'reparable') return { ok: true, sauvegarde: d.sauvegarde };
  if (d.etat === 'future') return { ok: false, raison: 'future' };
  return { ok: false, raison: 'illisible' };
}

/**
 * Remplace la partie par celle du fichier. Renvoie la sauvegarde écrite, ou null si le stockage
 * refuse l'écriture (rien n'est alors modifié). Si le fichier est la sauvegarde mise de côté
 * elle-même, celle-ci est oubliée : elle n'a plus lieu d'être proposée.
 */
export function importer(st: Stockage, s: Sauvegarde, texte: string, maintenant = Date.now()): Sauvegarde | null {
  if (!ecrire(st, s, maintenant)) return null;
  try {
    if (st.getItem(CLE_ILLISIBLE) === texte) oublier(st);
  } catch {
    /* lecture impossible : la copie mise de côté reste proposée, sans danger */
  }
  return s;
}

/** Message à montrer au joueur quand le fichier est refusé. */
export function messageRefus(raison: Exclude<LectureImport, { ok: true }>['raison']): string {
  switch (raison) {
    case 'vide': return 'Ce fichier est vide.';
    case 'trop-gros': return 'Ce fichier est trop gros pour être une sauvegarde du Kevbistro.';
    case 'future': return 'Cette sauvegarde vient d’une version plus récente du jeu : mets le jeu à jour pour la reprendre.';
    case 'illisible': return 'Ce fichier n’est pas une sauvegarde du Kevbistro lisible.';
  }
}
