import { describe, expect, it } from 'vitest';
import { CLE_ILLISIBLE, CLE_PRINCIPALE, CLE_SECOURS, charger, deserialiser, ecrire, sauvegardeNeuve, serialiser, somme, stockageMemoire } from '../src/core/save/sauvegarde';
import type { Sauvegarde, Stockage } from '../src/core/save/sauvegarde';
import { importer, lireImport, messageRefus, TAILLE_MAX_IMPORT, texteExport } from '../src/core/save/transfert';

const partie = (pieces: number): Sauvegarde => ({ ...sauvegardeNeuve(1000), pieces, tutorielVu: true, niveaux: { 'toit-1': { etoiles: 2, meilleur: 90 } } });

describe('Transfert de partie : export', () => {
  it('le fichier exporté est la même enveloppe que le stockage, relisible telle quelle', () => {
    const s = partie(321);
    const texte = texteExport(s);
    expect(texte).toBe(serialiser(s));
    expect(deserialiser(texte)?.pieces).toBe(321);
  });

  it('export puis import : la partie revient à l’identique (aller-retour)', () => {
    const s = partie(55);
    const lu = lireImport(texteExport(s));
    expect(lu.ok).toBe(true);
    if (lu.ok) expect(lu.sauvegarde).toEqual(s);
  });
});

describe('Transfert de partie : lecture d’un fichier', () => {
  it('refuse un fichier vide ou blanc', () => {
    expect(lireImport('')).toEqual({ ok: false, raison: 'vide' });
    expect(lireImport('  \n ')).toEqual({ ok: false, raison: 'vide' });
  });

  it('refuse un fichier trop gros sans l’analyser', () => {
    expect(lireImport('x'.repeat(TAILLE_MAX_IMPORT + 1))).toEqual({ ok: false, raison: 'trop-gros' });
  });

  it('refuse un JSON cassé, un tableau, une image, un objet sans rapport', () => {
    for (const t of ['{abime', '[1,2,3]', '\u0089PNG\r\n', '"texte"', '{"donnees":"{pas du json"}']) {
      expect(lireImport(t)).toEqual({ ok: false, raison: 'illisible' });
    }
  });

  it('signale une sauvegarde venue d’une version plus récente', () => {
    const donnees = JSON.stringify({ ...partie(9), version: 99 });
    expect(lireImport(JSON.stringify({ somme: somme(donnees), donnees }))).toEqual({ ok: false, raison: 'future' });
  });

  it('accepte une copie abîmée mais lisible (somme fausse), et l’ancien format v1 sans enveloppe', () => {
    const abimee = JSON.stringify({ somme: 'deadbeef', donnees: JSON.stringify(partie(12)) });
    const r1 = lireImport(abimee);
    expect(r1.ok && r1.sauvegarde.pieces).toBe(12);
    const v1 = JSON.stringify({ v: 1, coins: 40, stars: { 'toit-1': 1 } });
    const r2 = lireImport(v1);
    expect(r2.ok && r2.sauvegarde.pieces).toBe(40);
  });

  it('nettoie les valeurs aberrantes du fichier (validation commune avec le stockage)', () => {
    const r = lireImport(JSON.stringify({ ...partie(10), pieces: -50 }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.sauvegarde.pieces).toBeGreaterThanOrEqual(0);
  });

  it('chaque refus a un message pour le joueur', () => {
    for (const r of ['vide', 'trop-gros', 'future', 'illisible'] as const) expect(messageRefus(r).length).toBeGreaterThan(10);
  });
});

describe('Transfert de partie : import', () => {
  it('remplace la partie et garde l’ancienne en copie de secours', () => {
    const st = stockageMemoire();
    ecrire(st, partie(100));
    const nouvelle = partie(999);
    const texte = texteExport(nouvelle);
    expect(importer(st, nouvelle, texte)?.pieces).toBe(999);
    expect(charger(st).sauvegarde.pieces).toBe(999);
    expect(deserialiser(st.getItem(CLE_SECOURS))?.pieces).toBe(100);
  });

  it('importer la sauvegarde mise de côté elle-même la retire de la liste d’attente', () => {
    const st = stockageMemoire();
    const texte = JSON.stringify({ somme: 'deadbeef', donnees: JSON.stringify(partie(7)) });
    st.setItem(CLE_ILLISIBLE, texte);
    const lu = lireImport(texte);
    if (!lu.ok) throw new Error('devrait être lisible');
    importer(st, lu.sauvegarde, texte);
    expect(st.getItem(CLE_ILLISIBLE)).toBeNull();
    expect(charger(st).sauvegarde.pieces).toBe(7);
  });

  it('une autre sauvegarde mise de côté n’est pas touchée', () => {
    const st = stockageMemoire();
    st.setItem(CLE_ILLISIBLE, '{autre');
    const s = partie(3);
    importer(st, s, texteExport(s));
    expect(st.getItem(CLE_ILLISIBLE)).toBe('{autre');
  });

  it('stockage qui refuse l’écriture : renvoie null et ne change rien', () => {
    const base = stockageMemoire();
    ecrire(base, partie(100));
    const avant = base.getItem(CLE_PRINCIPALE);
    const plein: Stockage = { getItem: (c) => base.getItem(c), setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: (c) => base.removeItem(c) };
    const s = partie(5);
    expect(importer(plein, s, texteExport(s))).toBeNull();
    expect(base.getItem(CLE_PRINCIPALE)).toBe(avant);
  });

  it('stockage illisible après écriture : l’import réussit quand même', () => {
    const base = stockageMemoire();
    let lectures = 0;
    const capricieux: Stockage = {
      getItem: (c) => { lectures++; if (c === CLE_ILLISIBLE) throw new Error('SecurityError'); return base.getItem(c); },
      setItem: (c, v) => base.setItem(c, v),
      removeItem: (c) => base.removeItem(c),
    };
    const s = partie(8);
    expect(importer(capricieux, s, texteExport(s))?.pieces).toBe(8);
    expect(lectures).toBeGreaterThan(0);
  });
});
