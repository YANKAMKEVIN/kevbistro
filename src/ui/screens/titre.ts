import { etoilesTotales, niveauConseille } from '../../core/save/progression';
import type { App, Ecran } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { bouton, h } from '../dom';

export function logo(): HTMLElement {
  return h('div', { class: 'logo' },
    h('div', { class: 'logo-toque' }, h('img', { src: url('toque'), alt: '' })),
    h('div', { class: 'logo-mot' }, h('span', { class: 'logo-kev', text: 'KEV' }), h('span', { class: 'logo-bistro', text: 'BISTRO' })),
    h('div', { class: 'logo-ruban' }, h('span', { text: 'le coup de feu' })));
}

export function ecranTitre(app: App): Ecran {
  const s = app.sauvegarde;
  const nouveau = !s.tutorielVu;
  const jouer = (): void => {
    audio.deverrouiller();
    audio.jouer('clic');
    if (nouveau) app.aller({ ecran: 'jeu', niveau: 'toit-1' });
    else app.aller({ ecran: 'carte', focus: niveauConseille(s) });
  };
  const boutonReglages = bouton('Réglages', `btn-creme petit${app.misDeCote ? ' alerte' : ''}`, () => app.aller({ ecran: 'reglages', retour: { ecran: 'titre' } }),
    app.misDeCote ? { 'aria-label': 'Réglages : une sauvegarde a été mise de côté', 'data-alerte-recup': '' } : {});
  // Pastille « ! » : un vrai élément (le ::before du bouton sert à agrandir sa zone de toucher).
  if (app.misDeCote) boutonReglages.append(h('i', { class: 'badge-alerte', 'aria-hidden': 'true', text: '!' }));
  const el = h('div', { class: 'ecran-titre' },
    h('img', { class: 'titre-illustration', src: url('titre'), alt: 'Le chef Kev fait sauter un burger dans une gerbe de flammes' }),
    h('div', { class: 'titre-degrade' }),
    logo(),
    h('div', { class: 'titre-actions' },
      bouton(nouveau ? 'Ouvrir le bistrot' : 'Continuer', 'btn-rouge gros pulse', jouer, { 'data-jouer': '' }),
      nouveau ? null : h('div', { class: 'titre-stats' },
        h('span', {}, h('img', { src: url('etoile'), alt: '' }), String(etoilesTotales(s))),
        h('span', {}, h('img', { src: url('piece'), alt: '' }), String(s.pieces))),
      h('div', { class: 'titre-bas' },
        boutonReglages,
        nouveau ? null : bouton('Boutique', 'btn-creme petit', () => app.aller({ ecran: 'boutique' })))),
    h('p', { class: 'credits', text: 'Un jeu original Kevin Creations' }),
  );
  return { el };
}
