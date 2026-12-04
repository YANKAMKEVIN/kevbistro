import { lieu } from '../../core/content/lieux';
import { niveau as niveauDef } from '../../core/content/niveaux';
import { etoilesTotales, niveauConseille } from '../../core/save/progression';
import type { App, Ecran } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { h } from '../dom';
import { ardoise } from '../habillage/ardoise';
import { ligneCraie, traitCraie } from '../habillage/craie';
import { piqueNotes, ticket } from '../habillage/ticket';

/** Le verbe du Kevbistro : on ne « joue » pas, on passe en cuisine. */
export const VERBE = 'Passer en cuisine';

/** L'enseigne : une ardoise suspendue, le nom à la craie (Kev en moutarde), la toque posée sur le coin. */
export function enseigne(): HTMLElement {
  const nom = h('h1', { class: 'enseigne-nom', 'aria-label': 'Kevbistro' },
    h('span', { class: 'enseigne-kev', 'aria-hidden': 'true', text: 'Kev' }), h('span', { 'aria-hidden': 'true', text: 'bistro' }));
  const devise = h('p', { class: 'enseigne-devise' }, h('span', { text: 'le coup de feu' }));
  devise.append(traitCraie(1));
  return h('div', { class: 'enseigne' },
    h('i', { class: 'enseigne-ficelles', 'aria-hidden': 'true' }),
    ardoise({ class: 'enseigne-ardoise' }, nom, devise),
    h('img', { class: 'enseigne-toque', src: url('toque'), alt: '' }));
}

export function ecranTitre(app: App): Ecran {
  const s = app.sauvegarde;
  const nouveau = !s.tutorielVu;
  // Un seul ticket sur le pique-notes : il lance tout de suite le prochain service (sa fiche, puis la cuisine).
  const prochain = niveauDef(nouveau ? 'toit-1' : niveauConseille(s));
  const jouer = (): void => {
    audio.deverrouiller();
    audio.jouer('clic');
    app.aller({ ecran: 'jeu', niveau: prochain.id });
  };
  const boutonReglages = ligneCraie('Réglages', () => app.aller({ ecran: 'reglages', retour: { ecran: 'titre' } }),
    app.misDeCote ? { 'aria-label': 'Réglages : une sauvegarde a été mise de côté', 'data-alerte-recup': '' } : {});
  if (app.misDeCote) boutonReglages.classList.add('alerte');
  // Pastille « ! » : un vrai élément (le ::before du bouton sert à agrandir sa zone de toucher).
  if (app.misDeCote) boutonReglages.append(h('i', { class: 'badge-alerte', 'aria-hidden': 'true', text: '!' }));
  const commande = ticket(VERBE, jouer, { 'data-jouer': '', 'data-niveau-vise': prochain.id }, {
    classe: 'principal',
    detail: nouveau ? 'Premier service' : `${lieu(prochain.venue).nom} · Service ${prochain.numero}`,
    classeDetail: 'titre-prochain',
  });
  const el = h('div', { class: 'ecran-titre' },
    h('img', { class: 'titre-illustration', src: url('titre'), alt: 'Le chef Kev fait sauter un burger dans une gerbe de flammes' }),
    enseigne(),
    // La table : nappe vichy, le pique-notes et son ticket, puis l'ardoise du jour.
    h('div', { class: 'titre-table nappe' },
      piqueNotes(commande, 'titre-pique'),
      ardoise({ class: 'titre-ardoise' },
        nouveau ? null : h('p', { class: 'titre-stats' },
          h('span', {}, h('img', { src: url('etoile'), alt: 'Étoiles' }), String(etoilesTotales(s))),
          h('span', {}, h('img', { src: url('piece'), alt: 'Pièces' }), String(s.pieces))),
        h('nav', { class: 'titre-bas', 'aria-label': 'Menu' },
          nouveau ? null : ligneCraie('Carte', () => app.aller({ ecran: 'carte', focus: prochain.id }), { 'data-ouvrir-carte': '' }),
          nouveau ? null : ligneCraie('Boutique', () => app.aller({ ecran: 'boutique' })),
          boutonReglages),
        h('p', { class: 'credits', text: 'Un jeu original Kevin Creations' }))),
  );
  return { el };
}
