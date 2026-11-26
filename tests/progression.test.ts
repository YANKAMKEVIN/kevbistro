import { describe, expect, it } from 'vitest';
import { NIVEAUX } from '../src/core/content/niveaux';
import { acheter, enregistrerBilan, etoilesTotales, lieuDebloque, niveauConseille, niveauDebloque, prochainCout } from '../src/core/save/progression';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import type { Bilan } from '../src/core/sim/score';

const bilanDe = (niveauId: string, etoiles: number, pieces = 100): Bilan => ({
  niveauId, etoiles, pieces, pourboires: 10, servis: 5, perdus: 0, gaspillage: 0, meilleurCombo: 3, reussi: etoiles > 0,
});

describe('progression', () => {
  it('seul le premier niveau est ouvert au départ', () => {
    const s = sauvegardeNeuve();
    expect(niveauDebloque(s, 'toit-1')).toBe(true);
    expect(niveauDebloque(s, 'toit-2')).toBe(false);
    expect(lieuDebloque(s, 'marche')).toBe(false);
    expect(niveauConseille(s)).toBe('toit-1');
  });

  it('une étoile ouvre le niveau suivant', () => {
    const s = enregistrerBilan(sauvegardeNeuve(), bilanDe('toit-1', 1));
    expect(niveauDebloque(s, 'toit-2')).toBe(true);
    expect(niveauConseille(s)).toBe('toit-2');
  });

  it('les étoiles ne régressent jamais et le meilleur score est gardé', () => {
    let s = enregistrerBilan(sauvegardeNeuve(), bilanDe('toit-1', 3, 120));
    s = enregistrerBilan(s, bilanDe('toit-1', 1, 60));
    expect(s.niveaux['toit-1']).toEqual({ etoiles: 3, meilleur: 120 });
    expect(s.pieces).toBe(180);
    expect(s.stats.parties).toBe(2);
  });

  it('un échec ne rapporte que la moitié des pièces', () => {
    const s = enregistrerBilan(sauvegardeNeuve(), bilanDe('toit-1', 0, 51));
    expect(s.pieces).toBe(25);
  });

  it('le marché demande 8 étoiles et la fin du Toit', () => {
    let s = sauvegardeNeuve();
    for (const n of NIVEAUX.filter((x) => x.venue === 'toit').slice(0, 4)) s = enregistrerBilan(s, bilanDe(n.id, 2));
    expect(etoilesTotales(s)).toBe(8);
    expect(lieuDebloque(s, 'marche')).toBe(false);
    s = enregistrerBilan(s, bilanDe('toit-5', 1));
    expect(lieuDebloque(s, 'marche')).toBe(true);
    expect(niveauDebloque(s, 'marche-1')).toBe(true);
  });

  it('achats : coût, niveau maximum, pièces insuffisantes, lieu verrouillé', () => {
    let s = { ...sauvegardeNeuve(), pieces: 500 };
    expect(prochainCout(s, 'toit_friteuse')).toBe(80);
    const r = acheter(s, 'toit_friteuse');
    expect(r.ok).toBe(true);
    if (r.ok) s = r.sauvegarde;
    expect(s.pieces).toBe(420);
    expect(s.ameliorations['toit_friteuse']).toBe(1);
    expect(acheter(s, 'toit_friteuse')).toEqual({ ok: false, raison: 'max' });
    expect(acheter({ ...s, pieces: 10 }, 'toit_deco')).toEqual({ ok: false, raison: 'pieces' });
    expect(acheter(s, 'gare_deco')).toEqual({ ok: false, raison: 'verrou' });
  });
});
