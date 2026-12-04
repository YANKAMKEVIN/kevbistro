import type { Sauvegarde, Stockage } from '../core/save/sauvegarde';
import { charger, ecrire } from '../core/save/sauvegarde';
import { mettreDeCote } from '../core/save/recuperation';
import type { Bilan } from '../core/sim/score';
import { audio } from './audio';
import { h } from './dom';
import { zoneUtile } from './zone';
import { focalisables, modaleOuverte } from './modale';
import { enModeClavier, suivreModeClavier } from './modeClavier';

/** Dimensions logiques de la scène (portrait), mise à l'échelle sur tout écran. */
export const LARGEUR = 720;
export const HAUTEUR = 1400;
/** Scène en paysage. Service : la salle à gauche, la cuisine et la barre à droite. Titre : l'illustration à gauche, la table à droite. */
export const LARGEUR_PAYSAGE = 1440;
export const HAUTEUR_PAYSAGE = 810;
/** Au-delà de ce rapport largeur / hauteur, le service passe en paysage. */
export const SEUIL_PAYSAGE = 1.25;

/**
 * L'écran s'étale-t-il en paysage dans cette zone utile ? Le service et l'écran titre, oui ;
 * les autres menus (carte, boutique, réglages, addition) restent en colonne.
 */
export function enPaysage(ecran: Route['ecran'], largeur: number, hauteur: number): boolean {
  return (ecran === 'jeu' || ecran === 'titre') && hauteur > 0 && largeur / hauteur >= SEUIL_PAYSAGE;
}

export type Route =
  | { ecran: 'titre' }
  | { ecran: 'carte'; focus?: string }
  | { ecran: 'jeu'; niveau: string }
  | { ecran: 'resultat'; bilan: Bilan; coupsDeFeu: number }
  | { ecran: 'boutique'; lieu?: string }
  | { ecran: 'reglages'; retour: Route };

export interface Ecran {
  readonly el: HTMLElement;
  detruire?(): void;
}

export type FabriqueEcran = (app: App, route: Route) => Ecran;

export class App {
  sauvegarde: Sauvegarde;
  readonly scene: HTMLElement;
  /** Cadre plein écran ; porte les marges de l'encoche en padding. */
  readonly cadre: HTMLElement;
  private courant: Ecran | null = null;
  readonly vitesse: number;
  readonly routeur: Partial<Record<Route['ecran'], FabriqueEcran>> = {};
  route: Route = { ecran: 'titre' };
  /** Une sauvegarde illisible attend le joueur dans les réglages (restaurer, exporter ou oublier). */
  misDeCote: boolean;

  constructor(racine: HTMLElement, readonly stockage: Stockage) {
    this.misDeCote = mettreDeCote(stockage);
    this.sauvegarde = charger(stockage).sauvegarde;
    this.appliquerReglages();
    const params = new URLSearchParams(location.search);
    this.vitesse = Math.min(16, Math.max(0.25, Number(params.get('vitesse') ?? 1) || 1));
    this.scene = h('div', { class: 'scene', id: 'scene' });
    this.cadre = h('div', { class: 'cadre' }, this.scene);
    racine.append(this.cadre);
    this.ajuster();
    window.addEventListener('resize', () => this.ajuster());
    document.addEventListener('visibilitychange', () => audio.suspendre(document.hidden));
    suivreModeClavier();
    // Échap sur un écran de menu : même effet que son bouton Retour (s'il en a un).
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || ev.repeat || ev.defaultPrevented || modaleOuverte()) return;
      if (!this.scene.isConnected) return;
      const retour = this.courant?.el.querySelector<HTMLElement>('[data-retour]');
      if (!retour) return;
      ev.preventDefault();
      retour.click();
    });
  }

  /** Met la scène à l'échelle de la fenêtre (letterbox, aucune barre de défilement). */
  ajuster(): void {
    // Zone utile : la fenêtre moins l'encoche et la barre d'accueil des iPhone (env(safe-area-inset-*) sur .cadre).
    const { largeur: vw, hauteur: vh } = zoneUtile(this.cadre);
    const paysage = enPaysage(this.route.ecran, vw, vh);
    this.cadre.classList.toggle('paysage', paysage);
    const echelle = paysage ? Math.min(vw / LARGEUR_PAYSAGE, vh / HAUTEUR_PAYSAGE) : Math.min(vw / LARGEUR, vh / HAUTEUR);
    this.scene.style.setProperty('--echelle', String(echelle));
    document.documentElement.style.setProperty('--echelle', String(echelle));
  }

  sauver(s: Sauvegarde): void {
    this.sauvegarde = s;
    ecrire(this.stockage, s);
    this.appliquerReglages();
  }

  /** Adopte une sauvegarde déjà écrite dans le stockage (après une restauration), sans la réécrire. */
  adopter(s: Sauvegarde): void {
    this.sauvegarde = s;
    this.appliquerReglages();
  }

  private appliquerReglages(): void {
    audio.sons = this.sauvegarde.reglages.sons;
    audio.musique = this.sauvegarde.reglages.musique;
  }

  /**
   * Place le focus clavier sur le nouvel écran : la fenêtre ouverte s'il y en a une, sinon l'élément
   * marqué `data-focus-initial`, sinon le premier bouton. Sans cela, il restait sur l'ancien écran.
   * Seulement en mode clavier (voir modeClavier.ts).
   */
  private focaliser(el: HTMLElement): void {
    if (!enModeClavier()) {
      // Au doigt : pas d'anneau de focus imposé, mais rien ne doit rester focalisé sur l'ancien écran.
      if (document.activeElement instanceof HTMLElement && !el.contains(document.activeElement)) document.activeElement.blur();
      return;
    }
    const fenetre = el.querySelector<HTMLElement>('[role="dialog"]');
    const cible = (fenetre ? focalisables(fenetre)[0] : null)
      ?? el.querySelector<HTMLElement>('[data-focus-initial]:not([disabled])')
      ?? focalisables(el)[0];
    cible?.focus({ preventScroll: true });
  }

  aller(route: Route): void {
    const fabrique = this.routeur[route.ecran];
    if (!fabrique) throw new Error(`Écran inconnu : ${route.ecran}`);
    const ancien = this.courant;
    this.route = route;
    this.ajuster();
    const nouveau = fabrique(this, route);
    nouveau.el.classList.add('ecran', 'entree');
    nouveau.el.dataset['ecran'] = route.ecran;
    this.scene.append(nouveau.el);
    this.courant = nouveau;
    requestAnimationFrame(() => nouveau.el.classList.remove('entree'));
    this.focaliser(nouveau.el);
    if (ancien) {
      ancien.detruire?.();
      // Pendant son fondu de sortie, l'ancien écran ne doit plus prendre ni focus ni clavier.
      ancien.el.setAttribute('inert', '');
      ancien.el.classList.add('sortie');
      window.setTimeout(() => ancien.el.remove(), 260);
    }
  }
}
