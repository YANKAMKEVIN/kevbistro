import { AMELIORATIONS, amelioration } from '../content/ameliorations';
import { LIEUX } from '../content/lieux';
import { NIVEAUX } from '../content/niveaux';
import type { VenueId } from '../types';
import type { Bilan } from '../sim/score';
import type { Sauvegarde } from './sauvegarde';

/** Règles de progression de la campagne (pures, testables). */

export function etoilesTotales(s: Sauvegarde): number {
  return Object.values(s.niveaux).reduce((t, r) => t + r.etoiles, 0);
}

export function lieuDebloque(s: Sauvegarde, venue: VenueId): boolean {
  const l = LIEUX.find((x) => x.id === venue);
  if (!l) return false;
  if (etoilesTotales(s) < l.etoilesRequises) return false;
  // Il faut aussi avoir terminé le dernier niveau du lieu précédent.
  const i = LIEUX.indexOf(l);
  if (i === 0) return true;
  const precedent = LIEUX[i - 1];
  const dernier = NIVEAUX.filter((n) => n.venue === precedent?.id).at(-1);
  return !dernier || (s.niveaux[dernier.id]?.etoiles ?? 0) >= 1;
}

export function niveauDebloque(s: Sauvegarde, id: string): boolean {
  const i = NIVEAUX.findIndex((n) => n.id === id);
  const n = NIVEAUX[i];
  if (!n || !lieuDebloque(s, n.venue)) return false;
  const precedent = NIVEAUX[i - 1];
  if (!precedent || precedent.venue !== n.venue) return true;
  return (s.niveaux[precedent.id]?.etoiles ?? 0) >= 1;
}

/** Enregistre le résultat d'une partie (ne fait jamais régresser les étoiles). */
export function enregistrerBilan(s: Sauvegarde, b: Bilan, coupsDeFeu = 0): Sauvegarde {
  const ancien = s.niveaux[b.niveauId] ?? { etoiles: 0, meilleur: 0 };
  // Les pièces ne sont gagnées que si le restaurant n'a pas fermé (moitié sinon).
  const gain = b.reussi ? b.pieces : Math.floor(b.pieces / 2);
  return {
    ...s,
    pieces: s.pieces + gain,
    niveaux: {
      ...s.niveaux,
      [b.niveauId]: { etoiles: Math.max(ancien.etoiles, b.etoiles), meilleur: Math.max(ancien.meilleur, b.pieces) },
    },
    stats: {
      clientsServis: s.stats.clientsServis + b.servis,
      piecesGagnees: s.stats.piecesGagnees + gain,
      coupsDeFeu: s.stats.coupsDeFeu + coupsDeFeu,
      parties: s.stats.parties + 1,
    },
    tutorielVu: true,
  };
}

/** Retient que le premier geste guidé est acquis : la main fantôme ne sera plus montrée. */
export function marquerGuide(s: Sauvegarde): Sauvegarde {
  return s.guideFait ? s : { ...s, guideFait: true };
}

export function prochainCout(s: Sauvegarde, id: string): number | null {
  const a = amelioration(id);
  const n = s.ameliorations[id] ?? 0;
  return a.couts[n] ?? null;
}

export type ResultatAchat = { ok: true; sauvegarde: Sauvegarde } | { ok: false; raison: 'max' | 'pieces' | 'verrou' };

export function acheter(s: Sauvegarde, id: string): ResultatAchat {
  const a = amelioration(id);
  if (!lieuDebloque(s, a.venue)) return { ok: false, raison: 'verrou' };
  const cout = prochainCout(s, id);
  if (cout === null) return { ok: false, raison: 'max' };
  if (s.pieces < cout) return { ok: false, raison: 'pieces' };
  return {
    ok: true,
    sauvegarde: { ...s, pieces: s.pieces - cout, ameliorations: { ...s.ameliorations, [id]: (s.ameliorations[id] ?? 0) + 1 } },
  };
}

export function ameliorationsDuLieu(venue: VenueId): typeof AMELIORATIONS {
  return AMELIORATIONS.filter((a) => a.venue === venue);
}

/** Le premier niveau débloqué sans étoile (pour « Continuer »). */
export function niveauConseille(s: Sauvegarde): string {
  const n = NIVEAUX.find((x) => niveauDebloque(s, x.id) && (s.niveaux[x.id]?.etoiles ?? 0) === 0);
  return (n ?? NIVEAUX.filter((x) => niveauDebloque(s, x.id)).at(-1) ?? NIVEAUX[0]!).id;
}
