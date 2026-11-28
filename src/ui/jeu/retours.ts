import type { Evenement, Partie } from '../../core/sim/etat';
import { audio } from '../audio';
import { vibrer } from '../dom';
import type { Effets } from './fx';
import type { VueJeu } from './vue';

/** Sélecteur de l'élément désigné par une cible du moteur (`assiette:2`, `emplacement:grill:0`, `poste:grill`, `src_pain`…). */
export function selecteurCible(cible: string): string {
  if (cible.startsWith('assiette:')) return `[data-assiette="${cible.slice(9)}"]`;
  if (cible.startsWith('emplacement:')) return `[data-emplacement="${cible.slice(12)}"]`;
  if (cible.startsWith('poste:')) return `[data-poste="${cible.slice(6)}"]`;
  if (cible.startsWith('src_')) return `[data-source="${cible}"]`;
  return `[data-${cible.toLowerCase()}]`;
}

export interface ContexteRetours {
  readonly partie: Partie;
  readonly vue: VueJeu;
  readonly fx: Effets;
  readonly vibrations: () => boolean;
  readonly terminer: () => void;
}

/**
 * Traduit les événements du moteur en retours visuels, sonores et haptiques (« juice »).
 * Appelé avant le rendu de l'image : le DOM montre encore l'état d'avant l'action,
 * ce qui permet de faire s'envoler le plat servi depuis son assiette.
 */
export function creerRetours(ctx: ContexteRetours): (e: Evenement) => void {
  const { partie: p, vue, fx } = ctx;
  return (e) => {
    const vib = ctx.vibrations();
    switch (e.type) {
      case 'pose': {
        audio.jouer(e.cible.startsWith('poste:grill') || e.cible.startsWith('poste:barbecue') ? 'grille' : 'pose');
        break;
      }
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
        if (!s) break;
        fx.secouer(s, 'servi-anim');
        // Le plat (ou la boisson) file de l'assiette jusqu'à la bulle du client.
        const source = vue.element(selecteurCible(e.depuis));
        const visuel = source?.querySelector<HTMLElement>(e.depuis.startsWith('assiette:') ? '.assiette-plat .plat' : '.emp-objet .objet');
        if (source && visuel) {
          const de = vue.boite(visuel);
          const vers = vue.centre(s.querySelector('.bulle') ?? s);
          fx.envol(visuel, de, vers);
        }
        break;
      }
      case 'paye': {
        audio.jouer('piece', e.combo);
        const s = vue.siege(e.siege);
        if (s) {
          const c = vue.centre(s);
          fx.texte(c.x, c.y - 120, `+${e.prix + e.pourboire}`, 'gain');
          if (e.pourboire > 0) fx.texte(c.x, c.y - 80, `pourboire +${e.pourboire}`, 'pourboire');
          fx.pieces({ x: c.x, y: c.y - 60 }, vue.centre(vue.hudPieces), Math.min(8, 2 + Math.round(e.pourboire / 3)));
          // Le compteur « encaisse » quand les pièces y arrivent.
          const pastille = vue.hudPieces.parentElement;
          if (pastille) fx.plusTard(950, () => fx.secouer(pastille, 'encaisse'));
        }
        if (e.combo >= 2) fx.banniere(`COMBO ×${e.combo}`, 'combo');
        if (p.coupDeFeu <= 0) fx.secouer(vue.flammeEl, 'nourrie');
        if (vib) vibrer(15);
        break;
      }
      case 'colere': {
        audio.jouer('colere');
        const s = vue.siege(e.siege);
        if (s) { const c = vue.centre(s); fx.texte(c.x, c.y - 100, 'Grrr !', 'rate'); }
        // Le cœur qui vient d'être perdu se brise avant de grisailler.
        const coeur = vue.coeur(p.coeurs);
        if (coeur) fx.secouer(coeur, 'brise');
        fx.secouer(vue.el, 'tremble');
        if (vib) vibrer([40, 40, 60]);
        break;
      }
      case 'erreur': {
        audio.jouer('erreur');
        const el = vue.element(selecteurCible(e.cible));
        if (el) fx.secouer(el);
        break;
      }
      case 'poubelle': {
        audio.jouer('poubelle');
        const el = vue.element('[data-poubelle]');
        if (el) { fx.secouer(el, 'avale'); const c = vue.centre(el); fx.fumee(c.x, c.y - 30, 2); }
        break;
      }
      case 'flammePleine': audio.jouer('flamme'); fx.banniere('La flamme est prête !', 'flamme'); break;
      case 'coupDeFeu': audio.jouer('coupDeFeu'); fx.banniere('COUP DE FEU !', 'feu'); if (vib) vibrer(80); break;
      case 'arrivee': audio.jouer('arrivee'); break;
      case 'fin': ctx.terminer(); break;
    }
  };
}
