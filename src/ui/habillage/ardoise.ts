import { h } from '../dom';
import { traitCraie } from './craie';

type Attrs = Record<string, string | number | boolean | undefined>;
type Enfant = Node | string | null | undefined | false;

/** Panneau de menu : une ardoise encadrée de bois, écrite à la craie. */
export function ardoise(attrs: Attrs = {}, ...enfants: Enfant[]): HTMLDivElement {
  const { class: classe, ...reste } = attrs;
  return h('div', { class: `ardoise ${classe ?? ''}`.trim(), ...reste }, ...enfants);
}

/** Titre d'ardoise : Lobster, souligné d'un trait de craie moutarde qui s'écrit à l'apparition. */
export function titreArdoise<K extends 'h1' | 'h2' | 'div'>(tag: K, texte: string, attrs: Attrs = {}): HTMLElementTagNameMap[K] {
  const { class: classe, ...reste } = attrs;
  const el = h(tag, { class: `ardoise-titre ${classe ?? ''}`.trim(), ...reste }, h('span', { text: texte }));
  el.append(traitCraie());
  return el;
}

/** Ligne de carte : « libellé ……… valeur », comme sur un menu ou une addition. */
export function ligneCarte(texte: string, valeur: string, icone?: string): HTMLLIElement {
  return h('li', { class: 'ligne-carte' }, icone ? h('img', { src: icone, alt: '' }) : null, h('span', { text: texte }), h('b', { text: valeur }));
}
