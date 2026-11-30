import { describe, expect, it } from 'vitest';
import { retirerMarges } from '../src/ui/zone';

describe("zone utile de l'écran (encoche et barre d'accueil des iPhone)", () => {
  it('retire les marges de chaque bord', () => {
    expect(retirerMarges(393, 852, { haut: 59, droite: 0, bas: 34, gauche: 0 })).toEqual({ largeur: 393, hauteur: 759 });
    expect(retirerMarges(852, 393, { haut: 0, droite: 59, bas: 21, gauche: 59 })).toEqual({ largeur: 734, hauteur: 372 });
  });
  it('sans marges (navigateur, Android) : toute la fenêtre', () => {
    expect(retirerMarges(412, 915, { haut: 0, droite: 0, bas: 0, gauche: 0 })).toEqual({ largeur: 412, hauteur: 915 });
  });
  it("jamais une zone nulle (fenêtre minuscule pendant une rotation)", () => {
    expect(retirerMarges(10, 10, { haut: 20, droite: 20, bas: 20, gauche: 20 })).toEqual({ largeur: 1, hauteur: 1 });
  });
});
