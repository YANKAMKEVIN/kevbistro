import { describe, expect, it } from 'vitest';
import { AMELIORATIONS } from '../src/core/content/ameliorations';
import { LIEUX } from '../src/core/content/lieux';
import { NIVEAUX, niveau, niveauSuivant } from '../src/core/content/niveaux';
import {
  acheter, ameliorationsDuLieu, enregistrerBilan, etoilesTotales, lieuDebloque, niveauConseille, niveauDebloque, prochainCout,
} from '../src/core/save/progression';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import type { Bilan } from '../src/core/sim/score';

const bilanDe = (niveauId: string, etoiles: number, pieces = 100, servis = 5): Bilan => ({
  niveauId, etoiles, pieces, pourboires: 10, servis, perdus: 0, gaspillage: 0, meilleurCombo: 3, reussi: etoiles > 0,
});

/** Termine les niveaux donnés avec le nombre d'étoiles indiqué. */
function terminer(ids: readonly string[], etoiles = 3, s: Sauvegarde = sauvegardeNeuve()): Sauvegarde {
  for (const id of ids) s = enregistrerBilan(s, bilanDe(id, etoiles));
  return s;
}
const ids = (venue: string): string[] => NIVEAUX.filter((n) => n.venue === venue).map((n) => n.id);

describe('ouverture des niveaux dans l’ordre', () => {
  it('chaque niveau n’ouvre que le suivant, jusqu’au bout de la campagne (3 étoiles partout)', () => {
    let s = sauvegardeNeuve();
    for (let i = 0; i < NIVEAUX.length; i++) {
      const ouverts = NIVEAUX.filter((n) => niveauDebloque(s, n.id)).map((n) => n.id);
      expect(ouverts).toEqual(NIVEAUX.slice(0, i + 1).map((n) => n.id));
      expect(niveauConseille(s)).toBe(NIVEAUX[i]!.id);
      s = enregistrerBilan(s, bilanDe(NIVEAUX[i]!.id, 3));
    }
    expect(NIVEAUX.every((n) => niveauDebloque(s, n.id))).toBe(true);
    expect(etoilesTotales(s)).toBe(45);
  });

  it('une fois tout terminé, « Continuer » propose le dernier niveau', () => {
    const s = terminer(NIVEAUX.map((n) => n.id));
    expect(niveauConseille(s)).toBe(NIVEAUX.at(-1)!.id);
  });

  it('un échec (0 étoile) n’ouvre pas le niveau suivant', () => {
    const s = terminer(['toit-1'], 0);
    expect(niveauDebloque(s, 'toit-2')).toBe(false);
    expect(niveauConseille(s)).toBe('toit-1');
  });

  it('la Gare demande 18 étoiles ET la fin du Marché', () => {
    // Toit et Marché finis avec 1 étoile : 10 étoiles, pas assez.
    let s = terminer([...ids('toit'), ...ids('marche')], 1);
    expect(lieuDebloque(s, 'gare')).toBe(false);
    // Toit refait à 3 étoiles : 15 + 5 = 20 étoiles, Marché fini → ouvert.
    s = terminer(ids('toit'), 3, s);
    expect(etoilesTotales(s)).toBe(20);
    expect(lieuDebloque(s, 'gare')).toBe(true);
    expect(niveauDebloque(s, 'gare-1')).toBe(true);
    expect(niveauDebloque(s, 'gare-2')).toBe(false);
  });

  it('assez d’étoiles sans avoir fini le lieu précédent ne suffit pas', () => {
    const s = { ...sauvegardeNeuve(), niveaux: Object.fromEntries(ids('toit').slice(0, 4).map((id) => [id, { etoiles: 3, meilleur: 0 }])) };
    expect(etoilesTotales(s)).toBe(12);
    expect(lieuDebloque(s, 'marche')).toBe(false);
  });

  it('un identifiant inconnu n’est jamais ouvert', () => {
    expect(niveauDebloque(sauvegardeNeuve(), 'lune-1')).toBe(false);
    expect(lieuDebloque(sauvegardeNeuve(), 'lune' as never)).toBe(false);
  });

  it('les lieux demandent de plus en plus d’étoiles, atteignables avec 3 étoiles partout avant', () => {
    for (let i = 1; i < LIEUX.length; i++) {
      expect(LIEUX[i]!.etoilesRequises).toBeGreaterThan(LIEUX[i - 1]!.etoilesRequises);
      const avant = NIVEAUX.filter((n) => LIEUX.slice(0, i).some((l) => l.id === n.venue)).length * 3;
      expect(LIEUX[i]!.etoilesRequises).toBeLessThanOrEqual(avant);
    }
  });

  it('niveauSuivant enchaîne les 15 services puis s’arrête', () => {
    for (let i = 0; i < NIVEAUX.length - 1; i++) expect(niveauSuivant(NIVEAUX[i]!.id)).toBe(NIVEAUX[i + 1]);
    expect(niveauSuivant(NIVEAUX.at(-1)!.id)).toBeUndefined();
    expect(niveauSuivant('inconnu')).toBeUndefined();
    expect(() => niveau('inconnu')).toThrow();
  });
});

describe('enregistrement des résultats', () => {
  it('les statistiques s’additionnent partie après partie', () => {
    let s = sauvegardeNeuve();
    s = enregistrerBilan(s, bilanDe('toit-1', 2, 80, 6), 1);
    s = enregistrerBilan(s, bilanDe('toit-1', 0, 41, 2), 0);
    expect(s.stats).toEqual({ clientsServis: 8, piecesGagnees: 80 + 20, coupsDeFeu: 1, parties: 2 });
    expect(s.pieces).toBe(100);
  });

  it('enregistrer ne modifie jamais la sauvegarde d’origine', () => {
    const s = sauvegardeNeuve();
    const copie = structuredClone(s);
    enregistrerBilan(s, bilanDe('toit-1', 3));
    expect(s).toEqual(copie);
  });

  it('le tutoriel est marqué vu après la première partie, même ratée', () => {
    expect(enregistrerBilan(sauvegardeNeuve(), bilanDe('toit-1', 0)).tutorielVu).toBe(true);
  });
});

describe('boutique', () => {
  it('acheter ne modifie jamais la sauvegarde d’origine', () => {
    const s = { ...sauvegardeNeuve(), pieces: 1000 };
    const copie = structuredClone(s);
    acheter(s, 'toit_grill_vite');
    expect(s).toEqual(copie);
  });

  it('chaque niveau d’une amélioration coûte le prix annoncé, jusqu’au maximum', () => {
    for (const a of AMELIORATIONS.filter((x) => x.venue === 'toit')) {
      let s: Sauvegarde = { ...sauvegardeNeuve(), pieces: 100000 };
      for (const cout of a.couts) {
        expect(prochainCout(s, a.id)).toBe(cout);
        const r = acheter(s, a.id);
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        expect(s.pieces - r.sauvegarde.pieces).toBe(cout);
        s = r.sauvegarde;
      }
      expect(prochainCout(s, a.id)).toBeNull();
      expect(s.ameliorations[a.id]).toBe(a.couts.length);
    }
  });

  it('les améliorations d’un lieu se débloquent avec le lieu', () => {
    const s = { ...terminer(ids('toit'), 2), pieces: 100000 };
    expect(lieuDebloque(s, 'marche')).toBe(true);
    expect(acheter(s, 'marche_deco').ok).toBe(true);
    expect(acheter(s, 'gare_deco')).toEqual({ ok: false, raison: 'verrou' });
  });

  it('pile le bon nombre de pièces suffit', () => {
    const r = acheter({ ...sauvegardeNeuve(), pieces: 50 }, 'toit_grill_vite');
    expect(r.ok && r.sauvegarde.pieces).toBe(0);
  });

  it('une amélioration inconnue est signalée', () => {
    expect(() => acheter(sauvegardeNeuve(), 'fusee')).toThrow(/inconnue/);
  });

  it('chaque lieu propose six améliorations', () => {
    for (const l of LIEUX) expect(ameliorationsDuLieu(l.id)).toHaveLength(6);
  });
});
