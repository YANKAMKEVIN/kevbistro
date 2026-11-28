import { describe, expect, it } from 'vitest';
import {
  CLE_ILLISIBLE, CLE_PRINCIPALE, CLE_SECOURS, charger, ecrire, sauvegardeNeuve, serialiser, somme, stockageMemoire,
} from '../src/core/save/sauvegarde';
import type { Sauvegarde, Stockage } from '../src/core/save/sauvegarde';
import { diagnosticMisDeCote, diagnostiquer, mettreDeCote, nomExport, oublier, restaurer, resume } from '../src/core/save/recuperation';

const T = 1_700_000_000_000;

function avancee(pieces = 777): Sauvegarde {
  return { ...sauvegardeNeuve(T), pieces, tutorielVu: true, niveaux: { 'toit-1': { etoiles: 3, meilleur: 120 }, 'toit-2': { etoiles: 2, meilleur: 90 } } };
}

/** Enveloppe valide dont on a abîmé la somme de contrôle (bit qui a sauté, écriture coupée…). */
function sommeFausse(s: Sauvegarde): string {
  const donnees = JSON.stringify(s);
  return JSON.stringify({ somme: 'deadbeef', donnees });
}

function future(version = 9): string {
  const donnees = JSON.stringify({ ...avancee(), version, nouveauChamp: [1, 2, 3] });
  return JSON.stringify({ somme: somme(donnees), donnees });
}

describe('Diagnostic d’une sauvegarde mise de côté', () => {
  it('absente quand il n’y a rien', () => {
    expect(diagnostiquer(null)).toEqual({ etat: 'absente' });
    expect(diagnostiquer('')).toEqual({ etat: 'absente' });
  });

  it('somme fausse mais contenu lisible : réparable, avec la progression d’origine', () => {
    const d = diagnostiquer(sommeFausse(avancee()), T);
    expect(d.etat).toBe('reparable');
    if (d.etat !== 'reparable') return;
    expect(d.sauvegarde.pieces).toBe(777);
    expect(d.sauvegarde.niveaux['toit-1']).toEqual({ etoiles: 3, meilleur: 120 });
  });

  it('les champs abîmés sont normalisés à la restauration', () => {
    const donnees = JSON.stringify({ ...avancee(), pieces: -5, niveaux: { 'toit-1': { etoiles: 99 } } });
    const d = diagnostiquer(JSON.stringify({ somme: '0', donnees }), T);
    expect(d.etat).toBe('reparable');
    if (d.etat !== 'reparable') return;
    expect(d.sauvegarde.pieces).toBe(0);
    expect(d.sauvegarde.niveaux['toit-1']?.etoiles).toBe(3);
  });

  it('un ancien format v1 sans enveloppe est réparable (migré)', () => {
    const d = diagnostiquer(JSON.stringify({ v: 1, coins: 40, stars: { 'toit-1': 2 }, music: false, created: T }), T);
    expect(d.etat).toBe('reparable');
    if (d.etat === 'reparable') expect(d.sauvegarde.reglages.musique).toBe(false);
  });

  it('version future : reconnue comme telle, jamais « réparée »', () => {
    const d = diagnostiquer(future(7), T);
    expect(d).toMatchObject({ etat: 'future', version: 7 });
  });

  it.each([
    ['JSON tronqué', '{"somme":"abc","donnees":"{\\"pieces\\":1'],
    ['données tronquées', JSON.stringify({ somme: '1', donnees: '{"pieces":' })],
    ['tableau', '[1,2,3]'],
    ['nombre', '42'],
    ['version inconnue (0)', JSON.stringify({ somme: '1', donnees: '{"pieces":99999}' })],
    ['texte quelconque', 'pas du json du tout'],
  ])('%s : irrécupérable, mais le texte est conservé pour l’export', (_nom, texte) => {
    const d = diagnostiquer(texte, T);
    expect(d.etat).toBe('irrecuperable');
    if (d.etat === 'irrecuperable') expect(d.texte).toBe(texte);
  });

  it('le résumé parle au joueur', () => {
    expect(resume(diagnostiquer(sommeFausse(avancee()), T))).toContain('5 étoiles, 777 pièces');
    expect(resume(diagnostiquer(future(4), T))).toContain('version plus récente');
    expect(resume(diagnostiquer('xx', T))).toContain('trop abîmée');
    expect(resume({ etat: 'absente' })).toBe('');
  });

  it('nom du fichier d’export daté', () => {
    expect(nomExport(Date.UTC(2026, 10, 28))).toBe('kevbistro-sauvegarde-2026-11-28.json');
  });
});

describe('Mise de côté au démarrage', () => {
  it('une principale illisible est copiée sans être effacée', () => {
    const st = stockageMemoire();
    const texte = sommeFausse(avancee());
    st.setItem(CLE_PRINCIPALE, texte);
    expect(mettreDeCote(st, T)).toBe(true);
    expect(st.getItem(CLE_ILLISIBLE)).toBe(texte);
    expect(st.getItem(CLE_PRINCIPALE)).toBe(texte);
  });

  it('une principale valide ne déclenche rien', () => {
    const st = stockageMemoire();
    ecrire(st, avancee(), T);
    expect(mettreDeCote(st, T)).toBe(false);
    expect(st.getItem(CLE_ILLISIBLE)).toBeNull();
  });

  it('une sauvegarde mise de côté lors d’une session précédente est signalée', () => {
    const st = stockageMemoire();
    ecrire(st, avancee(), T);
    st.setItem(CLE_ILLISIBLE, future());
    expect(mettreDeCote(st, T)).toBe(true);
  });

  it('stockage interdit : pas d’exception', () => {
    const interdit: Stockage = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('SecurityError'); },
      removeItem: () => { throw new Error('SecurityError'); },
    };
    expect(mettreDeCote(interdit, T)).toBe(false);
    expect(diagnosticMisDeCote(interdit, T)).toEqual({ etat: 'absente' });
    expect(restaurer(interdit, T)).toBeNull();
    expect(() => oublier(interdit)).not.toThrow();
  });
});

describe('Restauration', () => {
  it('au démarrage (principale = l’illisible) : la sauvegarde d’origine redevient la principale', () => {
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, sommeFausse(avancee()));
    mettreDeCote(st, T);
    const s = restaurer(st, T);
    expect(s?.pieces).toBe(777);
    expect(charger(st, T)).toMatchObject({ source: 'principale', sauvegarde: { pieces: 777 } });
    expect(st.getItem(CLE_ILLISIBLE)).toBeNull();
    // L'illisible n'a pas été remise de côté par-dessus pendant l'écriture.
    expect(diagnosticMisDeCote(st, T)).toEqual({ etat: 'absente' });
  });

  it('après avoir rejoué : la partie actuelle devient la copie de secours', () => {
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, sommeFausse(avancee()));
    // Le joueur a recommencé une partie : la première écriture met l'illisible de côté.
    ecrire(st, { ...sauvegardeNeuve(T), pieces: 12 }, T);
    expect(diagnosticMisDeCote(st, T).etat).toBe('reparable');
    restaurer(st, T);
    expect(charger(st, T).sauvegarde.pieces).toBe(777);
    const secours = JSON.parse(st.getItem(CLE_SECOURS)!) as { donnees: string };
    expect(JSON.parse(secours.donnees).pieces).toBe(12);
  });

  it('une sauvegarde future ou irrécupérable n’est jamais restaurée ni effacée', () => {
    for (const texte of [future(), 'abîmé']) {
      const st = stockageMemoire();
      ecrire(st, { ...sauvegardeNeuve(T), pieces: 5 }, T);
      st.setItem(CLE_ILLISIBLE, texte);
      expect(restaurer(st, T)).toBeNull();
      expect(st.getItem(CLE_ILLISIBLE)).toBe(texte);
      expect(charger(st, T).sauvegarde.pieces).toBe(5);
    }
  });

  it('écriture refusée pendant la restauration : null, rien n’est oublié', () => {
    const st = stockageMemoire();
    ecrire(st, { ...sauvegardeNeuve(T), pieces: 5 }, T);
    st.setItem(CLE_ILLISIBLE, sommeFausse(avancee()));
    const plein: Stockage = { ...st, getItem: st.getItem, removeItem: st.removeItem, setItem: () => { throw new Error('QuotaExceeded'); } };
    expect(restaurer(plein, T)).toBeNull();
    expect(st.getItem(CLE_ILLISIBLE)).not.toBeNull();
  });

  it('oublier supprime seulement la sauvegarde mise de côté', () => {
    const st = stockageMemoire();
    ecrire(st, avancee(), T);
    st.setItem(CLE_ILLISIBLE, 'x');
    oublier(st);
    expect(st.getItem(CLE_ILLISIBLE)).toBeNull();
    expect(charger(st, T).sauvegarde.pieces).toBe(777);
  });

  it('la sauvegarde restaurée se relit à l’identique (aller-retour)', () => {
    const st = stockageMemoire();
    st.setItem(CLE_ILLISIBLE, sommeFausse(avancee()));
    const s = restaurer(st, T)!;
    expect(st.getItem(CLE_PRINCIPALE)).toBe(serialiser({ ...s, majLe: T }));
  });
});
