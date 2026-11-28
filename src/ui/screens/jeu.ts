import { item } from '../../core/content/items';
import { lieu } from '../../core/content/lieux';
import { niveau as niveauDef } from '../../core/content/niveaux';
import { prochaineAction } from '../../core/bot/bot';
import type { Action } from '../../core/sim/actions';
import { appliquer } from '../../core/sim/actions';
import type { Evenement, Partie } from '../../core/sim/etat';
import { consommerEvenements, creerPartie } from '../../core/sim/etat';
import { platDef } from '../../core/sim/regles';
import { bilan } from '../../core/sim/score';
import { avancer } from '../../core/sim/tick';
import { enregistrerBilan } from '../../core/save/progression';
import type { App, Ecran, Route } from '../app';
import { audio } from '../audio';
import { auToucher, bouton, h, vibrer } from '../dom';
import { Effets } from '../jeu/fx';
import { Tutoriel } from '../jeu/tutoriel';
import { VueJeu } from '../jeu/vue';
import { ouvrirModale } from '../modale';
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
  const tuto = def.tutoriel ? new Tutoriel(vue.el) : null;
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

  const surEvenement = (e: Evenement): void => {
    const vib = app.sauvegarde.reglages.vibrations;
    switch (e.type) {
      case 'pose': audio.jouer(e.cible.startsWith('poste:grill') || e.cible.startsWith('poste:barbecue') ? 'grille' : 'pose'); break;
      case 'cuit': {
        audio.jouer('cuit');
        const el = vue.element(`[data-emplacement="${e.poste}:${e.index}"]`);
        if (el) { const c = vue.centre(el); fx.etincelles(c.x, c.y, '#FFE27A', 8); }
        break;
      }
      case 'brule': {
        audio.jouer('brule');
        const el = vue.element(`[data-emplacement="${e.poste}:${e.index}"]`);
        if (el) { const c = vue.centre(el); fx.fumee(c.x, c.y - 20); fx.texte(c.x, c.y - 40, 'Brûlé !', 'rate'); }
        break;
      }
      case 'servi': {
        audio.jouer('servi');
        const s = vue.siege(e.siege);
        if (s) fx.secouer(s, 'servi-anim');
        break;
      }
      case 'paye': {
        audio.jouer('piece');
        const s = vue.siege(e.siege);
        if (s) {
          const c = vue.centre(s);
          fx.texte(c.x, c.y - 120, `+${e.prix + e.pourboire}`, 'gain');
          if (e.pourboire > 0) fx.texte(c.x, c.y - 80, `pourboire +${e.pourboire}`, 'pourboire');
          fx.pieces({ x: c.x, y: c.y - 60 }, vue.centre(vue.hudPieces), Math.min(8, 2 + Math.round(e.pourboire / 3)));
        }
        if (e.combo >= 2) fx.banniere(`COMBO ×${e.combo}`, 'combo');
        if (vib) vibrer(15);
        break;
      }
      case 'colere': {
        audio.jouer('colere');
        const s = vue.siege(e.siege);
        if (s) { const c = vue.centre(s); fx.texte(c.x, c.y - 100, 'Grrr !', 'rate'); }
        fx.secouer(vue.el, 'tremble');
        if (vib) vibrer([40, 40, 60]);
        break;
      }
      case 'erreur': {
        audio.jouer('erreur');
        const el = vue.element(e.cible.startsWith('poste:') ? `[data-poste="${e.cible.slice(6)}"]` : e.cible.startsWith('emplacement:') ? `[data-emplacement="${e.cible.slice(12)}"]` : e.cible.startsWith('src_') ? `[data-source="${e.cible}"]` : `[data-${e.cible.toLowerCase()}]`);
        if (el) fx.secouer(el);
        break;
      }
      case 'poubelle': audio.jouer('poubelle'); break;
      case 'flammePleine': audio.jouer('flamme'); fx.banniere('La flamme est prête !', 'flamme'); break;
      case 'coupDeFeu': audio.jouer('coupDeFeu'); fx.banniere('COUP DE FEU !', 'feu'); if (vib) vibrer(80); break;
      case 'arrivee': audio.jouer('arrivee'); break;
      case 'fin': terminer(); break;
    }
  };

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
      tuto?.mettreAJour(p);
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
    const m = ouvrirModale(vue.el, h('div', { class: 'menu-pause' },
      h('h2', { text: 'Pause' }),
      bouton('Reprendre', 'btn-vert', () => { m.fermer(); enPause = false; }),
      bouton('Recommencer', 'btn-creme', () => { m.fermer(); app.aller({ ecran: 'jeu', niveau: def.id }); }),
      bouton('Quitter le service', 'btn-creme', () => { m.fermer(); app.aller({ ecran: 'carte', focus: def.id }); }),
    ));
  };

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
  const intro = ouvrirModale(vue.el, h('div', { class: 'intro-niveau' },
    h('div', { class: 'intro-lieu', text: `${l.nom} · Service ${def.numero}` }),
    h('h2', { text: def.titre }),
    h('p', { text: def.intro }),
    recettes,
    h('div', { class: 'intro-objectifs' }, ...def.etoiles.map((s, i) => h('span', {}, h('i', { class: `etoiles-mini e${i + 1}` }), String(s)))),
    bouton('C’est parti !', 'btn-rouge gros', () => { intro.fermer(); demarrer(); }, { 'data-commencer': '' }),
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
      if (controleurActif?.partie === p) controleurActif = null;
    },
  };
}
