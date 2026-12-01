/**
 * Sauvegarde versionnée et robuste.
 * - Schéma versionné avec migrations successives (v1 → v2 → v3 → …).
 * - Somme de contrôle pour détecter une écriture corrompue.
 * - Copie de secours : si la principale est illisible, on repart de la copie.
 * - Validation stricte : un champ invalide est remplacé par sa valeur par défaut.
 */

export const VERSION_SAUVEGARDE = 3;
export const CLE_PRINCIPALE = 'kevbistro.sauvegarde';
export const CLE_SECOURS = 'kevbistro.sauvegarde.secours';
/** Dernière sauvegarde illisible (corrompue ou d'une version future), mise de côté au lieu d'être écrasée. */
export const CLE_ILLISIBLE = 'kevbistro.sauvegarde.illisible';

export interface ResultatNiveau {
  etoiles: number;
  meilleur: number;
}

export interface Reglages {
  musique: boolean;
  sons: boolean;
  vibrations: boolean;
}

export interface Stats {
  clientsServis: number;
  piecesGagnees: number;
  coupsDeFeu: number;
  parties: number;
}

export interface Sauvegarde {
  version: typeof VERSION_SAUVEGARDE;
  pieces: number;
  niveaux: Record<string, ResultatNiveau>;
  ameliorations: Record<string, number>;
  reglages: Reglages;
  stats: Stats;
  tutorielVu: boolean;
  /** Le premier geste guidé est acquis (un client servi main dans la main) : la main fantôme ne revient plus. */
  guideFait: boolean;
  creeLe: number;
  majLe: number;
}

/** Interface minimale de stockage (localStorage ou mémoire en test). */
export interface Stockage {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
  removeItem(cle: string): void;
}

export function sauvegardeNeuve(maintenant = Date.now()): Sauvegarde {
  return {
    version: VERSION_SAUVEGARDE,
    pieces: 0,
    niveaux: {},
    ameliorations: {},
    reglages: { musique: true, sons: true, vibrations: true },
    stats: { clientsServis: 0, piecesGagnees: 0, coupsDeFeu: 0, parties: 0 },
    tutorielVu: false,
    guideFait: false,
    creeLe: maintenant,
    majLe: maintenant,
  };
}

/** Hachage FNV-1a 32 bits, suffisant pour détecter une corruption. */
export function somme(texte: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

type Brut = Record<string, unknown>;
const estObjet = (v: unknown): v is Brut => typeof v === 'object' && v !== null && !Array.isArray(v);
const entierPositif = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : def);
const booleen = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);

/** Migrations : chaque entrée transforme la version N en N+1. */
const MIGRATIONS: Record<number, (d: Brut) => Brut> = {
  // v1 (prototype) : { v: 1, coins, stars: { [niveau]: n }, music }
  1: (d) => ({
    version: 2,
    pieces: d['coins'],
    niveaux: Object.fromEntries(
      Object.entries(estObjet(d['stars']) ? d['stars'] : {}).map(([id, n]) => [id, { etoiles: n, meilleur: 0 }]),
    ),
    ameliorations: {},
    reglages: { musique: d['music'] ?? true, sons: true, vibrations: true },
    stats: {},
    tutorielVu: Object.keys(estObjet(d['stars']) ? d['stars'] : {}).length > 0,
    creeLe: d['created'],
    majLe: d['created'],
  }),
  // v2 : pas de drapeau de guidage. Qui a déjà terminé un service sait jouer : la main fantôme ne lui est pas remontrée.
  2: (d) => ({ ...d, version: 3, guideFait: d['tutorielVu'] === true }),
};

export function migrer(d: Brut): Brut {
  let courant = d;
  let version = typeof courant['version'] === 'number' ? courant['version'] : typeof courant['v'] === 'number' ? courant['v'] : 0;
  if (version > VERSION_SAUVEGARDE) throw new Error(`Sauvegarde d'une version future (${version})`);
  while (version < VERSION_SAUVEGARDE) {
    const m = MIGRATIONS[version];
    if (!m) throw new Error(`Aucune migration depuis la version ${version}`);
    courant = m(courant);
    version++;
  }
  return courant;
}

/** Valide et normalise une sauvegarde à la version courante. */
export function valider(d: Brut, maintenant = Date.now()): Sauvegarde {
  const neuve = sauvegardeNeuve(maintenant);
  const niveaux: Record<string, ResultatNiveau> = {};
  if (estObjet(d['niveaux'])) {
    for (const [id, r] of Object.entries(d['niveaux'])) {
      if (!estObjet(r)) continue;
      niveaux[id] = { etoiles: Math.min(3, entierPositif(r['etoiles'], 0)), meilleur: entierPositif(r['meilleur'], 0) };
    }
  }
  const ameliorations: Record<string, number> = {};
  if (estObjet(d['ameliorations'])) {
    for (const [id, n] of Object.entries(d['ameliorations'])) ameliorations[id] = entierPositif(n, 0);
  }
  const reg = estObjet(d['reglages']) ? d['reglages'] : {};
  const st = estObjet(d['stats']) ? d['stats'] : {};
  return {
    version: VERSION_SAUVEGARDE,
    pieces: entierPositif(d['pieces'], 0),
    niveaux,
    ameliorations,
    reglages: {
      musique: booleen(reg['musique'], neuve.reglages.musique),
      sons: booleen(reg['sons'], neuve.reglages.sons),
      vibrations: booleen(reg['vibrations'], neuve.reglages.vibrations),
    },
    stats: {
      clientsServis: entierPositif(st['clientsServis'], 0),
      piecesGagnees: entierPositif(st['piecesGagnees'], 0),
      coupsDeFeu: entierPositif(st['coupsDeFeu'], 0),
      parties: entierPositif(st['parties'], 0),
    },
    tutorielVu: booleen(d['tutorielVu'], false),
    guideFait: booleen(d['guideFait'], false),
    creeLe: entierPositif(d['creeLe'], maintenant),
    majLe: entierPositif(d['majLe'], maintenant),
  };
}

export function serialiser(s: Sauvegarde): string {
  const donnees = JSON.stringify(s);
  return JSON.stringify({ somme: somme(donnees), donnees });
}

/** Lit une enveloppe ; renvoie null si absente, corrompue ou illisible. */
export function deserialiser(texte: string | null, maintenant = Date.now()): Sauvegarde | null {
  if (!texte) return null;
  try {
    const env: unknown = JSON.parse(texte);
    let brut: unknown;
    if (estObjet(env) && typeof env['donnees'] === 'string') {
      if (env['somme'] !== somme(env['donnees'])) return null;
      brut = JSON.parse(env['donnees']);
    } else {
      brut = env; // ancien format sans enveloppe (v1)
    }
    if (!estObjet(brut)) return null;
    return valider(migrer(brut), maintenant);
  } catch {
    return null;
  }
}

export function charger(st: Stockage, maintenant = Date.now()): { sauvegarde: Sauvegarde; source: 'principale' | 'secours' | 'neuve' } {
  const lire = (cle: string): string | null => {
    try {
      return st.getItem(cle);
    } catch {
      return null;
    }
  };
  const principale = deserialiser(lire(CLE_PRINCIPALE), maintenant);
  if (principale) return { sauvegarde: principale, source: 'principale' };
  const secours = deserialiser(lire(CLE_SECOURS), maintenant);
  if (secours) return { sauvegarde: secours, source: 'secours' };
  return { sauvegarde: sauvegardeNeuve(maintenant), source: 'neuve' };
}

/**
 * Écrit la sauvegarde ; l'ancienne principale valide devient la copie de secours.
 * Une principale illisible (corrompue, ou écrite par une version plus récente du jeu)
 * n'est jamais perdue : elle est mise de côté sous CLE_ILLISIBLE avant d'être remplacée.
 */
export function ecrire(st: Stockage, s: Sauvegarde, maintenant = Date.now()): boolean {
  try {
    const actuelle = st.getItem(CLE_PRINCIPALE);
    if (actuelle) {
      if (deserialiser(actuelle)) st.setItem(CLE_SECOURS, actuelle);
      else st.setItem(CLE_ILLISIBLE, actuelle);
    }
    st.setItem(CLE_PRINCIPALE, serialiser({ ...s, majLe: maintenant }));
    return true;
  } catch {
    return false;
  }
}

export function stockageMemoire(): Stockage & { donnees: Map<string, string> } {
  const donnees = new Map<string, string>();
  return {
    donnees,
    getItem: (c) => donnees.get(c) ?? null,
    setItem: (c, v) => void donnees.set(c, v),
    removeItem: (c) => void donnees.delete(c),
  };
}
