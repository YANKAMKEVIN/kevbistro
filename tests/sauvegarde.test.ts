import { describe, expect, it } from 'vitest';
import {
  CLE_PRINCIPALE, CLE_SECOURS, VERSION_SAUVEGARDE, charger, deserialiser, ecrire, migrer,
  sauvegardeNeuve, serialiser, somme, stockageMemoire, valider,
} from '../src/core/save/sauvegarde';

describe('sauvegarde versionnée', () => {
  it('aller-retour sans perte', () => {
    const s = { ...sauvegardeNeuve(1000), pieces: 321, niveaux: { 'toit-1': { etoiles: 3, meilleur: 99 } }, ameliorations: { toit_deco: 2 } };
    expect(deserialiser(serialiser(s), 1000)).toEqual(s);
  });

  it('une somme de contrôle invalide est rejetée', () => {
    const texte = serialiser({ ...sauvegardeNeuve(), pieces: 50 });
    const abime = texte.replace('pieces\\":50', 'pieces\\":99999');
    expect(abime).not.toBe(texte);
    expect(deserialiser(abime)).toBeNull();
  });

  it('repart de la copie de secours si la principale est corrompue', () => {
    const st = stockageMemoire();
    ecrire(st, { ...sauvegardeNeuve(), pieces: 10 });
    ecrire(st, { ...sauvegardeNeuve(), pieces: 20 });
    expect(charger(st).sauvegarde.pieces).toBe(20);
    st.setItem(CLE_PRINCIPALE, '{"somme":"0000","donnees":"{}"');
    const r = charger(st);
    expect(r.source).toBe('secours');
    expect(r.sauvegarde.pieces).toBe(10);
  });

  it('une sauvegarde absente donne une partie neuve', () => {
    const r = charger(stockageMemoire());
    expect(r.source).toBe('neuve');
    expect(r.sauvegarde.version).toBe(VERSION_SAUVEGARDE);
  });

  it('migre une sauvegarde v1 du prototype', () => {
    const v1 = { v: 1, coins: 75, stars: { 'toit-1': 2, 'toit-2': 1 }, music: false, created: 5 };
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, JSON.stringify(v1));
    const s = charger(st).sauvegarde;
    expect(s.version).toBe(VERSION_SAUVEGARDE);
    expect(s.pieces).toBe(75);
    expect(s.niveaux['toit-1']).toEqual({ etoiles: 2, meilleur: 0 });
    expect(s.reglages.musique).toBe(false);
    expect(s.tutorielVu).toBe(true);
    // Qui a déjà des étoiles sait jouer : la main fantôme ne lui est pas remontrée.
    expect(s.guideFait).toBe(true);
  });

  it('migre une sauvegarde v2 : le guidage est acquis si un service a déjà été terminé', () => {
    const v2 = (tutorielVu: boolean): string => {
      const brut: Record<string, unknown> = { ...sauvegardeNeuve(5), version: 2, pieces: 40, tutorielVu };
      delete brut['guideFait'];
      const donnees = JSON.stringify(brut);
      return JSON.stringify({ somme: somme(donnees), donnees });
    };
    const ancien = deserialiser(v2(true), 5)!;
    expect(ancien).toMatchObject({ version: 3, pieces: 40, tutorielVu: true, guideFait: true });
    expect(deserialiser(v2(false), 5)).toMatchObject({ version: 3, tutorielVu: false, guideFait: false });
    expect(migrer({ version: 2, tutorielVu: 'oui' })['guideFait']).toBe(false);
    // Aller-retour : le drapeau survit à l'écriture.
    expect(deserialiser(serialiser(ancien), 5)!.guideFait).toBe(true);
    expect(valider({ version: 3, guideFait: 'oui' }, 1).guideFait).toBe(false);
  });

  it('refuse une version future plutôt que de l’écraser', () => {
    expect(() => migrer({ version: 99 })).toThrow();
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, JSON.stringify({ somme: somme('{"version":99}'), donnees: '{"version":99}' }));
    expect(charger(st).source).toBe('neuve');
  });

  it('nettoie les valeurs invalides', () => {
    const s = valider({ version: 2, pieces: -5, niveaux: { a: { etoiles: 12, meilleur: 'x' }, b: 3 }, ameliorations: { x: 2.7, y: -1 }, reglages: { sons: 'oui' } }, 7);
    expect(s.pieces).toBe(0);
    expect(s.niveaux).toEqual({ a: { etoiles: 3, meilleur: 0 } });
    expect(s.ameliorations).toEqual({ x: 2, y: 0 });
    expect(s.reglages.sons).toBe(true);
    expect(s.creeLe).toBe(7);
  });

  it('survit à un stockage plein ou interdit', () => {
    const st = { getItem: () => { throw new Error('interdit'); }, setItem: () => { throw new Error('plein'); }, removeItem: () => undefined };
    expect(ecrire(st, sauvegardeNeuve())).toBe(false);
    expect(charger(st).source).toBe('neuve');
  });

  it('la copie de secours garde l’avant-dernière version valide', () => {
    const st = stockageMemoire();
    ecrire(st, { ...sauvegardeNeuve(), pieces: 1 });
    ecrire(st, { ...sauvegardeNeuve(), pieces: 2 });
    expect(deserialiser(st.getItem(CLE_SECOURS))?.pieces).toBe(1);
  });
});
