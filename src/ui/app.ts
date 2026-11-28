import type { Sauvegarde, Stockage } from '../core/save/sauvegarde';
import { charger, ecrire } from '../core/save/sauvegarde';
import { mettreDeCote } from '../core/save/recuperation';
import type { Bilan } from '../core/sim/score';
import { audio } from './audio';
import { h } from './dom';

/** Dimensions logiques de la scène (portrait), mise à l'échelle sur tout écran. */
export const LARGEUR = 720;
export const HAUTEUR = 1400;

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
    racine.append(h('div', { class: 'cadre' }, this.scene));
    this.ajuster();
    window.addEventListener('resize', () => this.ajuster());
    document.addEventListener('visibilitychange', () => audio.suspendre(document.hidden));
  }

  /** Met la scène à l'échelle de la fenêtre (letterbox, aucune barre de défilement). */
  ajuster(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const echelle = Math.min(vw / LARGEUR, vh / HAUTEUR);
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

  aller(route: Route): void {
    const fabrique = this.routeur[route.ecran];
    if (!fabrique) throw new Error(`Écran inconnu : ${route.ecran}`);
    const ancien = this.courant;
    this.route = route;
    const nouveau = fabrique(this, route);
    nouveau.el.classList.add('ecran', 'entree');
    nouveau.el.dataset['ecran'] = route.ecran;
    this.scene.append(nouveau.el);
    this.courant = nouveau;
    requestAnimationFrame(() => nouveau.el.classList.remove('entree'));
    if (ancien) {
      ancien.detruire?.();
      ancien.el.classList.add('sortie');
      window.setTimeout(() => ancien.el.remove(), 260);
    }
  }
}
