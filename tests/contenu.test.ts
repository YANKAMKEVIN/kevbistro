import { describe, expect, it } from 'vitest';
import { AMELIORATIONS } from '../src/core/content/ameliorations';
import { CLIENTS } from '../src/core/content/clients';
import { CUISINES } from '../src/core/content/cuisines';
import { ITEMS } from '../src/core/content/items';
import { LIEUX } from '../src/core/content/lieux';
import { NIVEAUX } from '../src/core/content/niveaux';
import { IMAGES } from '../src/ui/assets';
import { entreePour } from '../src/core/sim/regles';
import { existsSync } from 'node:fs';

const images = new Set<string>(IMAGES);

describe('intégrité du contenu', () => {
  it('chaque objet a une image du manifeste', () => {
    for (const i of Object.values(ITEMS)) expect(images.has(i.sprite), i.id).toBe(true);
  });

  it('chaque image du manifeste existe dans public/img', () => {
    const manquantes = IMAGES.filter((k) => !existsSync(`public/img/${k}.webp`));
    expect(manquantes).toEqual([]);
  });

  it('chaque ingrédient de chaque plat est obtenable (source ou cuisson)', () => {
    for (const c of Object.values(CUISINES)) {
      const sources = new Set(c.sources.map((s) => s.item));
      for (const pl of c.plats) {
        for (const ing of [pl.base, ...pl.garnitures]) {
          expect(sources.has(ing) || entreePour(c, ing) !== undefined, `${pl.id}/${ing}`).toBe(true);
        }
      }
      for (const a of c.accompagnements) {
        const src = entreePour(c, a.item);
        expect(src, a.item).toBeDefined();
        expect(sources.has(src!.cuisson.entree)).toBe(true);
      }
    }
  });

  it('les rôles sont cohérents : les sorties de cuisson ne sont pas brutes', () => {
    for (const c of Object.values(CUISINES)) {
      for (const p of c.postes) {
        expect(images.has(p.sprite)).toBe(true);
        for (const cu of p.cuissons) {
          expect(ITEMS[cu.entree]?.role).toBe('brut');
          expect(ITEMS[cu.sortie]?.role).not.toBe('brut');
          if (cu.brule) expect(ITEMS[cu.brule.sortie]?.role).toBe('rate');
        }
      }
    }
  });

  it('les niveaux sont valides et de plus en plus exigeants', () => {
    expect(NIVEAUX).toHaveLength(15);
    for (const n of NIVEAUX) {
      const c = CUISINES[n.venue];
      for (const { id } of n.plats) expect(c.plats.some((p) => p.id === id), `${n.id}/${id}`).toBe(true);
      for (const a of n.accompagnements) expect(c.accompagnements.some((x) => x.item === a)).toBe(true);
      for (const cl of n.clientsPossibles) expect(CLIENTS[cl]).toBeDefined();
      expect(n.etoiles[0]).toBeLessThan(n.etoiles[1]);
      expect(n.etoiles[1]).toBeLessThan(n.etoiles[2]);
      expect(n.arrivee[0]).toBeLessThanOrEqual(n.arrivee[1]);
    }
    for (const l of LIEUX) {
      const ns = NIVEAUX.filter((n) => n.venue === l.id);
      expect(ns).toHaveLength(5);
      for (let i = 1; i < ns.length; i++) expect(ns[i]!.clients).toBeGreaterThanOrEqual(ns[i - 1]!.clients);
    }
  });

  it('les identifiants de niveaux et de graines sont uniques', () => {
    expect(new Set(NIVEAUX.map((n) => n.id)).size).toBe(NIVEAUX.length);
    expect(new Set(NIVEAUX.map((n) => n.graine)).size).toBe(NIVEAUX.length);
  });

  it('les améliorations ciblent des postes existants et ont des coûts croissants', () => {
    for (const a of AMELIORATIONS) {
      if (a.effet.type === 'emplacements' || a.effet.type === 'vitesse') {
        const poste = a.effet.poste;
        expect(CUISINES[a.venue].postes.some((p) => p.id === poste), a.id).toBe(true);
      }
      for (let i = 1; i < a.couts.length; i++) expect(a.couts[i]!).toBeGreaterThan(a.couts[i - 1]!);
    }
  });

  it('chaque client a son image', () => {
    for (const c of Object.values(CLIENTS)) expect(images.has(c.sprite)).toBe(true);
  });
});

describe('scénarios', () => {
  it('les commandes imposées utilisent des plats du niveau', () => {
    for (const n of NIVEAUX) for (const sc of n.scenario ?? []) expect(n.plats.some((p) => p.id === sc.plat), n.id).toBe(true);
  });
});

import { objetsUtiles } from '../src/core/sim/regles';
describe('objets utiles à un niveau', () => {
  it('le premier service n’affiche ni friteuse ni fontaine', () => {
    const u = objetsUtiles(CUISINES.toit, ['burger', 'cheese'], []);
    expect([...u].sort()).toEqual(['fromage', 'pain', 'steak', 'steak_cru']);
  });
});
