import { h } from './dom';
import { enModeClavier } from './modeClavier';

export interface OptionsModale {
  /** Appelée sur Échap (par exemple « Reprendre » pour la pause). Sans elle, Échap ne fait rien. */
  echap?: () => void;
}

export interface Modale {
  el: HTMLElement;
  fermer(): void;
}

/** Pile des fenêtres ouvertes : seule la plus haute reçoit le clavier. */
const pile: HTMLElement[] = [];

const FOCALISABLES = 'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Éléments atteignables au clavier dans la fenêtre, dans l'ordre de tabulation. */
export function focalisables(racine: HTMLElement): HTMLElement[] {
  return Array.from(racine.querySelectorAll<HTMLElement>(FOCALISABLES));
}

/**
 * Fenêtre modale « carte de menu » posée sur l'écran courant.
 * Accessible : rôle dialog, focus placé sur le premier bouton (au clavier), Tab qui tourne dans la fenêtre
 * (la cuisine derrière n'est plus atteignable), Échap selon `options.echap`, et focus rendu
 * à l'élément d'origine à la fermeture.
 */
export function ouvrirModale(parent: HTMLElement, contenu: HTMLElement, classe = '', options: OptionsModale = {}): Modale {
  const boite = h('div', { class: 'modale', role: 'dialog', 'aria-modal': 'true' }, contenu);
  const titre = contenu.querySelector('h2');
  if (titre) {
    titre.id ||= `modale-titre-${pile.length}-${Date.now()}`;
    boite.setAttribute('aria-labelledby', titre.id);
  }
  const el = h('div', { class: `voile ${classe}` }, boite);
  const origine = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let ouverte = true;

  const clavier = (ev: KeyboardEvent): void => {
    if (pile[pile.length - 1] !== el) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      // Touche maintenue : seule la première frappe compte (sinon la pause s'ouvre et se referme en boucle).
      if (!ev.repeat) options.echap?.();
      return;
    }
    if (ev.key !== 'Tab') return;
    const liste = focalisables(boite);
    if (liste.length === 0) {
      ev.preventDefault();
      return;
    }
    const premier = liste[0]!;
    const dernier = liste[liste.length - 1]!;
    const actif = document.activeElement;
    const dedans = actif instanceof Node && boite.contains(actif);
    if (ev.shiftKey && (actif === premier || !dedans)) {
      ev.preventDefault();
      dernier.focus();
    } else if (!ev.shiftKey && (actif === dernier || !dedans)) {
      ev.preventDefault();
      premier.focus();
    }
  };

  parent.append(el);
  pile.push(el);
  document.addEventListener('keydown', clavier, true);
  requestAnimationFrame(() => {
    el.classList.add('ouverte');
    // Le parent n'est parfois attaché au document qu'après l'ouverture (écran en construction).
    // Au doigt, pas de focus imposé (pas d'anneau) ; le premier Tab entre de toute façon dans la fenêtre.
    if (ouverte && enModeClavier()) focalisables(boite)[0]?.focus({ preventScroll: true });
  });
  return {
    el,
    fermer: () => {
      if (!ouverte) return;
      ouverte = false;
      const i = pile.indexOf(el);
      if (i >= 0) pile.splice(i, 1);
      document.removeEventListener('keydown', clavier, true);
      el.classList.remove('ouverte');
      // Le voile reste 220 ms le temps du fondu : il ne doit plus intercepter les touchers,
      // sinon les premiers gestes après « C'est parti ! » ou « Reprendre » sont perdus.
      el.classList.add('fermee');
      el.setAttribute('inert', '');
      const focusDedans = document.activeElement instanceof Node && el.contains(document.activeElement);
      if (focusDedans) {
        if (origine?.isConnected && !origine.closest('[inert]')) origine.focus({ preventScroll: true });
        else (document.activeElement as HTMLElement).blur();
      }
      window.setTimeout(() => el.remove(), 220);
    },
  };
}

/** Vrai si une fenêtre modale est ouverte (le clavier lui appartient). */
export function modaleOuverte(): boolean {
  return pile.length > 0;
}
