// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { niveau } from '../src/core/content/niveaux';
import { appliquer } from '../src/core/sim/actions';
import { consommerEvenements, creerPartie } from '../src/core/sim/etat';
import type { Partie } from '../src/core/sim/etat';
import { Effets } from '../src/ui/jeu/fx';
import { creerRetours, selecteurCible } from '../src/ui/jeu/retours';
import { VueJeu } from '../src/ui/jeu/vue';
import { attendre } from './aides';

function installer(p: Partie): { vue: VueJeu; traiter: () => void; terminer: ReturnType<typeof vi.fn> } {
  const vue = new VueJeu(p);
  document.body.replaceChildren(vue.el);
  vue.rendre(0);
  const terminer = vi.fn();
  const retours = creerRetours({ partie: p, vue, fx: new Effets(vue.fx), vibrations: () => false, terminer });
  return { vue, terminer, traiter: () => { consommerEvenements(p, retours); vue.rendre(1 / 60); } };
}

function partieUnClient(plat = 'burger', accompagnements: string[] = []): Partie {
  const p = creerPartie({ ...niveau('toit-3'), clients: 1, arrivee: [100, 100], tutoriel: false, scenario: [{ plat, accompagnements }] });
  attendre(p, 2.5);
  return p;
}

describe('retours visuels des actions clés', () => {
  it('selecteurCible couvre toutes les cibles émises par le moteur', () => {
    expect(selecteurCible('assiette:2')).toBe('[data-assiette="2"]');
    expect(selecteurCible('emplacement:grill:1')).toBe('[data-emplacement="grill:1"]');
    expect(selecteurCible('poste:friteuse')).toBe('[data-poste="friteuse"]');
    expect(selecteurCible('src_pain')).toBe('[data-source="src_pain"]');
    expect(selecteurCible('poubelle')).toBe('[data-poubelle]');
    expect(selecteurCible('coupDeFeu')).toBe('[data-coupdefeu]');
  });

  it('le moteur indique d’où part chaque objet servi', () => {
    const p = partieUnClient('burger', ['limonade']);
    appliquer(p, { type: 'source', id: 'src_limonade' });
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 5.1);
    p.evenements.length = 0;
    appliquer(p, { type: 'emplacement', poste: 'boissons', index: 0 });
    appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 });
    appliquer(p, { type: 'assiette', index: 0 });
    const servis = p.evenements.filter((e) => e.type === 'servi');
    expect(servis.map((e) => e.type === 'servi' && e.depuis)).toEqual(['emplacement:boissons:0', 'assiette:0']);
  });

  it('servir un plat le fait s’envoler de l’assiette vers le client', () => {
    const p = partieUnClient();
    const { vue, traiter } = installer(p);
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'source', id: 'src_steak' });
    attendre(p, 5.1);
    appliquer(p, { type: 'emplacement', poste: 'grill', index: 0 });
    traiter();
    expect(vue.el.querySelector('[data-assiette="0"] .plat img')).not.toBeNull();
    appliquer(p, { type: 'assiette', index: 0 });
    traiter();
    const envol = vue.fx.querySelector('.fx-envol');
    expect(envol).not.toBeNull();
    expect(envol!.querySelector('.plat img')).not.toBeNull(); // copie figée du burger
    expect(vue.el.querySelector('[data-assiette="0"] .plat img')).toBeNull(); // l'assiette est vide
    expect(vue.fx.querySelector('.fx-texte')).not.toBeNull(); // +pièces
  });

  it('un client fâché brise un cœur', () => {
    const p = partieUnClient();
    const { vue, traiter } = installer(p);
    attendre(p, 60);
    traiter();
    expect(vue.coeur(2)!.classList.contains('brise')).toBe(true);
    expect(vue.coeur(2)!.classList.contains('perdu')).toBe(true);
    expect(vue.el.classList.contains('tremble')).toBe(true);
  });

  it('jeter à la poubelle la fait « avaler »', () => {
    const p = partieUnClient();
    const { vue, traiter } = installer(p);
    appliquer(p, { type: 'source', id: 'src_pain' });
    appliquer(p, { type: 'assiette', index: 0 });
    appliquer(p, { type: 'poubelle' });
    traiter();
    expect(vue.element('[data-poubelle]')!.classList.contains('avale')).toBe(true);
  });

  it('une erreur secoue l’élément touché', () => {
    const p = partieUnClient();
    const { vue, traiter } = installer(p);
    appliquer(p, { type: 'source', id: 'src_fromage' }); // pas de base : refusé
    traiter();
    expect(vue.element('[data-source="src_fromage"]')!.classList.contains('secoue')).toBe(true);
  });

  it('la fin du service est transmise une seule fois', () => {
    const p = partieUnClient();
    const { traiter, terminer } = installer(p);
    attendre(p, 80);
    traiter();
    traiter();
    expect(terminer).toHaveBeenCalledTimes(1);
  });
});
