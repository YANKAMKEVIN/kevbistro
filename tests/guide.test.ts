import { describe, expect, it } from 'vitest';
import { niveau } from '../src/core/content/niveaux';
import { prochaineAction } from '../src/core/bot/bot';
import { avancerGuide, consigne, ETAPES_GUIDE, guideUtile, premierGesteFait } from '../src/core/guide/guide';
import { appliquer } from '../src/core/sim/actions';
import { creerPartie } from '../src/core/sim/etat';
import type { Partie } from '../src/core/sim/etat';
import { avancer } from '../src/core/sim/tick';
import { marquerGuide } from '../src/core/save/progression';
import { sauvegardeNeuve } from '../src/core/save/sauvegarde';
import { attendre } from './aides';

const premierService = (): Partie => creerPartie(niveau('toit-1'));

/** Avance le temps jusqu'à ce que le guide désigne quelque chose (au plus `max` secondes). */
function jusquaCible(p: Partie, etape: number, max = 30): void {
  for (let t = 0; t < max && consigne(etape, p)?.cible === null; t += 0.1) attendre(p, 0.1);
}

describe('guide du premier service', () => {
  it('désigne le pain dès la première image, patience gelée', () => {
    const p = premierService();
    const etape = avancerGuide(0, p);
    expect(etape).toBe(0);
    const c = consigne(etape, p)!;
    expect(c.id).toBe('pain');
    expect(c.texte).toContain('Bienvenue');
    expect(c.cible).toEqual({ type: 'source', id: 'src_pain' });
    expect(c.gelerPatience).toBe(true);
    expect(premierGesteFait(etape)).toBe(false);
  });

  it('mène au premier burger servi, une règle à la fois : pain, steak, cuisson, service', () => {
    const p = premierService();
    let etape = 0;
    const vus: string[] = [];
    for (let garde = 0; garde < 10 && !premierGesteFait(etape); garde++) {
      etape = avancerGuide(etape, p);
      if (premierGesteFait(etape)) break;
      jusquaCible(p, etape);
      const c = consigne(etape, p)!;
      vus.push(c.id);
      expect(c.cible, `étape ${c.id}`).not.toBeNull();
      expect(appliquer(p, c.cible!), `le geste désigné à l'étape ${c.id} est accepté par le moteur`).toBe(true);
      etape = avancerGuide(etape, p);
    }
    expect(vus).toEqual(['pain', 'steak', 'cuisson', 'service']);
    expect(p.servis).toBe(1);
    expect(premierGesteFait(etape)).toBe(true);
  });

  it('pendant la cuisson, rien à désigner : la main attend que le steak soit doré', () => {
    const p = premierService();
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    const etape = avancerGuide(0, p);
    expect(consigne(etape, p)).toMatchObject({ id: 'cuisson', cible: null });
    jusquaCible(p, etape);
    expect(consigne(etape, p)!.cible).toEqual({ type: 'emplacement', poste: 'grill', index: 0 });
  });

  it('ne fait pas servir avant que le client soit installé', () => {
    const p = premierService();
    // Assiette déjà montée (pain + steak) alors que personne n'est encore assis.
    p.assiettes[0]!.base = 'pain';
    p.assiettes[0]!.garnitures.push('steak');
    const etape = avancerGuide(0, p);
    expect(consigne(etape, p)).toMatchObject({ id: 'service', cible: null });
    attendre(p, 2.5 + 0.9);
    expect(consigne(etape, p)!.cible).toEqual({ type: 'assiette', index: 0 });
  });

  it('après le premier client servi, plus de main : seulement des conseils, puis plus rien', () => {
    const p = premierService();
    p.servis = 1;
    let etape = avancerGuide(0, p);
    expect(premierGesteFait(etape)).toBe(true);
    expect(consigne(etape, p)).toMatchObject({ id: 'pourboire', cible: null, gelerPatience: false });
    p.servis = 2;
    etape = avancerGuide(etape, p);
    expect(consigne(etape, p)).toMatchObject({ id: 'poubelle', cible: null });
    p.servis = 3;
    etape = avancerGuide(etape, p);
    expect(etape).toBe(ETAPES_GUIDE.length);
    expect(consigne(etape, p)).toBeNull();
    expect(premierGesteFait(etape)).toBe(true);
  });

  it('un service entier joué par le bot traverse tout le guide sans jamais reculer', () => {
    const p = premierService();
    let etape = 0;
    let attente = 0;
    while (!p.fin && p.temps < 600) {
      attente -= 1 / 20;
      const a = attente <= 0 ? prochaineAction(p) : null;
      if (a) { appliquer(p, a); attente = 0.45; }
      avancer(p, 1 / 20);
      const e = avancerGuide(etape, p);
      expect(e).toBeGreaterThanOrEqual(etape);
      etape = e;
    }
    expect(p.servis).toBeGreaterThanOrEqual(3);
    expect(etape).toBe(ETAPES_GUIDE.length);
  });

  it('chaque consigne est une phrase courte (pas de mur de texte)', () => {
    for (const e of ETAPES_GUIDE) {
      expect(e.texte.length, e.id).toBeLessThanOrEqual(110);
      expect(e.texte).toMatch(/[.!…]$/);
    }
    expect(ETAPES_GUIDE.filter((e) => e.guidee).map((e) => e.id)).toEqual(['pain', 'steak', 'cuisson', 'service']);
  });

  it('n’est proposé qu’au premier service, et plus jamais une fois le geste acquis', () => {
    expect(guideUtile(true, false)).toBe(true);
    expect(guideUtile(true, true)).toBe(false);
    expect(guideUtile(false, false)).toBe(false);
    const s = sauvegardeNeuve(1);
    expect(s.guideFait).toBe(false);
    const apres = marquerGuide(s);
    expect(apres.guideFait).toBe(true);
    expect(marquerGuide(apres)).toBe(apres);
  });
});
