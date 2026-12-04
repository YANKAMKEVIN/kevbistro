import { h } from '../dom';

type Attrs = Record<string, string | number | boolean | undefined>;

const SVG = 'http://www.w3.org/2000/svg';
/** Deux tracés à main levée (boîte 300 × 12, étirée à la largeur du texte) : aucun trait n'est tout à fait droit. */
const TRACES: readonly string[] = [
  'M3 7 C 40 3, 85 10, 130 6 S 215 4, 250 7 S 288 5, 297 6',
  'M3 5 C 50 9, 95 3, 150 7 S 240 9, 297 5',
];

/**
 * Trait de craie : un tracé SVG qui « s'écrit » à l'apparition (voir .trait-craie dans matieres.css),
 * figé d'emblée sous prefers-reduced-motion. Décoratif : caché des lecteurs d'écran.
 */
export function traitCraie(variante = 0): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'trait-craie');
  svg.setAttribute('viewBox', '0 0 300 12');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const trace = document.createElementNS(SVG, 'path');
  trace.setAttribute('d', TRACES[variante % TRACES.length] ?? TRACES[0]!);
  trace.setAttribute('pathLength', '1');
  svg.append(trace);
  return svg;
}

/**
 * Bouton secondaire : une ligne écrite sur l'ardoise, soulignée à la craie. À poser sur une ardoise
 * (le texte est couleur craie). `classe` : `petit`, `danger`.
 */
export function ligneCraie(texte: string, fn: () => void, attrs: Attrs = {}, classe = ''): HTMLButtonElement {
  const b = h('button', { class: `btn btn-craie ${classe}`.trim(), type: 'button', ...attrs }, h('span', { text: texte }));
  b.append(traitCraie(texte.length % 2));
  b.addEventListener('click', () => fn());
  return b;
}
