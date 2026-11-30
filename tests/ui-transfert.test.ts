// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLE_ILLISIBLE, CLE_SECOURS, charger, deserialiser, ecrire, sauvegardeNeuve, serialiser, somme, stockageMemoire } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import { h } from '../src/ui/dom';
import { App } from '../src/ui/app';
import { ecranTitre } from '../src/ui/screens/titre';
import { ecranReglages } from '../src/ui/screens/reglages';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const partie = (pieces: number, etoiles = 1): Sauvegarde => ({ ...sauvegardeNeuve(), pieces, tutorielVu: true, niveaux: { 'toit-1': { etoiles, meilleur: 1 } } });

function demarrer(st = stockageMemoire()): App {
  const racine = h('div');
  document.body.append(racine);
  const a = new App(racine, st);
  a.routeur.titre = ecranTitre;
  a.routeur.reglages = ecranReglages;
  a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
  return a;
}
const courant = (a: App): HTMLElement => a.scene.lastElementChild as HTMLElement;
const message = (a: App): string => courant(a).querySelector('[data-transfert-message]')?.textContent ?? '';

/** Simule le choix d'un fichier dans le sélecteur (jsdom n'ouvre pas de vraie boîte de dialogue). */
async function choisir(a: App, contenu: string, nom = 'partie.json'): Promise<void> {
  const input = courant(a).querySelector<HTMLInputElement>('[data-transfert-fichier]');
  if (!input) throw new Error('sélecteur introuvable');
  const f = new File([contenu], nom, { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [f], configurable: true });
  input.dispatchEvent(new Event('change'));
  // La lecture du fichier est asynchrone (File.text) : on laisse passer quelques tours de boucle.
  await new Promise((r) => setTimeout(r, 30));
}

describe('Réglages : exporter et importer sa partie', () => {
  it('l’encart « Ma partie » est toujours là, avec Exporter et Importer', () => {
    const a = demarrer();
    expect(courant(a).querySelector('[data-transfert-exporter]')).not.toBeNull();
    expect(courant(a).querySelector('[data-transfert-importer]')).not.toBeNull();
    expect(courant(a).querySelector<HTMLInputElement>('[data-transfert-fichier]')?.hidden).toBe(true);
  });

  it('Exporter télécharge la partie actuelle (enveloppe relisible)', async () => {
    const st = stockageMemoire();
    ecrire(st, partie(321));
    const a = demarrer(st);
    let blob: Blob | null = null;
    URL.createObjectURL = vi.fn((b: Blob) => { blob = b; return 'blob:x'; });
    URL.revokeObjectURL = vi.fn();
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    courant(a).querySelector<HTMLElement>('[data-transfert-exporter]')?.click();
    expect(clic).toHaveBeenCalled();
    expect(message(a)).toContain('téléchargements');
    const texte = await (blob as unknown as Blob).text();
    expect(deserialiser(texte)?.pieces).toBe(321);
  });

  it('Exporter sans Blob URL : message clair, pas d’exception', () => {
    const a = demarrer();
    URL.createObjectURL = vi.fn(() => { throw new Error('non'); });
    courant(a).querySelector<HTMLElement>('[data-transfert-exporter]')?.click();
    expect(message(a)).toContain('ne permet pas');
  });

  it('Importer ouvre le sélecteur de fichier', () => {
    const a = demarrer();
    const input = courant(a).querySelector<HTMLInputElement>('[data-transfert-fichier]');
    const clic = vi.spyOn(input as HTMLInputElement, 'click').mockImplementation(() => {});
    courant(a).querySelector<HTMLElement>('[data-transfert-importer]')?.click();
    expect(clic).toHaveBeenCalled();
  });

  it('import confirmé : la partie du fichier remplace l’actuelle, gardée en secours', async () => {
    const st = stockageMemoire();
    ecrire(st, partie(100));
    const a = demarrer(st);
    const confirmer = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await choisir(a, serialiser(partie(999, 3)));
    expect(confirmer).toHaveBeenCalledWith(expect.stringContaining('3 étoiles, 999 pièces'));
    expect(a.sauvegarde.pieces).toBe(999);
    expect(charger(st).sauvegarde.pieces).toBe(999);
    expect(deserialiser(st.getItem(CLE_SECOURS))?.pieces).toBe(100);
  });

  it('import annulé : rien ne change', async () => {
    const st = stockageMemoire();
    ecrire(st, partie(100));
    const a = demarrer(st);
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await choisir(a, serialiser(partie(999)));
    expect(a.sauvegarde.pieces).toBe(100);
    expect(charger(st).sauvegarde.pieces).toBe(100);
  });

  it('fichier illisible ou d’une version future : message, aucune question, rien ne change', async () => {
    const st = stockageMemoire();
    ecrire(st, partie(100));
    const a = demarrer(st);
    const confirmer = vi.spyOn(window, 'confirm');
    await choisir(a, 'ceci n’est pas une sauvegarde');
    expect(message(a)).toContain('n’est pas une sauvegarde');
    const donnees = JSON.stringify({ ...partie(5), version: 42 });
    await choisir(a, JSON.stringify({ somme: somme(donnees), donnees }));
    expect(message(a)).toContain('version plus récente');
    expect(confirmer).not.toHaveBeenCalled();
    expect(charger(st).sauvegarde.pieces).toBe(100);
  });

  it('importer le fichier de la sauvegarde mise de côté fait disparaître son encart', async () => {
    const st = stockageMemoire();
    ecrire(st, partie(100));
    const texte = JSON.stringify({ somme: 'deadbeef', donnees: JSON.stringify(partie(42)) });
    st.setItem(CLE_ILLISIBLE, texte);
    const a = demarrer(st);
    expect(courant(a).querySelector('[data-recup]')).not.toBeNull();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await choisir(a, texte);
    expect(a.sauvegarde.pieces).toBe(42);
    expect(courant(a).querySelector('[data-recup]')).toBeNull();
  });

  it('stockage qui refuse l’écriture : message, la partie en mémoire ne change pas', async () => {
    const st = stockageMemoire();
    ecrire(st, partie(100));
    const a = demarrer(st);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    st.setItem = () => { throw new Error('QuotaExceededError'); };
    await choisir(a, serialiser(partie(999)));
    expect(message(a)).toContain('refuse l’écriture');
    expect(a.sauvegarde.pieces).toBe(100);
  });
});
