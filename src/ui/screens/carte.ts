import { LIEUX } from '../../core/content/lieux';
import { NIVEAUX } from '../../core/content/niveaux';
import { etoilesTotales, lieuDebloque, niveauDebloque } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { bouton, h } from '../dom';

/** Positions des étapes sur la carte (scène 720 × 1400), du bas vers le haut. */
const POSITIONS: readonly [number, number][] = [
  [150, 1298], [370, 1260], [585, 1205], [450, 1130], [230, 1092],
  [150, 910], [370, 870], [585, 815], [450, 735], [230, 692],
  [150, 495], [370, 455], [585, 400], [450, 320], [230, 278],
];
/** Hauteur des bandeaux de lieu (Toit, Marché, Gare). */
const BANDEAUX: readonly number[] = [1012, 608, 192];

function chemin(): string {
  const pts = POSITIONS.map(([x, y]) => ({ x, y }));
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const my = (a.y + b.y) / 2;
    d += ` C ${a.x} ${my}, ${b.x} ${my}, ${b.x} ${b.y}`;
  }
  return d;
}

export function ecranCarte(app: App, route: Route): Ecran {
  const s = app.sauvegarde;
  const focus = route.ecran === 'carte' ? route.focus : undefined;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 720 1400');
  svg.setAttribute('class', 'carte-chemin');
  svg.innerHTML = `<path d="${chemin()}" class="chemin-ombre"/><path d="${chemin()}" class="chemin-trace"/>`;

  const etapes = NIVEAUX.map((n, i) => {
    const [x, y] = POSITIONS[i] ?? [360, 700];
    const ouvert = niveauDebloque(s, n.id);
    const etoiles = s.niveaux[n.id]?.etoiles ?? 0;
    const el = h('button', {
      class: `etape lieu-${n.venue} ${ouvert ? 'ouverte' : 'fermee'} ${n.id === focus ? 'focus' : ''} ${etoiles > 0 ? 'faite' : ''}`,
      type: 'button', 'data-niveau': n.id, 'data-focus-initial': n.id === focus && ouvert, 'aria-label': `${n.titre}${ouvert ? '' : ' (verrouillé)'}`, disabled: !ouvert,
    },
      ouvert ? h('span', { class: 'etape-num', text: String(n.numero) }) : h('img', { class: 'etape-cadenas', src: url('cadenas'), alt: '' }),
      h('span', { class: 'etape-etoiles' }, ...[1, 2, 3].map((k) => h('img', { src: url(k <= etoiles ? 'etoile' : 'etoile_vide'), alt: '' }))));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.addEventListener('click', () => {
      audio.deverrouiller();
      audio.jouer('clic');
      app.aller({ ecran: 'jeu', niveau: n.id });
    });
    return el;
  });

  const panneaux = LIEUX.map((l, i) => {
    const y = BANDEAUX[i] ?? 700;
    const ouvert = lieuDebloque(s, l.id);
    const el = h('div', { class: `panneau-lieu ${ouvert ? '' : 'ferme'}` },
      h('b', { text: l.nom }),
      h('small', { text: ouvert ? l.sousTitre : `${l.etoilesRequises} étoiles pour ouvrir` }));
    el.style.top = `${y}px`;
    el.style.setProperty('--couleur', l.couleur);
    return el;
  });

  const el = h('div', { class: 'ecran-carte' },
    h('img', { class: 'carte-fond', src: url('carte'), alt: '' }),
    svg,
    ...panneaux,
    ...etapes,
    h('header', { class: 'barre-haut' },
      h('button', { class: 'btn-rond retour', type: 'button', 'aria-label': 'Retour', 'data-retour': '' }),
      h('div', { class: 'pastille' }, h('img', { src: url('etoile'), alt: '' }), h('span', { class: 'hud-valeur', text: String(etoilesTotales(s)) })),
      h('div', { class: 'pastille' }, h('img', { src: url('piece'), alt: '' }), h('span', { class: 'hud-valeur', text: String(s.pieces) })),
      bouton('Boutique', 'btn-moutarde petit', () => app.aller({ ecran: 'boutique' }), { 'data-boutique': '' })),
  );
  el.querySelector('.retour')?.addEventListener('click', () => app.aller({ ecran: 'titre' }));
  return { el };
}
