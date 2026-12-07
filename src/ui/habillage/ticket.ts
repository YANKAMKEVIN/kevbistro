import { h } from '../dom';

type Attrs = Record<string, string | number | boolean | undefined>;

export interface OptionsTicket {
  /** Seconde ligne du ticket, sous les pointillés (par exemple le service visé). */
  detail?: string;
  /** Classe ajoutée à la ligne de détail (pour la retrouver). */
  classeDetail?: string;
  /** `principal`, `petit`, `prix`… */
  classe?: string;
}

/**
 * Bouton d'action : un ticket de commande (papier, liseré rouge, bord du bas dentelé).
 * Un seul par écran : c'est l'action principale. Le verbe est écrit en Lobster.
 */
export function ticket(verbe: string, fn: () => void, attrs: Attrs = {}, options: OptionsTicket = {}): HTMLButtonElement {
  const b = h('button', { class: `btn btn-ticket ${options.classe ?? ''}`.trim(), type: 'button', ...attrs },
    h('span', { class: 'ticket-verbe', text: verbe }),
    options.detail ? h('small', { class: `ticket-detail ${options.classeDetail ?? ''}`.trim(), text: options.detail }) : null);
  b.addEventListener('click', () => fn());
  return b;
}

/**
 * Plante un élément (ticket, addition) sur un pique-notes : la tige de métal le traverse en haut et il s'y
 * balance doucement (mouvement signature, coupé sous prefers-reduced-motion : voir matieres.css).
 */
export function piqueNotes(contenu: HTMLElement, classe = ''): HTMLElement {
  return h('div', { class: `pique-notes ${classe}`.trim() },
    h('i', { class: 'pique', 'aria-hidden': 'true' }),
    h('div', { class: 'pique-balance' }, contenu));
}

/** Compteur : une souche de ticket, l'icône puis la valeur. */
export function souche(icone: string, valeur: HTMLElement, classe = ''): HTMLElement {
  return h('div', { class: `souche ${classe}`.trim() }, h('img', { src: icone, alt: '' }), valeur);
}
