import type { Partie } from '../../core/sim/etat';
import { etatEmplacement } from '../../core/sim/regles';
import { url } from '../assets';
import { h } from '../dom';

interface Etape {
  texte: string;
  cible: (p: Partie) => string | null;
  /** L'étape est terminée quand cette condition est vraie. */
  fini: (p: Partie) => boolean;
  /** Geler la patience pendant cette étape. */
  pause?: boolean;
}

const grillPret = (p: Partie): number => {
  const g = p.postes.find((x) => x.id === 'grill');
  return g ? g.emplacements.findIndex((e) => etatEmplacement(p, g, e) === 'pret') : -1;
};

const ETAPES: readonly Etape[] = [
  { texte: 'Bienvenue au Kevbistro ! Voilà notre premier client. Attendons qu’il s’installe…', cible: () => null, fini: (p) => p.sieges.some((c) => c?.phase === 'attend') },
  { texte: 'Il veut un Burger du Toit. Touche le pain pour le poser sur une assiette.', cible: () => '[data-source="src_pain"]', fini: (p) => p.assiettes.some((a) => a.base), pause: true },
  { texte: 'Maintenant, mets un steak sur le grill.', cible: () => '[data-source="src_steak"]', fini: (p) => p.postes.some((x) => x.emplacements.some((e) => e.entree)) || p.assiettes.some((a) => a.garnitures.length > 0), pause: true },
  { texte: 'Ça grésille… Quand il est doré, touche-le pour le poser sur le pain. Ne le laisse pas brûler !', cible: (p) => (grillPret(p) >= 0 ? `[data-emplacement="grill:${grillPret(p)}"]` : null), fini: (p) => p.assiettes.some((a) => a.garnitures.includes('steak')), pause: true },
  { texte: 'Parfait ! Touche l’assiette pour servir le client.', cible: (p) => `[data-assiette="${Math.max(0, p.assiettes.findIndex((a) => a.garnitures.includes('steak')))}"]`, fini: (p) => p.servis >= 1, pause: true },
  { texte: 'Plus il est servi vite, plus le pourboire est gros. Le suivant veut un Cheese Zinc : steak + cheddar.', cible: () => null, fini: (p) => p.servis >= 2 || p.temps > 60 },
  { texte: 'Une erreur ? Touche l’assiette pour la sélectionner, puis la poubelle. À toi de jouer, chef !', cible: () => '[data-poubelle]', fini: (p) => p.servis >= 3 || p.temps > 75 },
];

/** Tutoriel guidé du premier niveau : bulle du chef Kev et doigt qui pointe la bonne action. */
export class Tutoriel {
  readonly el: HTMLElement;
  private readonly bulle: HTMLElement;
  private readonly doigt: HTMLElement;
  private etape = 0;
  private dernierTexte = '';

  constructor(private readonly racine: HTMLElement) {
    this.bulle = h('p', { class: 'tuto-bulle' });
    this.doigt = h('div', { class: 'tuto-doigt' });
    this.el = h('div', { class: 'tuto' }, h('img', { class: 'tuto-chef', src: url('chef_kev'), alt: 'Chef Kev' }), this.bulle);
    racine.append(this.el, this.doigt);
  }

  get termine(): boolean {
    return this.etape >= ETAPES.length;
  }

  mettreAJour(p: Partie): void {
    while (!this.termine && ETAPES[this.etape]!.fini(p)) this.etape++;
    const e = ETAPES[this.etape];
    p.pausePatience = e?.pause === true;
    if (!e) {
      this.el.classList.add('cache');
      this.doigt.classList.add('cache');
      return;
    }
    if (e.texte !== this.dernierTexte) {
      this.dernierTexte = e.texte;
      this.bulle.textContent = e.texte;
      this.el.classList.remove('pop');
      void this.el.offsetWidth;
      this.el.classList.add('pop');
    }
    const sel = e.cible(p);
    const cible = sel ? this.racine.querySelector<HTMLElement>(sel) : null;
    if (!cible) {
      this.doigt.classList.add('cache');
      return;
    }
    const r = cible.getBoundingClientRect();
    const s = this.racine.getBoundingClientRect();
    const k = s.width / 720 || 1;
    this.doigt.classList.remove('cache');
    this.doigt.style.transform = `translate(${(r.left + r.width / 2 - s.left) / k}px, ${(r.top + r.height / 2 - s.top) / k}px)`;
  }
}
