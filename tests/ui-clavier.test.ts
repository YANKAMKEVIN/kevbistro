// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ecrire, sauvegardeNeuve, stockageMemoire } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import { h } from '../src/ui/dom';
import { ligneCraie } from '../src/ui/habillage/craie';
import { App } from '../src/ui/app';
import { modaleOuverte, ouvrirModale } from '../src/ui/modale';
import { enModeClavier, suivreModeClavier } from '../src/ui/modeClavier';
import { ecranTitre } from '../src/ui/screens/titre';
import { ecranCarte } from '../src/ui/screens/carte';
import { ecranBoutique } from '../src/ui/screens/boutique';
import { ecranReglages } from '../src/ui/screens/reglages';
import { ecranResultat } from '../src/ui/screens/resultat';

// Ces tests simulent un joueur au clavier : une touche quelconque active le mode clavier.
beforeEach(() => {
  suivreModeClavier();
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

const image = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
const touche = (key: string, opts: KeyboardEventInit = {}): KeyboardEvent => {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...opts });
  (document.activeElement ?? document.body).dispatchEvent(ev);
  return ev;
};

describe('Fenêtre modale au clavier', () => {
  it('rôle dialog, titre lié, focus sur le premier bouton', async () => {
    const parent = h('div');
    document.body.append(parent);
    const m = ouvrirModale(parent, h('div', {}, h('h2', { text: 'Pause' }), ligneCraie('A', () => {}), ligneCraie('B', () => {})));
    const boite = m.el.querySelector('.modale');
    expect(boite?.getAttribute('role')).toBe('dialog');
    expect(boite?.getAttribute('aria-modal')).toBe('true');
    const titre = document.getElementById(boite?.getAttribute('aria-labelledby') ?? '');
    expect(titre?.textContent).toBe('Pause');
    await image();
    expect(document.activeElement?.textContent).toBe('A');
    m.fermer();
  });

  it('Tab et Maj+Tab tournent dans la fenêtre sans jamais atteindre ce qui est derrière', async () => {
    const parent = h('div');
    const derriere = h('div', { role: 'button', tabindex: '0', text: 'cagette' });
    parent.append(derriere);
    document.body.append(parent);
    const m = ouvrirModale(parent, h('div', {}, ligneCraie('A', () => {}), ligneCraie('B', () => {})));
    await image();
    const vus: string[] = [];
    for (let i = 0; i < 4; i++) {
      const ev = touche('Tab');
      // jsdom ne déplace pas le focus seul : on simule le comportement natif quand l'appel n'est pas intercepté.
      if (!ev.defaultPrevented) (document.activeElement?.nextElementSibling as HTMLElement | null)?.focus();
      vus.push(document.activeElement?.textContent ?? '');
    }
    expect(vus).toEqual(['B', 'A', 'B', 'A']);
    const ev = touche('Tab', { shiftKey: true });
    expect(ev.defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent).toBe('B');
    // Focus égaré derrière la fenêtre (clic de souris) : Tab le ramène dedans.
    derriere.focus();
    touche('Tab');
    expect(document.activeElement?.textContent).toBe('A');
    m.fermer();
  });

  it('Échap appelle l’action prévue (ou rien), et seule la fenêtre du dessus répond', async () => {
    const parent = h('div');
    document.body.append(parent);
    const echapBas = vi.fn();
    const echapHaut = vi.fn();
    const bas = ouvrirModale(parent, h('div', {}, ligneCraie('bas', () => {})), '', { echap: echapBas });
    const haut = ouvrirModale(parent, h('div', {}, ligneCraie('haut', () => {})), '', { echap: echapHaut });
    await image();
    touche('Escape');
    expect(echapHaut).toHaveBeenCalledTimes(1);
    expect(echapBas).not.toHaveBeenCalled();
    haut.fermer();
    touche('Escape');
    expect(echapBas).toHaveBeenCalledTimes(1);
    bas.fermer();
    expect(modaleOuverte()).toBe(false);
    const sansEchap = ouvrirModale(parent, h('div', {}, ligneCraie('c', () => {})));
    expect(() => touche('Escape')).not.toThrow();
    expect(modaleOuverte()).toBe(true);
    sansEchap.fermer();
  });

  it('à la fermeture : focus rendu à l’élément d’origine, voile inerte, fermer deux fois sans effet', async () => {
    const parent = h('div');
    const origine = ligneCraie('pause', () => {});
    parent.append(origine);
    document.body.append(parent);
    origine.focus();
    const m = ouvrirModale(parent, h('div', {}, ligneCraie('Reprendre', () => {})));
    await image();
    expect(document.activeElement?.textContent).toBe('Reprendre');
    m.fermer();
    m.fermer();
    expect(document.activeElement).toBe(origine);
    expect(m.el.hasAttribute('inert')).toBe(true);
    expect(modaleOuverte()).toBe(false);
  });
});

function demarrer(s: Sauvegarde): App {
  const st = stockageMemoire();
  ecrire(st, s);
  const racine = h('div');
  document.body.append(racine);
  const a = new App(racine, st);
  a.routeur.titre = ecranTitre;
  a.routeur.carte = ecranCarte;
  a.routeur.boutique = ecranBoutique;
  a.routeur.reglages = ecranReglages;
  a.routeur.resultat = ecranResultat;
  return a;
}
const avancee = (): Sauvegarde => ({ ...sauvegardeNeuve(), pieces: 500, tutorielVu: true, niveaux: { 'toit-1': { etoiles: 3, meilleur: 100 }, 'toit-2': { etoiles: 2, meilleur: 80 } } });

describe('Navigation au clavier entre les écrans', () => {
  it('le focus suit l’écran affiché et l’ancien devient inerte pendant son fondu', () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'titre' });
    expect(document.activeElement?.hasAttribute('data-jouer')).toBe(true);
    const titre = a.scene.querySelector('[data-ecran="titre"]');
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    expect(titre?.hasAttribute('inert')).toBe(true);
    expect(a.scene.querySelector('[data-ecran="reglages"]')?.contains(document.activeElement)).toBe(true);
  });

  it('carte : le focus se pose sur le service conseillé', () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'carte', focus: 'toit-3' });
    expect((document.activeElement as HTMLElement).dataset['niveau']).toBe('toit-3');
  });

  it('carte : un service conseillé verrouillé ne prend pas le focus', () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'carte', focus: 'gare-5' });
    // Repli : le premier service ouvert de la carte.
    expect((document.activeElement as HTMLElement).dataset['niveau']).toBe('toit-1');
  });

  it('Échap = Retour sur la carte, la boutique et les réglages ; rien sur le titre', () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'titre' });
    touche('Escape');
    expect(a.route.ecran).toBe('titre');
    a.aller({ ecran: 'carte' });
    touche('Escape');
    expect(a.route.ecran).toBe('titre');
    a.aller({ ecran: 'boutique' });
    touche('Escape');
    expect(a.route.ecran).toBe('carte');
    a.aller({ ecran: 'reglages', retour: { ecran: 'boutique' } });
    touche('Escape');
    expect(a.route.ecran).toBe('boutique');
  });

  it('Échap maintenu (répétition) ne remonte pas plusieurs écrans d’un coup', () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'carte' });
    a.aller({ ecran: 'boutique' });
    touche('Escape');
    touche('Escape', { repeat: true });
    expect(a.route.ecran).toBe('carte');
  });

  it('résultat : le focus va sur « Service suivant »', () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'resultat', coupsDeFeu: 0, bilan: { niveauId: 'toit-1', reussi: true, etoiles: 3, score: 100, pieces: 50, servis: 6, partis: 0, meilleurCombo: 4, pourboires: 10, nouveauRecord: false } as never });
    expect(document.activeElement?.hasAttribute('data-suivant')).toBe(true);
  });
});

describe('Fenêtre modale : touche maintenue', () => {
  it('Échap maintenu (répétitions) n’appelle l’action qu’une fois', async () => {
    const parent = h('div');
    document.body.append(parent);
    const echap = vi.fn();
    const m = ouvrirModale(parent, h('div', {}, ligneCraie('A', () => {})), '', { echap });
    await image();
    touche('Escape', { repeat: true });
    touche('Escape', { repeat: true });
    expect(echap).not.toHaveBeenCalled();
    touche('Escape');
    expect(echap).toHaveBeenCalledTimes(1);
    m.fermer();
  });
});

describe('Au doigt : pas de focus imposé', () => {
  it('le mode bascule au premier toucher et revient à la première touche du clavier', () => {
    expect(enModeClavier()).toBe(true);
    document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(enModeClavier()).toBe(false);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true, bubbles: true }));
    expect(enModeClavier()).toBe(false); // un raccourci (Ctrl+…) ne compte pas
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(enModeClavier()).toBe(true);
  });

  it('nouvel écran ou fenêtre après un toucher : aucun bouton ne prend le focus, l’ancien le perd', async () => {
    const a = demarrer(avancee());
    a.aller({ ecran: 'titre' });
    expect(document.activeElement?.hasAttribute('data-jouer')).toBe(true);
    document.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    a.aller({ ecran: 'carte', focus: 'toit-3' });
    expect(document.activeElement).toBe(document.body);
    const m = ouvrirModale(a.scene, h('div', {}, ligneCraie('A', () => {})));
    await image();
    expect(document.activeElement).toBe(document.body);
    // Le premier Tab entre quand même dans la fenêtre.
    const ev = touche('Tab');
    expect(ev.defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent).toBe('A');
    m.fermer();
  });
});
