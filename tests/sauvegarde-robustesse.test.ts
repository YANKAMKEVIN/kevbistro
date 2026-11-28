import { describe, expect, it } from 'vitest';
import {
  charger, CLE_ILLISIBLE, CLE_PRINCIPALE, CLE_SECOURS, deserialiser, ecrire, migrer, sauvegardeNeuve, serialiser, somme,
  stockageMemoire, valider, VERSION_SAUVEGARDE,
} from '../src/core/save/sauvegarde';
import type { Sauvegarde, Stockage } from '../src/core/save/sauvegarde';
import { creerRng, aleatoire } from '../src/core/rng';

const exemple = (): Sauvegarde => ({
  ...sauvegardeNeuve(1000),
  pieces: 321,
  niveaux: { 'toit-1': { etoiles: 3, meilleur: 104 }, 'toit-2': { etoiles: 1, meilleur: 90 } },
  ameliorations: { toit_grill_vite: 2 },
  reglages: { musique: false, sons: true, vibrations: false },
  stats: { clientsServis: 14, piecesGagnees: 400, coupsDeFeu: 2, parties: 3 },
  tutorielVu: true,
});

const enveloppe = (donnees: unknown): string => {
  const texte = JSON.stringify(donnees);
  return JSON.stringify({ somme: somme(texte), donnees: texte });
};

describe('lecture d’une sauvegarde corrompue', () => {
  const illisibles: [string, string | null][] = [
    ['absente', null],
    ['vide', ''],
    ['JSON tronqué', serialiser(exemple()).slice(0, 40)],
    ['texte quelconque', 'bonjour'],
    ['nombre', '42'],
    ['null', 'null'],
    ['tableau', '[1,2,3]'],
    ['enveloppe sans somme', JSON.stringify({ donnees: JSON.stringify(exemple()) })],
    ['données qui ne sont pas un objet', enveloppe([1, 2])],
    ['données JSON invalides', JSON.stringify({ somme: somme('{oups'), donnees: '{oups' })],
    ['version inconnue', enveloppe({ version: 0, pieces: 5 })],
    ['version future', enveloppe({ version: VERSION_SAUVEGARDE + 1, pieces: 5 })],
    ['version non numérique', enveloppe({ version: 'deux', pieces: 5 })],
  ];
  for (const [nom, texte] of illisibles) {
    it(`${nom} : renvoie null sans lever d’exception`, () => {
      expect(deserialiser(texte)).toBeNull();
    });
  }

  it('une seule lettre modifiée dans les données est détectée', () => {
    const texte = serialiser(exemple());
    const altere = texte.replace('"pieces\\":321', '"pieces\\":999');
    expect(altere).not.toBe(texte);
    expect(deserialiser(altere)).toBeNull();
  });

  it('résiste à 500 mutations aléatoires d’une sauvegarde valide', () => {
    const texte = serialiser(exemple());
    const r = creerRng(7);
    for (let i = 0; i < 500; i++) {
      const chars = [...texte];
      const n = 1 + Math.floor(aleatoire(r) * 5);
      for (let k = 0; k < n; k++) {
        const pos = Math.floor(aleatoire(r) * chars.length);
        const mode = aleatoire(r);
        if (mode < 0.33) chars.splice(pos, 1);
        else if (mode < 0.66) chars[pos] = String.fromCharCode(32 + Math.floor(aleatoire(r) * 90));
        else chars.splice(pos, 0, '}');
      }
      const resultat = deserialiser(chars.join(''));
      // Soit la corruption est détectée, soit le résultat est une sauvegarde valide et normalisée.
      if (resultat) expect(valider(resultat as unknown as Record<string, unknown>)).toEqual(resultat);
    }
  });
});

describe('validation', () => {
  it('valider est idempotent', () => {
    const une = valider(exemple() as unknown as Record<string, unknown>, 5);
    const deux = valider(une as unknown as Record<string, unknown>, 5);
    expect(deux).toEqual(une);
  });

  it('les nombres non finis, négatifs ou décimaux sont normalisés', () => {
    const s = valider({ version: 2, pieces: Infinity, stats: { clientsServis: NaN, piecesGagnees: -3, coupsDeFeu: 2.9, parties: '4' } }, 1);
    expect(s.pieces).toBe(0);
    expect(s.stats).toEqual({ clientsServis: 0, piecesGagnees: 0, coupsDeFeu: 2, parties: 0 });
  });

  it('des champs du mauvais type retombent sur les valeurs par défaut', () => {
    const s = valider({ version: 2, niveaux: 'x', ameliorations: [1, 2], reglages: null, stats: 7, tutorielVu: 'oui' }, 1);
    expect(s.niveaux).toEqual({});
    expect(s.ameliorations).toEqual({});
    expect(s.reglages).toEqual({ musique: true, sons: true, vibrations: true });
    expect(s.tutorielVu).toBe(false);
  });

  it('une sauvegarde sans date reçoit la date courante', () => {
    const s = valider({ version: 2 }, 777);
    expect(s.creeLe).toBe(777);
    expect(s.majLe).toBe(777);
  });
});

describe('migrations', () => {
  it('v1 sans étoiles : tutoriel non vu, valeurs par défaut', () => {
    const s = valider(migrer({ v: 1, coins: 12 }), 3);
    expect(s.pieces).toBe(12);
    expect(s.niveaux).toEqual({});
    expect(s.tutorielVu).toBe(false);
    expect(s.reglages.musique).toBe(true);
  });

  it('v1 avec des étoiles invalides : elles sont nettoyées', () => {
    const s = valider(migrer({ v: 1, coins: 'beaucoup', stars: { 'toit-1': 9, 'toit-2': 'trois' }, created: 50 }), 3);
    expect(s.pieces).toBe(0);
    expect(s.niveaux).toEqual({ 'toit-1': { etoiles: 3, meilleur: 0 }, 'toit-2': { etoiles: 0, meilleur: 0 } });
    expect(s.creeLe).toBe(50);
  });

  it('une sauvegarde v1 brute (sans enveloppe) est relue puis réécrite au format courant', () => {
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, JSON.stringify({ v: 1, coins: 80, stars: { 'toit-1': 2 }, music: false }));
    const { sauvegarde, source } = charger(st);
    expect(source).toBe('principale');
    expect(sauvegarde.version).toBe(VERSION_SAUVEGARDE);
    expect(sauvegarde.pieces).toBe(80);
    ecrire(st, sauvegarde);
    const relue = JSON.parse(st.getItem(CLE_PRINCIPALE)!) as { donnees: string };
    expect(JSON.parse(relue.donnees).version).toBe(VERSION_SAUVEGARDE);
    expect(deserialiser(st.getItem(CLE_SECOURS))?.pieces).toBe(80); // l'ancienne v1 reste en secours
  });

  it('la version courante ne subit aucune migration', () => {
    const d = { ...exemple() } as unknown as Record<string, unknown>;
    expect(migrer(d)).toBe(d);
  });
});

describe('stockage', () => {
  it('écrire met à jour majLe', () => {
    const st = stockageMemoire();
    ecrire(st, exemple(), 123456);
    expect(deserialiser(st.getItem(CLE_PRINCIPALE))?.majLe).toBe(123456);
  });

  it('principale et secours corrompues : partie neuve', () => {
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, '{cassé');
    st.setItem(CLE_SECOURS, 'cassé aussi');
    expect(charger(st).source).toBe('neuve');
  });

  it('une principale illisible est mise de côté, jamais écrasée sans copie', () => {
    const st = stockageMemoire();
    const future = enveloppe({ version: VERSION_SAUVEGARDE + 3, pieces: 9999 });
    st.setItem(CLE_PRINCIPALE, future);
    const { sauvegarde, source } = charger(st);
    expect(source).toBe('neuve');
    expect(ecrire(st, sauvegarde)).toBe(true);
    expect(st.getItem(CLE_ILLISIBLE)).toBe(future);
    expect(deserialiser(st.getItem(CLE_PRINCIPALE))).not.toBeNull();
  });

  it('une principale corrompue n’écrase pas une copie de secours valide', () => {
    const st = stockageMemoire();
    ecrire(st, { ...exemple(), pieces: 1 });
    ecrire(st, { ...exemple(), pieces: 2 }); // secours = 1
    st.setItem(CLE_PRINCIPALE, '{corrompue');
    const { sauvegarde, source } = charger(st);
    expect(source).toBe('secours');
    expect(sauvegarde.pieces).toBe(1);
    ecrire(st, { ...sauvegarde, pieces: 3 });
    expect(deserialiser(st.getItem(CLE_SECOURS))?.pieces).toBe(1);
    expect(deserialiser(st.getItem(CLE_PRINCIPALE))?.pieces).toBe(3);
    expect(st.getItem(CLE_ILLISIBLE)).toBe('{corrompue');
  });

  it('lecture interdite mais écriture possible : on repart de zéro sans planter', () => {
    const memoire = stockageMemoire();
    const st: Stockage = { ...memoire, getItem: () => { throw new Error('SecurityError'); } };
    expect(charger(st).source).toBe('neuve');
    expect(ecrire(st, exemple())).toBe(false);
  });

  it('quota dépassé à l’écriture : renvoie false et garde l’ancienne principale', () => {
    const memoire = stockageMemoire();
    ecrire(memoire, { ...exemple(), pieces: 5 });
    const st: Stockage = { getItem: (c) => memoire.getItem(c), removeItem: (c) => memoire.removeItem(c), setItem: (c, v) => { if (c === CLE_PRINCIPALE) throw new Error('QuotaExceededError'); memoire.setItem(c, v); } };
    expect(ecrire(st, { ...exemple(), pieces: 6 })).toBe(false);
    expect(charger(memoire).sauvegarde.pieces).toBe(5);
  });

  it('cent écritures successives restent cohérentes (principale = dernière, secours = avant-dernière)', () => {
    const st = stockageMemoire();
    for (let i = 1; i <= 100; i++) ecrire(st, { ...exemple(), pieces: i });
    expect(charger(st).sauvegarde.pieces).toBe(100);
    expect(deserialiser(st.getItem(CLE_SECOURS))?.pieces).toBe(99);
    expect(st.donnees.size).toBe(2);
  });
});
