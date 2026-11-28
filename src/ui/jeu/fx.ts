import { url } from '../assets';
import { h } from '../dom';

/** Effets visuels éphémères (textes flottants, pièces, étincelles). Tout en transform/opacity. */
export class Effets {
  constructor(private readonly couche: HTMLElement) {}

  private poser(el: HTMLElement, x: number, y: number, duree: number): void {
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.couche.append(el);
    window.setTimeout(() => el.remove(), duree);
  }

  texte(x: number, y: number, texte: string, classe = ''): void {
    this.poser(h('div', { class: `fx-texte ${classe}`, text: texte }), x, y, 1300);
  }

  /** Pièces qui s'envolent vers le compteur. */
  pieces(de: { x: number; y: number }, vers: { x: number; y: number }, n: number): void {
    for (let i = 0; i < n; i++) {
      const el = h('img', { class: 'fx-piece', src: url('piece'), alt: '' });
      el.style.setProperty('--dx', `${vers.x - de.x}px`);
      el.style.setProperty('--dy', `${vers.y - de.y}px`);
      el.style.setProperty('--ecart', `${(Math.random() - 0.5) * 120}px`);
      el.style.animationDelay = `${i * 55}ms`;
      this.poser(el, de.x, de.y, 1100 + i * 55);
    }
  }

  etincelles(x: number, y: number, couleur = '#F5B82E', n = 10): void {
    for (let i = 0; i < n; i++) {
      const el = h('i', { class: 'fx-etincelle' });
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const d = 50 + Math.random() * 50;
      el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      el.style.background = couleur;
      this.poser(el, x, y, 700);
    }
  }

  fumee(x: number, y: number, n = 4): void {
    for (let i = 0; i < n; i++) {
      const el = h('i', { class: 'fx-fumee' });
      el.style.animationDelay = `${i * 120}ms`;
      el.style.setProperty('--dx', `${(Math.random() - 0.5) * 40}px`);
      this.poser(el, x, y, 1500);
    }
  }

  private prochaineBanniere = 0;

  /** Bannière centrale ; les bannières rapprochées sont mises en file pour ne jamais se chevaucher. */
  banniere(texte: string, classe = ''): void {
    const maintenant = performance.now();
    const delai = Math.max(0, this.prochaineBanniere - maintenant);
    this.prochaineBanniere = maintenant + delai + 1050;
    window.setTimeout(() => {
      const el = h('div', { class: `fx-banniere ${classe}` }, h('span', { text: texte }));
      this.couche.append(el);
      window.setTimeout(() => el.remove(), 1250);
    }, delai);
  }

  /**
   * Fait voler une copie d'un élément (plat, boisson) de sa boîte de départ vers un point,
   * en arc, puis la fait disparaître. La copie est figée : l'original peut changer aussitôt.
   */
  envol(modele: HTMLElement, de: { x: number; y: number; l: number; h: number }, vers: { x: number; y: number }): void {
    const copie = modele.cloneNode(true) as HTMLElement;
    const el = h('div', { class: 'fx-envol' }, copie);
    el.style.width = `${de.l}px`;
    el.style.height = `${de.h}px`;
    el.style.setProperty('--dx', `${vers.x - de.x}px`);
    el.style.setProperty('--dy', `${vers.y - de.y}px`);
    this.poser(el, de.x, de.y, 520);
  }

  /** Lance une fonction plus tard (synchronisée avec une animation). */
  plusTard(ms: number, fn: () => void): void {
    window.setTimeout(fn, ms);
  }

  secouer(el: HTMLElement, classe = 'secoue'): void {
    el.classList.remove(classe);
    void el.offsetWidth;
    el.classList.add(classe);
  }
}
