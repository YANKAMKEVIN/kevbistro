// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ecrire, sauvegardeNeuve, stockageMemoire } from '../src/core/save/sauvegarde';
import { App } from '../src/ui/app';
import { audio } from '../src/ui/audio';
import { h } from '../src/ui/dom';
import { ecranReglages } from '../src/ui/screens/reglages';
import { FauxContexte, installerFauxAudio } from './faux-audio';

let retirer: () => void;
beforeEach(() => { retirer = installerFauxAudio(); });
afterEach(() => {
  retirer();
  document.body.replaceChildren();
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
});

/** Le contexte de l'instance partagée (créé au premier geste, gardé ensuite d'un test à l'autre). */
const contexte = (): FauxContexte => (audio as unknown as { ctx: FauxContexte }).ctx;

function cacher(oui: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => oui });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('Audio et application', () => {
  it('les réglages enregistrés sont appliqués au démarrage', () => {
    const st = stockageMemoire();
    ecrire(st, { ...sauvegardeNeuve(), reglages: { musique: false, sons: false, vibrations: true } });
    new App(h('div'), st);
    expect(audio.sons).toBe(false);
    expect(audio.musique).toBe(false);
  });

  it('les interrupteurs des réglages coupent et rallument réellement le son', () => {
    const racine = h('div');
    document.body.append(racine);
    const a = new App(racine, stockageMemoire());
    a.routeur.reglages = ecranReglages;
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    const sons = racine.querySelector<HTMLElement>('[data-reglage="sons"]')!;
    sons.click();
    expect(audio.sons).toBe(false);
    const ctx = contexte();
    expect(ctx).toBeInstanceOf(FauxContexte);
    const avant = ctx.departs;
    audio.jouer('servi');
    expect(ctx.departs).toBe(avant);
    sons.click();
    expect(audio.sons).toBe(true);
    racine.querySelector<HTMLElement>('[data-reglage="musique"]')!.click();
    expect(audio.musique).toBe(false);
  });

  it('onglet caché puis visible : le contexte audio est suspendu puis relancé', () => {
    new App(h('div'), stockageMemoire());
    audio.deverrouiller();
    const ctx = contexte();
    const reprises = ctx.reprises;
    cacher(true);
    expect(ctx.state).toBe('suspended');
    expect(ctx.suspensions).toBeGreaterThanOrEqual(1);
    cacher(false);
    expect(ctx.state).toBe('running');
    expect(ctx.reprises).toBeGreaterThan(reprises);
  });
});
