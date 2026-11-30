import { LIEUX } from '../../core/content/lieux';
import { CUISINES } from '../../core/content/cuisines';
import type { AmeliorationDef, VenueId } from '../../core/types';
import { acheter, ameliorationsDuLieu, lieuDebloque, prochainCout } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { url } from '../assets';
import { audio } from '../audio';
import { bouton, h } from '../dom';

function icone(a: AmeliorationDef): string {
  switch (a.effet.type) {
    case 'emplacements':
    case 'vitesse':
      return CUISINES[a.venue].postes.find((p) => p.id === (a.effet as { poste: string }).poste)?.sprite ?? 'toque';
    case 'assiettes': return 'assiette';
    case 'patience': return 'coeur';
    case 'brulure': return 'chrono';
  }
}

export function ecranBoutique(app: App, route: Route): Ecran {
  let onglet: VenueId = (route.ecran === 'boutique' && (route.lieu as VenueId)) || 'toit';
  const solde = h('span', { class: 'hud-valeur' });
  const liste = h('div', { class: 'boutique-liste' });
  const onglets = h('nav', { class: 'onglets' });

  const rendre = (): void => {
    const s = app.sauvegarde;
    solde.textContent = String(s.pieces);
    onglets.replaceChildren(...LIEUX.map((l) => {
      const b = h('button', { class: `onglet ${l.id === onglet ? 'actif' : ''}`, type: 'button', disabled: !lieuDebloque(s, l.id), 'data-onglet': l.id }, h('span', { text: l.nom }));
      b.style.setProperty('--couleur', l.couleur);
      b.addEventListener('click', () => { onglet = l.id; audio.jouer('clic'); rendre(); });
      return b;
    }));
    liste.replaceChildren(...ameliorationsDuLieu(onglet).map((a) => {
      const niveau = s.ameliorations[a.id] ?? 0;
      const cout = prochainCout(s, a.id);
      const action = cout === null
        ? h('div', { class: 'badge-max', text: 'MAX' })
        : bouton(String(cout), `btn-moutarde prix ${s.pieces < cout ? 'trop-cher' : ''}`, () => {
          const r = acheter(app.sauvegarde, a.id);
          if (r.ok) { app.sauver(r.sauvegarde); audio.jouer('achat'); rendre(); } else audio.jouer('erreur');
        }, { 'data-acheter': a.id });
      if (cout !== null) action.prepend(h('img', { src: url('piece'), alt: '' }));
      return h('article', { class: 'amelioration' },
        h('div', { class: 'amelioration-icone' }, h('img', { src: url(icone(a)), alt: '' })),
        h('div', { class: 'amelioration-texte' },
          h('b', { text: a.nom }), h('small', { text: a.description }),
          h('div', { class: 'pips' }, ...a.couts.map((_, k) => h('i', { class: k < niveau ? 'on' : '' })))),
        action);
    }));
  };

  const el = h('div', { class: 'ecran-boutique' },
    h('header', { class: 'barre-haut' },
      h('button', { class: 'btn-rond retour', type: 'button', 'aria-label': 'Retour', 'data-retour': '' }),
      h('h1', { text: 'Boutique' }),
      h('div', { class: 'pastille' }, h('img', { src: url('piece'), alt: '' }), solde)),
    h('p', { class: 'boutique-intro', text: 'Équipe tes cuisines : chaque amélioration reste acquise pour tous les services du lieu.' }),
    onglets,
    liste,
    h('div', { class: 'boutique-pied' }, bouton('Retour à la carte', 'btn-vert', () => app.aller({ ecran: 'carte' }), { 'data-carte': '' })));
  el.querySelector('.retour')?.addEventListener('click', () => app.aller({ ecran: 'carte' }));
  rendre();
  return { el };
}
