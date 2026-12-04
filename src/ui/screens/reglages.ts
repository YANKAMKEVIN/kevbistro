import { sauvegardeNeuve } from '../../core/save/sauvegarde';
import type { Reglages } from '../../core/save/sauvegarde';
import type { App, Ecran, Route } from '../app';
import { audio } from '../audio';
import { h } from '../dom';
import { ardoise, ligneCarte, titreArdoise } from '../habillage/ardoise';
import { ligneCraie } from '../habillage/craie';
import { encartRecuperation } from './recuperation';
import { encartTransfert } from './transfert';

export function ecranReglages(app: App, route: Route): Ecran {
  const retour: Route = route.ecran === 'reglages' ? route.retour : { ecran: 'titre' };
  const interrupteur = (cle: keyof Reglages, texte: string): HTMLElement => {
    const b = h('button', { class: `interrupteur ${app.sauvegarde.reglages[cle] ? 'on' : ''}`, type: 'button', role: 'switch', 'aria-checked': String(app.sauvegarde.reglages[cle]), 'data-reglage': cle }, h('i'));
    b.addEventListener('click', () => {
      const s = app.sauvegarde;
      const v = !s.reglages[cle];
      app.sauver({ ...s, reglages: { ...s.reglages, [cle]: v } });
      b.classList.toggle('on', v);
      b.setAttribute('aria-checked', String(v));
      audio.deverrouiller();
      audio.jouer('clic');
    });
    return h('label', { class: 'reglage' }, h('span', { text: texte }), b);
  };
  const st = app.sauvegarde.stats;
  const el = h('div', { class: 'ecran-reglages nappe' },
    ardoise({ class: 'panneau-reglages' },
      titreArdoise('h1', 'Réglages'),
      encartRecuperation(app, () => app.aller({ ecran: 'reglages', retour })),
      interrupteur('musique', 'Musique'),
      interrupteur('sons', 'Bruitages'),
      interrupteur('vibrations', 'Vibrations'),
      encartTransfert(app, () => app.aller({ ecran: 'reglages', retour })),
      h('ul', { class: 'resultat-stats' },
        ligneCarte('Clients servis', String(st.clientsServis)),
        ligneCarte('Pièces gagnées', String(st.piecesGagnees)),
        ligneCarte('Services joués', String(st.parties))),
      h('div', { class: 'reglages-pied' }, ligneCraie('Retour', () => app.aller(retour), { 'data-retour': '' }), ligneCraie('Effacer la partie', () => {
        if (window.confirm('Effacer toute la progression du Kevbistro ?')) {
          app.sauver(sauvegardeNeuve());
          app.aller({ ecran: 'titre' });
        }
      }, {}, 'petit danger')),
      h('p', { class: 'credits', text: 'Kevbistro · jeu original. Illustrations générées pour le projet, musique et sons synthétisés en direct.' })));
  return { el };
}
