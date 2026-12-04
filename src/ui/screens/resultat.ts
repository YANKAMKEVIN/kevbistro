import { niveau as niveauDef, niveauSuivant } from '../../core/content/niveaux';
import { lieu } from '../../core/content/lieux';
import { phrasePerformance, prochaineRecompense, raisonEchec, titreBilan } from '../../core/praise/praise';
import { niveauDebloque } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { h } from '../dom';
import { ardoise, ligneCarte } from '../habillage/ardoise';
import { ligneCraie } from '../habillage/craie';
import { piqueNotes, ticket } from '../habillage/ticket';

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
  const ligne = (icone: string, texte: string, valeur: string): HTMLElement => ligneCarte(texte, valeur, url(icone));
  const rangPieces = b.reussi ? 5 : 2;

  const allerCarte = (): void => app.aller({ ecran: 'carte', focus: suivant?.id ?? b.niveauId });
  const rejouer = (): void => app.aller({ ecran: 'jeu', niveau: b.niveauId });
  const principal = { 'data-focus-initial': '' };
  // Un seul bouton d'action : la suite après une réussite, la relance en un toucher après un échec.
  const action = !b.reussi
    ? ticket('Refaire le service', rejouer, { 'data-rejouer': '', ...principal }, { classe: 'principal', detail: `${lieu(def.venue).nom} · Service ${def.numero}` })
    : suivant && suivantOuvert
      ? ticket('Service suivant', () => app.aller({ ecran: 'jeu', niveau: suivant.id }), { 'data-suivant': '', ...principal }, { classe: 'principal', detail: `${lieu(suivant.venue).nom} · Service ${suivant.numero}` })
      : ticket('Voir la carte', allerCarte, { 'data-carte': '', ...principal }, { classe: 'principal' });
  const discrets = h('div', { class: 'resultat-discrets' },
    b.reussi ? ligneCraie('Rejouer', rejouer, { 'data-rejouer': '' }) : null,
    b.reussi ? null : ligneCraie('Carte', allerCarte, { 'data-carte': '' }),
    ligneCraie('Boutique', () => app.aller({ ecran: 'boutique', lieu: def.venue }), { 'data-boutique': '' }));

  // L'addition : un long ticket de caisse planté sur le pique-notes, posé sur la nappe.
  const addition = h('div', { class: 'addition papier', 'data-resultat': String(b.etoiles) },
      enFile(h('h1', { class: 'addition-titre', 'data-titre-bilan': '', text: titreBilan(app.sauvegarde.stats.parties, b) }), 0),
      h('div', { class: 'addition-sous', text: `${lieu(def.venue).nom} · ${def.titre}` }),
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
      enFile(h('p', { class: `resultat-prochain${b.reussi ? '' : ' conseil'}`, 'data-prochain': '', text: prochaineRecompense(b, def, app.sauvegarde) }), b.reussi ? 6 : 3));
  const el = h('div', { class: `ecran-resultat nappe lieu-${def.venue} ${b.reussi ? 'reussi' : 'rate'}` },
    piqueNotes(addition, 'addition-pique'),
    ardoise({ class: 'resultat-actions' }, action, discrets));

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
