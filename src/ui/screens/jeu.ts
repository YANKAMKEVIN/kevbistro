import { item } from '../../core/content/items';
import { lieu } from '../../core/content/lieux';
import { niveau as niveauDef } from '../../core/content/niveaux';
import { prochaineAction } from '../../core/bot/bot';
import type { Action } from '../../core/sim/actions';
import { appliquer } from '../../core/sim/actions';
import type { Partie } from '../../core/sim/etat';
import { consommerEvenements, creerPartie } from '../../core/sim/etat';
import { platDef } from '../../core/sim/regles';
import { bilan } from '../../core/sim/score';
import { avancer } from '../../core/sim/tick';
import { guideUtile } from '../../core/guide/guide';
import { enregistrerBilan, marquerGuide } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { audio } from '../audio';
import { auToucher, h } from '../dom';
import { ardoise, titreArdoise } from '../habillage/ardoise';
import { ligneCraie } from '../habillage/craie';
import { piqueNotes, ticket } from '../habillage/ticket';
import { Effets } from '../jeu/fx';
import { creerRetours } from '../jeu/retours';
import { Tutoriel } from '../jeu/tutoriel';
import { VueJeu } from '../jeu/vue';
import { modaleOuverte, ouvrirModale } from '../modale';
import { enModeClavier } from '../modeClavier';
import { composerPlat, imageObjet } from '../plat';

const PAS = 1 / 60;

export interface ControleurJeu {
  partie: Partie;
  enCours: () => boolean;
  selecteur: (a: Action) => string;
  demarrer: () => void;
}

export let controleurActif: ControleurJeu | null = null;

export function selecteurAction(a: Action): string {
  switch (a.type) {
    case 'source': return `[data-source="${a.id}"]`;
    case 'emplacement': return `[data-emplacement="${a.poste}:${a.index}"]`;
    case 'assiette': return `[data-assiette="${a.index}"]`;
    case 'poubelle': return '[data-poubelle]';
    case 'coupDeFeu': return '[data-coupdefeu]';
  }
}

export function ecranJeu(app: App, route: Route): Ecran {
  if (route.ecran !== 'jeu') throw new Error('Route invalide');
  const def = niveauDef(route.niveau);
  const l = lieu(def.venue);
  const p = creerPartie(def, app.sauvegarde.ameliorations);
  const vue = new VueJeu(p);
  const fx = new Effets(vue.fx);
  // Premier service d'un nouveau joueur : guidé par la main fantôme, jusqu'au premier client servi.
  const tuto = guideUtile(def.tutoriel === true, app.sauvegarde.guideFait) ? new Tutoriel(vue.el, selecteurAction) : null;
  let guideRetenu = false;
  const demo = new URLSearchParams(location.search).has('demo');
  let demarre = false;
  let enPause = false;
  let fini = false;
  let raf = 0;
  let precedent = 0;
  let accumulateur = 0;
  let attenteDemo = 0;

  const jouer = (a: Action): void => {
    if (!demarre || enPause || fini) return;
    audio.deverrouiller();
    appliquer(p, a);
  };

  // Entrées : chaque zone interactive déclenche une action du moteur.
  vue.el.querySelectorAll<HTMLElement>('[data-source]').forEach((el) => auToucher(el, () => jouer({ type: 'source', id: el.dataset['source'] ?? '' })));
  vue.el.querySelectorAll<HTMLElement>('[data-emplacement]').forEach((el) => auToucher(el, () => {
    const [poste, i] = (el.dataset['emplacement'] ?? '').split(':');
    jouer({ type: 'emplacement', poste: poste ?? '', index: Number(i) });
  }));
  vue.el.querySelectorAll<HTMLElement>('[data-assiette]').forEach((el) => auToucher(el, () => jouer({ type: 'assiette', index: Number(el.dataset['assiette']) })));
  const poubelle = vue.element('[data-poubelle]');
  if (poubelle) auToucher(poubelle, () => jouer({ type: 'poubelle' }));
  const feu = vue.element('[data-coupdefeu]');
  if (feu) auToucher(feu, () => jouer({ type: 'coupDeFeu' }));
  vue.boutonPause.addEventListener('click', () => pause());

  const surEvenement = creerRetours({ partie: p, vue, fx, vibrations: () => app.sauvegarde.reglages.vibrations, terminer: () => terminer() });

  let premiereImage = true;
  const boucle = (t: number): void => {
    raf = requestAnimationFrame(boucle);
    const dt = Math.min(0.1, (t - (precedent || t)) / 1000);
    precedent = t;
    const actif = demarre && !enPause;
    if (actif && !fini) {
      accumulateur += dt * app.vitesse;
      while (accumulateur >= PAS && !p.fin) {
        if (demo) {
          attenteDemo -= PAS;
          const a = attenteDemo <= 0 ? prochaineAction(p) : null;
          if (a) { appliquer(p, a); attenteDemo = 0.5; }
        }
        avancer(p, PAS);
        accumulateur -= PAS;
      }
      if (tuto) {
        tuto.mettreAJour(p);
        // Premier client servi : c'est retenu tout de suite (même si le joueur quitte avant la fin du service).
        if (!guideRetenu && tuto.gesteAcquis) {
          guideRetenu = true;
          app.sauver(marquerGuide(app.sauvegarde));
        }
      }
      audio.intensite(p.coupDeFeu > 0);
    }
    const nbEvenements = consommerEvenements(p, surEvenement);
    // En pause ou avant le départ, l'état est figé : on ne redessine que s'il s'est passé quelque chose.
    if (actif || nbEvenements > 0 || premiereImage) vue.rendre(dt);
    premiereImage = false;
  };

  const demarrer = (): void => {
    if (demarre) return;
    demarre = true;
    audio.deverrouiller();
    audio.lancerMusique(def.venue, l.tempo);
  };

  const pause = (): void => {
    if (fini || !demarre) return;
    enPause = true;
    audio.jouer('clic');
    const reprendre = (): void => { m.fermer(); enPause = false; };
    // L'ardoise de pause : le ticket du service attend sur le pique-notes.
    const m = ouvrirModale(vue.el, ardoise({ class: 'menu-pause' },
      titreArdoise('h2', 'Pause'),
      h('p', { class: 'ardoise-sur-titre', text: 'Le service attend' }),
      piqueNotes(ticket('Reprendre', reprendre, { 'data-reprendre': '' }, { classe: 'principal', detail: `${l.nom} · Service ${def.numero}` })),
      h('div', { class: 'pause-lignes' },
        ligneCraie('Recommencer', () => { m.fermer(); app.aller({ ecran: 'jeu', niveau: def.id }); }),
        ligneCraie('Quitter le service', () => { m.fermer(); app.aller({ ecran: 'carte', focus: def.id }); })),
    ), '', { echap: reprendre });
  };

  // Clavier : Échap ou P mettent le service en pause (Échap dans la pause reprend : voir la modale).
  const surTouche = (ev: KeyboardEvent): void => {
    if (ev.repeat || modaleOuverte() || !demarre || enPause || fini) return;
    if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') {
      ev.preventDefault();
      pause();
    }
  };
  document.addEventListener('keydown', surTouche);

  const terminer = (): void => {
    if (fini) return;
    fini = true;
    audio.intensite(false);
    const b = bilan(p);
    app.sauver(enregistrerBilan(app.sauvegarde, b, p.coupsDeFeu));
    fx.banniere(b.reussi ? 'Service terminé !' : 'Le bistrot ferme…', b.reussi ? 'fin' : 'echec');
    window.setTimeout(() => app.aller({ ecran: 'resultat', bilan: b, coupsDeFeu: p.coupsDeFeu }), 1500);
  };

  // Fiche de présentation du niveau (recettes au menu).
  const recettes = h('div', { class: 'intro-recettes' },
    ...def.plats.map(({ id }) => {
      const pl = platDef(p.cuisine, id);
      return h('div', { class: 'recette' }, composerPlat(p.cuisine, pl.base, pl.garnitures, true), h('b', { text: pl.nom }),
        h('small', { text: [pl.base, ...pl.garnitures].map((g) => item(g).nom).join(' + ') }));
    }),
    ...def.accompagnements.map((a) => h('div', { class: 'recette petite' }, imageObjet(a), h('b', { text: item(a).nom }))),
  );
  // L'ardoise du jour : le menu du service écrit à la craie, puis le ticket qui ouvre le service.
  // (En paysage, l'en-tête et le ticket passent à gauche, le menu à droite : voir .paysage .intro-niveau.)
  const intro = ouvrirModale(vue.el, ardoise({ class: 'intro-niveau' },
    h('div', { class: 'intro-entete' },
      h('div', { class: 'ardoise-sur-titre intro-lieu', text: `${l.nom} · Service ${def.numero}` }),
      titreArdoise('h2', def.titre),
      h('p', { class: 'intro-texte', text: def.intro })),
    h('div', { class: 'intro-menu' },
      h('div', { class: 'ardoise-sur-titre', text: 'À l’ardoise ce soir' }),
      recettes,
      h('div', { class: 'intro-objectifs' }, ...def.etoiles.map((s, i) => h('span', {}, h('i', { class: `etoiles-mini e${i + 1}` }), String(s))))),
    piqueNotes(ticket('Ouvrir le service', () => {
      intro.fermer();
      demarrer();
      // Au clavier, la main se pose sur la première cagette (le tutoriel commence par là).
      if (enModeClavier()) vue.element('[data-source]')?.focus({ preventScroll: true });
    }, { 'data-commencer': '' }, { classe: 'principal' }), 'intro-pique'),
  ), 'intro');

  raf = requestAnimationFrame(boucle);
  controleurActif = { partie: p, enCours: () => demarre && !fini, selecteur: selecteurAction, demarrer: () => { intro.fermer(); demarrer(); } };
  const surVisibilite = (): void => { if (document.hidden && demarre && !enPause && !fini) pause(); };
  document.addEventListener('visibilitychange', surVisibilite);

  return {
    el: vue.el,
    detruire: () => {
      cancelAnimationFrame(raf);
      audio.arreterMusique();
      document.removeEventListener('visibilitychange', surVisibilite);
      document.removeEventListener('keydown', surTouche);
      if (controleurActif?.partie === p) controleurActif = null;
    },
  };
}
