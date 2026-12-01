import { niveau as niveauDef, niveauSuivant } from '../../core/content/niveaux';
import { lieu } from '../../core/content/lieux';
import { phrasePerformance, prochaineRecompense, raisonEchec, titreBilan } from '../../core/praise/praise';
import { niveauDebloque } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { bouton, h } from '../dom';

/** Écart entre deux éléments du bilan, qui arrivent en file (le même que `--i * .3s` dans le CSS). */
const PAS_FILE = 300;

const mouvementReduit = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function ecranResultat(app: App, route: Route): Ecran {
  if (route.ecran !== 'resultat') throw new Error('Route invalide');
  const b = route.bilan;
  const def = niveauDef(b.niveauId);
  const suivant = niveauSuivant(b.niveauId);
  const suivantOuvert = suivant && niveauDebloque(app.sauvegarde, suivant.id);
  const raison = raisonEchec(b);
  const pas = mouvementReduit() ? 0 : PAS_FILE;
  /** Marque un élément de la file : il entre à son tour, `rang` × 300 ms après l'ouverture. */
  const enFile = <T extends HTMLElement>(el: T, rang: number): T => {
    el.classList.add('en-file');
    el.style.setProperty('--i', String(rang));
    return el;
  };
  const compteur = h('span', { class: 'resultat-pieces-valeur', text: '0' });
  const etoiles = [1, 2, 3].map((k) => enFile(h('img', { class: `grande-etoile e${k}`, src: url(k <= b.etoiles ? 'etoile' : 'etoile_vide'), alt: '' }), k));
  const ligne = (icone: string, texte: string, valeur: string): HTMLElement =>
    h('li', {}, h('img', { src: url(icone), alt: '' }), h('span', { text: texte }), h('b', { text: valeur }));
  const rangPieces = b.reussi ? 5 : 2;

  const allerCarte = (): void => app.aller({ ecran: 'carte', focus: suivant?.id ?? b.niveauId });
  const rejouer = (): void => app.aller({ ecran: 'jeu', niveau: b.niveauId });
  const principal = { 'data-focus-initial': '' };
  // Un seul bouton d'action : la suite après une réussite, la relance en un toucher après un échec.
  const action = !b.reussi
    ? bouton('Rejouer', 'btn-rouge principal', rejouer, { 'data-rejouer': '', ...principal })
    : suivant && suivantOuvert
      ? bouton('Suivant', 'btn-rouge principal', () => app.aller({ ecran: 'jeu', niveau: suivant.id }), { 'data-suivant': '', ...principal })
      : bouton('Carte', 'btn-rouge principal', allerCarte, { 'data-carte': '', ...principal });
  const discrets = h('div', { class: 'resultat-discrets' },
    b.reussi ? bouton('Rejouer', 'btn-creme petit', rejouer, { 'data-rejouer': '' }) : null,
    b.reussi ? null : bouton('Carte', 'btn-creme petit', allerCarte, { 'data-carte': '' }),
    bouton('Boutique', 'btn-creme petit', () => app.aller({ ecran: 'boutique', lieu: def.venue }), { 'data-boutique': '' }));

  const el = h('div', { class: `ecran-resultat lieu-${def.venue} ${b.reussi ? 'reussi' : 'rate'}` },
    h('img', { class: 'resultat-fond', src: url(lieu(def.venue).fond), alt: '' }),
    h('div', { class: 'carte-menu', 'data-resultat': String(b.etoiles) },
      enFile(h('div', { class: 'carte-menu-titre', 'data-titre-bilan': '', text: titreBilan(app.sauvegarde.stats.parties, b) }), 0),
      h('div', { class: 'carte-menu-sous', text: `${lieu(def.venue).nom} · ${def.titre}` }),
      b.reussi ? h('div', { class: 'resultat-etoiles', role: 'img', 'aria-label': `${b.etoiles} étoile${b.etoiles > 1 ? 's' : ''} sur 3` }, ...etoiles) : null,
      enFile(h('p', { class: 'resultat-phrase', 'data-phrase': '' },
        raison ? h('img', { src: url(raison === 'ferme' ? 'coeur_brise' : 'pieces'), alt: '' }) : null,
        h('span', { text: phrasePerformance(b, def) })), b.reussi ? 4 : 1),
      enFile(h('div', { class: 'resultat-pieces' }, h('img', { src: url('sac'), alt: 'Pièces gagnées' }), compteur), rangPieces),
      b.reussi ? enFile(h('ul', { class: 'resultat-stats' },
        ligne('toque', 'Clients servis', String(b.servis)),
        ligne('pieces', 'Pourboires', String(b.pourboires)),
        ligne('eclair', 'Meilleur combo', `×${b.meilleurCombo}`),
        ligne('coeur_brise', 'Clients partis', String(b.perdus)),
        ligne('flamme', 'Coups de feu', String(route.coupsDeFeu))), 5) : null,
      // La prochaine récompense arrive en dernier.
      enFile(h('p', { class: `resultat-prochain${b.reussi ? '' : ' conseil'}`, 'data-prochain': '', text: prochaineRecompense(b, def, app.sauvegarde) }), b.reussi ? 6 : 3),
      h('div', { class: 'resultat-actions' }, action, discrets),
    ),
  );

  audio.jouer(b.reussi ? 'victoire' : 'defaite');
  const minuteurs: number[] = [];
  if (b.reussi) {
    for (let k = 0; k < b.etoiles; k++) minuteurs.push(window.setTimeout(() => audio.jouer('etoile'), (k + 1) * pas));
  }
  // Le compteur défile quand le sac de pièces entre à son tour.
  const gain = b.reussi ? b.pieces : Math.floor(b.pieces / 2);
  let raf = 0;
  minuteurs.push(window.setTimeout(() => {
    const debut = performance.now();
    const compter = (t: number): void => {
      const r = pas === 0 ? 1 : Math.min(1, Math.max(0, (t - debut) / 1000));
      compteur.textContent = String(Math.round(gain * (1 - (1 - r) ** 3)));
      if (r < 1) raf = requestAnimationFrame(compter);
    };
    raf = requestAnimationFrame(compter);
  }, rangPieces * pas));
  return { el, detruire: () => { cancelAnimationFrame(raf); minuteurs.forEach(clearTimeout); } };
}
