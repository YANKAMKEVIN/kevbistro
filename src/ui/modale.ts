import { h } from './dom';

/** Fenêtre modale « carte de menu » posée sur l'écran courant. */
export function ouvrirModale(parent: HTMLElement, contenu: HTMLElement, classe = ''): { el: HTMLElement; fermer(): void } {
  const el = h('div', { class: `voile ${classe}` }, h('div', { class: 'modale' }, contenu));
  parent.append(el);
  requestAnimationFrame(() => el.classList.add('ouverte'));
  return {
    el,
    fermer: () => {
      el.classList.remove('ouverte');
      // Le voile reste 220 ms le temps du fondu : il ne doit plus intercepter les touchers,
      // sinon les premiers gestes après « C'est parti ! » ou « Reprendre » sont perdus.
      el.classList.add('fermee');
      window.setTimeout(() => el.remove(), 220);
    },
  };
}
