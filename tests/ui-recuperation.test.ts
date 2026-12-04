// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLE_ILLISIBLE, CLE_PRINCIPALE, charger, ecrire, sauvegardeNeuve, somme, stockageMemoire } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import { h } from '../src/ui/dom';
import { App } from '../src/ui/app';
import { ecranTitre } from '../src/ui/screens/titre';
import { ecranReglages } from '../src/ui/screens/reglages';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const avancee = (): Sauvegarde => ({ ...sauvegardeNeuve(), pieces: 777, tutorielVu: true, niveaux: { 'toit-1': { etoiles: 3, meilleur: 1 } } });
const sommeFausse = (s: Sauvegarde): string => JSON.stringify({ somme: 'deadbeef', donnees: JSON.stringify(s) });
const future = (): string => {
  const donnees = JSON.stringify({ ...avancee(), version: 5 });
  return JSON.stringify({ somme: somme(donnees), donnees });
};

function demarrer(st = stockageMemoire()): App {
  const racine = h('div');
  document.body.append(racine);
  const a = new App(racine, st);
  a.routeur.titre = ecranTitre;
  a.routeur.reglages = ecranReglages;
  return a;
}
const courant = (a: App): HTMLElement => a.scene.lastElementChild as HTMLElement;
const cliquer = (el: Element | null): void => {
  if (!el) throw new Error('élément introuvable');
  (el as HTMLElement).click();
};

describe('Réglages : sauvegarde mise de côté', () => {
  it('rien à signaler : pas d’encart, pas d’alerte sur le titre', () => {
    const st = stockageMemoire();
    ecrire(st, avancee());
    const a = demarrer(st);
    expect(a.misDeCote).toBe(false);
    a.aller({ ecran: 'titre' });
    expect(courant(a).querySelector('[data-alerte-recup]')).toBeNull();
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    expect(courant(a).querySelector('[data-recup]')).toBeNull();
  });

  it('sauvegarde abîmée au démarrage : alerte sur le titre, restauration confirmée depuis les réglages', () => {
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, sommeFausse(avancee()));
    const a = demarrer(st);
    expect(a.sauvegarde.pieces).toBe(0);
    expect(a.misDeCote).toBe(true);
    a.aller({ ecran: 'titre' });
    const alerte = courant(a).querySelector('[data-alerte-recup]')!;
    expect(alerte.getAttribute('aria-label')).toContain('mise de côté');
    cliquer(alerte);
    const encart = courant(a).querySelector('[data-recup]')!;
    expect(encart.getAttribute('data-recup')).toBe('reparable');
    expect(encart.textContent).toContain('777 pièces');

    // Refus : rien ne change.
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    cliquer(encart.querySelector('[data-recup-restaurer]'));
    expect(a.sauvegarde.pieces).toBe(0);

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    cliquer(encart.querySelector('[data-recup-restaurer]'));
    expect(a.sauvegarde.pieces).toBe(777);
    expect(charger(st).sauvegarde.pieces).toBe(777);
    expect(a.misDeCote).toBe(false);
    // L'écran est redessiné sans l'encart, et le retour mène au titre d’une partie entamée.
    expect(courant(a).querySelector('[data-recup]')).toBeNull();
    cliquer(courant(a).querySelector('[data-retour]'));
    expect(courant(a).querySelector('[data-jouer] .titre-prochain')!.textContent).toMatch(/ · Service \d/);
    expect(courant(a).querySelector('[data-alerte-recup]')).toBeNull();
  });

  it('sauvegarde d’une version future : pas de restauration, export du texte exact', async () => {
    const st = stockageMemoire();
    ecrire(st, { ...sauvegardeNeuve(), pieces: 3 });
    const texte = future();
    st.setItem(CLE_ILLISIBLE, texte);
    const a = demarrer(st);
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    const encart = courant(a).querySelector('[data-recup]')!;
    expect(encart.getAttribute('data-recup')).toBe('future');
    expect(encart.querySelector('[data-recup-restaurer]')).toBeNull();

    let blob: Blob | null = null;
    let nom = '';
    URL.createObjectURL = vi.fn((b: Blob) => { blob = b; return 'blob:test'; });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { nom = this.download; });
    cliquer(encart.querySelector('[data-recup-exporter]'));
    expect(nom).toMatch(/^kevbistro-sauvegarde-\d{4}-\d{2}-\d{2}\.json$/);
    expect(await blob!.text()).toBe(texte);
    expect(encart.querySelector('.recup-message')!.textContent).toContain('téléchargements');
    // L'export ne supprime rien.
    expect(st.getItem(CLE_ILLISIBLE)).toBe(texte);
  });

  it('export impossible (navigateur sans Blob URL) : message clair, pas d’exception', () => {
    const st = stockageMemoire();
    st.setItem(CLE_ILLISIBLE, 'abîmé');
    const a = demarrer(st);
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    URL.createObjectURL = vi.fn(() => { throw new Error('non supporté'); });
    const encart = courant(a).querySelector('[data-recup="irrecuperable"]')!;
    cliquer(encart.querySelector('[data-recup-exporter]'));
    expect(encart.querySelector('.recup-message')!.textContent).toContain('ne permet pas');
  });

  it('oublier demande confirmation puis retire l’encart', () => {
    const st = stockageMemoire();
    st.setItem(CLE_ILLISIBLE, 'abîmé');
    const a = demarrer(st);
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    cliquer(courant(a).querySelector('[data-recup-oublier]'));
    expect(st.getItem(CLE_ILLISIBLE)).toBe('abîmé');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    cliquer(courant(a).querySelector('[data-recup-oublier]'));
    expect(st.getItem(CLE_ILLISIBLE)).toBeNull();
    expect(courant(a).querySelector('[data-recup]')).toBeNull();
    expect(a.misDeCote).toBe(false);
  });
});
