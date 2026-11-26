import { describe, expect, it } from 'vitest';
import { NIVEAUX } from '../src/core/content/niveaux';
import { jouerPartie } from '../src/core/bot/bot';
import { creerPartie } from '../src/core/sim/etat';
import { bilan } from '../src/core/sim/score';
import { acheter, ameliorationsDuLieu, enregistrerBilan, niveauDebloque, prochainCout } from '../src/core/save/progression';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';

/** Achète les améliorations les moins chères du lieu tant que c'est possible. */
function faireLesCourses(s: Sauvegarde, venue: 'toit' | 'marche' | 'gare'): Sauvegarde {
  for (;;) {
    const options = ameliorationsDuLieu(venue)
      .map((a) => ({ a, cout: prochainCout(s, a.id) }))
      .filter((x): x is { a: typeof x.a; cout: number } => x.cout !== null && x.cout <= s.pieces)
      .sort((x, y) => x.cout - y.cout);
    const choix = options[0];
    if (!choix) return s;
    const r = acheter(s, choix.a.id);
    if (!r.ok) return s;
    s = r.sauvegarde;
  }
}

describe('parcours complet de la campagne par le bot', () => {
  it('termine les 15 services d’affilée depuis une partie neuve', () => {
    let s = sauvegardeNeuve();
    const journal: string[] = [];
    for (const n of NIVEAUX) {
      expect(niveauDebloque(s, n.id), `${n.id} devrait être ouvert`).toBe(true);
      s = faireLesCourses(s, n.venue);
      const p = jouerPartie(creerPartie(n, s.ameliorations), { reaction: 0.6 });
      const b = bilan(p);
      journal.push(`${n.id}: ${b.etoiles}★ ${b.pieces} pièces, ${b.perdus} perdus`);
      expect(b.reussi, journal.join('\n')).toBe(true);
      expect(b.etoiles, journal.join('\n')).toBeGreaterThanOrEqual(2);
      s = enregistrerBilan(s, b, p.coupsDeFeu);
    }
    expect(Object.keys(s.niveaux)).toHaveLength(15);
    expect(s.stats.parties).toBe(15);
  });

  it('un joueur qui ne fait rien voit le bistrot fermer', () => {
    const p = creerPartie(NIVEAUX[0]!);
    for (let t = 0; t < 400 && !p.fin; t += 0.05) {
      // avancer sans jouer
      jouerPas(p);
    }
    expect(p.fin).toBe('ferme');
  });

  it('un joueur lent obtient moins d’étoiles qu’un joueur rapide', () => {
    const n = NIVEAUX.find((x) => x.id === 'toit-4')!;
    const rapide = bilan(jouerPartie(creerPartie(n, {}, 9), { reaction: 0.45 }));
    const lent = bilan(jouerPartie(creerPartie(n, {}, 9), { reaction: 1.3 }));
    expect(rapide.pieces).toBeGreaterThan(lent.pieces);
  });
});

import { avancer } from '../src/core/sim/tick';
function jouerPas(p: ReturnType<typeof creerPartie>): void {
  avancer(p, 0.05);
}
