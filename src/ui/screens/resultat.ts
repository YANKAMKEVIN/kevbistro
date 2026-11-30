import { niveau as niveauDef, niveauSuivant } from '../../core/content/niveaux';
import { lieu } from '../../core/content/lieux';
import { niveauDebloque } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { bouton, h } from '../dom';

export function ecranResultat(app: App, route: Route): Ecran {
  if (route.ecran !== 'resultat') throw new Error('Route invalide');
  const b = route.bilan;
  const def = niveauDef(b.niveauId);
  const suivant = niveauSuivant(b.niveauId);
  const suivantOuvert = suivant && niveauDebloque(app.sauvegarde, suivant.id);
  const compteur = h('span', { class: 'resultat-pieces-valeur', text: '0' });
  const etoiles = [1, 2, 3].map((k) => h('img', { class: `grande-etoile e${k}`, src: url(k <= b.etoiles ? 'etoile' : 'etoile_vide'), alt: '' }));
  const ligne = (icone: string, texte: string, valeur: string): HTMLElement =>
    h('li', {}, h('img', { src: url(icone), alt: '' }), h('span', { text: texte }), h('b', { text: valeur }));

  const el = h('div', { class: `ecran-resultat lieu-${def.venue} ${b.reussi ? 'reussi' : 'rate'}` },
    h('img', { class: 'resultat-fond', src: url(lieu(def.venue).fond), alt: '' }),
    h('div', { class: 'carte-menu', 'data-resultat': String(b.etoiles) },
      h('div', { class: 'carte-menu-titre', text: b.reussi ? 'Service terminé !' : 'Le bistrot a fermé…' }),
      h('div', { class: 'carte-menu-sous', text: `${lieu(def.venue).nom} · ${def.titre}` }),
      h('div', { class: 'resultat-etoiles' }, ...etoiles),
      h('div', { class: 'resultat-pieces' }, h('img', { src: url('sac'), alt: '' }), compteur),
      h('ul', { class: 'resultat-stats' },
        ligne('toque', 'Clients servis', String(b.servis)),
        ligne('pieces', 'Pourboires', String(b.pourboires)),
        ligne('eclair', 'Meilleur combo', `×${b.meilleurCombo}`),
        ligne('coeur_brise', 'Clients partis', String(b.perdus)),
        ligne('flamme', 'Coups de feu', String(route.coupsDeFeu))),
      b.reussi ? null : h('p', { class: 'conseil', text: 'Astuce : les améliorations de la boutique font gagner de précieuses secondes. Et tu gardes la moitié des pièces !' }),
      h('div', { class: 'resultat-actions' },
        bouton('Rejouer', 'btn-creme', () => app.aller({ ecran: 'jeu', niveau: b.niveauId }), { 'data-rejouer': '' }),
        bouton('Boutique', 'btn-moutarde', () => app.aller({ ecran: 'boutique', lieu: def.venue }), { 'data-boutique': '' }),
        suivantOuvert
          ? bouton('Suivant', 'btn-vert', () => app.aller({ ecran: 'jeu', niveau: suivant.id }), { 'data-suivant': '', 'data-focus-initial': '' })
          : bouton('Carte', 'btn-vert', () => app.aller({ ecran: 'carte', focus: suivant?.id ?? b.niveauId }), { 'data-carte': '', 'data-focus-initial': '' })),
    ),
  );

  audio.jouer(b.reussi ? 'victoire' : 'defaite');
  const minuteurs: number[] = [];
  etoiles.forEach((e, i) => {
    minuteurs.push(window.setTimeout(() => {
      e.classList.add('apparait');
      if (i < b.etoiles) audio.jouer('etoile');
    }, 500 + i * 380));
  });
  const debut = performance.now();
  let raf = 0;
  const compter = (t: number): void => {
    const r = Math.min(1, (t - debut) / 1400);
    compteur.textContent = String(Math.round(b.pieces * (1 - (1 - r) ** 3)));
    if (r < 1) raf = requestAnimationFrame(compter);
  };
  raf = requestAnimationFrame(compter);
  return { el, detruire: () => { cancelAnimationFrame(raf); minuteurs.forEach(clearTimeout); } };
}
