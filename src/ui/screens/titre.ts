import { lieu } from '../../core/content/lieux';
import { niveau as niveauDef } from '../../core/content/niveaux';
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
  // Un seul gros bouton : il lance tout de suite le prochain service (sa fiche, puis la cuisine).
  const prochain = niveauDef(nouveau ? 'toit-1' : niveauConseille(s));
  const jouer = (): void => {
    audio.deverrouiller();
    audio.jouer('clic');
    app.aller({ ecran: 'jeu', niveau: prochain.id });
  };
  const discret = (texte: string, fn: () => void, attrs: Record<string, string> = {}): HTMLButtonElement => bouton(texte, 'btn-creme petit', fn, attrs);
  const boutonReglages = discret('Réglages', () => app.aller({ ecran: 'reglages', retour: { ecran: 'titre' } }),
    app.misDeCote ? { 'aria-label': 'Réglages : une sauvegarde a été mise de côté', 'data-alerte-recup': '' } : {});
  if (app.misDeCote) boutonReglages.classList.add('alerte');
  // Pastille « ! » : un vrai élément (le ::before du bouton sert à agrandir sa zone de toucher).
  if (app.misDeCote) boutonReglages.append(h('i', { class: 'badge-alerte', 'aria-hidden': 'true', text: '!' }));
  const el = h('div', { class: 'ecran-titre' },
    h('img', { class: 'titre-illustration', src: url('titre'), alt: 'Le chef Kev fait sauter un burger dans une gerbe de flammes' }),
    h('div', { class: 'titre-degrade' }),
    logo(),
    h('div', { class: 'titre-actions' },
      nouveau ? null : h('div', { class: 'titre-stats' },
        h('span', {}, h('img', { src: url('etoile'), alt: 'Étoiles' }), String(etoilesTotales(s))),
        h('span', {}, h('img', { src: url('piece'), alt: 'Pièces' }), String(s.pieces))),
      bouton(nouveau ? 'Ouvrir le bistrot' : 'Reprendre', 'btn-rouge gros principal pulse', jouer, { 'data-jouer': '', 'data-niveau-vise': prochain.id }),
      nouveau ? null : h('p', { class: 'titre-prochain', text: `${lieu(prochain.venue).nom} · Service ${prochain.numero}` }),
      h('div', { class: 'titre-bas' },
        nouveau ? null : discret('Carte', () => app.aller({ ecran: 'carte', focus: prochain.id }), { 'data-ouvrir-carte': '' }),
        nouveau ? null : discret('Boutique', () => app.aller({ ecran: 'boutique' })),
        boutonReglages)),
    h('p', { class: 'credits', text: 'Un jeu original Kevin Creations' }),
  );
  return { el };
}
