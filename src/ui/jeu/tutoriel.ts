import { avancerGuide, consigne, ETAPES_GUIDE, premierGesteFait } from '../../core/guide/guide';
import type { Action } from '../../core/sim/actions';
import type { Partie } from '../../core/sim/etat';
import { url } from '../assets';
import { h } from '../dom';

const SVG = 'http://www.w3.org/2000/svg';
/** Plus grand côté éclairé d'une cible, en px de scène. */
const DIAMETRE_MAX = 156;

/** Formes de la main (index tendu, bout du doigt en haut) : tracées deux fois, contour puis remplissage. */
const FORMES = [
  '<rect x="26" y="4" width="24" height="84" rx="12"/>',
  '<rect x="48" y="50" width="19" height="40" rx="9.5"/>',
  '<rect x="65" y="55" width="18" height="38" rx="9"/>',
  '<rect x="81" y="62" width="16" height="34" rx="8"/>',
  '<rect x="4" y="70" width="24" height="46" rx="12" transform="rotate(-28 16 93)"/>',
  '<rect x="22" y="66" width="76" height="62" rx="24"/>',
].join('');

/** Main fantôme : un dessin SVG qui ne prend aucun toucher (on joue « à travers »). */
function mainFantome(): HTMLElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 120 150');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<g class="guide-main-contour">${FORMES}</g><g class="guide-main-peau">${FORMES}</g>`
    + '<rect class="guide-main-manche" x="30" y="120" width="60" height="26" rx="9"/>';
  const el = h('div', { class: 'guide-main cache' });
  el.append(svg);
  return el;
}

/**
 * Guidage du premier service : ardoise du chef Kev, cible éclairée (le reste s'assombrit) et main
 * fantôme qui montre où toucher. Le « quoi désigner » vient du module pur core/guide ; ici, seulement le DOM.
 */
export class Tutoriel {
  readonly el: HTMLElement;
  private readonly bulle: HTMLElement;
  private readonly halo: HTMLElement;
  private readonly main: HTMLElement;
  private etape = 0;
  private dernierTexte = '';
  private dernierePose = '';

  constructor(private readonly racine: HTMLElement, private readonly selecteur: (a: Action) => string) {
    this.bulle = h('p', { class: 'tuto-ardoise ardoise', 'aria-live': 'polite' });
    this.halo = h('div', { class: 'guide-halo cache', 'aria-hidden': 'true' });
    this.main = mainFantome();
    this.el = h('div', { class: 'tuto' }, h('img', { class: 'tuto-chef', src: url('chef_kev'), alt: 'Chef Kev' }), this.bulle);
    racine.append(this.halo, this.el, this.main);
  }

  get termine(): boolean {
    return this.etape >= ETAPES_GUIDE.length;
  }

  /** Vrai dès que le premier client est servi : la main a fait son travail et ne reviendra plus. */
  get gesteAcquis(): boolean {
    return premierGesteFait(this.etape);
  }

  mettreAJour(p: Partie): void {
    this.etape = avancerGuide(this.etape, p);
    const c = consigne(this.etape, p);
    p.pausePatience = c?.gelerPatience === true;
    if (!c) {
      this.el.classList.add('cache');
      this.designer(null);
      return;
    }
    if (c.texte !== this.dernierTexte) {
      this.dernierTexte = c.texte;
      this.bulle.textContent = c.texte;
      this.el.dataset['etape'] = c.id;
      this.el.classList.remove('pop');
      void this.el.offsetWidth;
      this.el.classList.add('pop');
    }
    this.designer(c.cible ? this.racine.querySelector<HTMLElement>(this.selecteur(c.cible)) : null);
  }

  /** Pose le halo et la main sur la cible (coordonnées de scène), ou les efface. */
  private designer(cible: HTMLElement | null): void {
    const cache = cible === null;
    this.halo.classList.toggle('cache', cache);
    this.main.classList.toggle('cache', cache);
    if (!cible) return;
    const r = cible.getBoundingClientRect();
    const s = this.racine.getBoundingClientRect();
    const k = s.width / (this.racine.offsetWidth || 720) || 1;
    const x = Math.round((r.left + r.width / 2 - s.left) / k);
    const y = Math.round((r.top + r.height / 2 - s.top) / k);
    // Le rond éclaire l'objet, pas toute sa case (une cagette occupe une colonne entière).
    const d = Math.min(Math.round(Math.max(r.width, r.height) / k), DIAMETRE_MAX) + 36;
    const pose = `${x},${y},${d}`;
    if (pose === this.dernierePose) return;
    this.dernierePose = pose;
    this.halo.style.setProperty('--d', `${d}px`);
    this.halo.style.transform = `translate(${x}px, ${y}px)`;
    this.main.style.transform = `translate(${x}px, ${y}px)`;
  }
}
