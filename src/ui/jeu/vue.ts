import { client as clientDef } from '../../core/content/clients';
import { item } from '../../core/content/items';
import { lieu } from '../../core/content/lieux';
import type { Assiette, ClientEtat, Partie } from '../../core/sim/etat';
import { COEURS } from '../../core/sim/etat';
import type { Progression } from '../../core/sim/regles';
import { etatEmplacement, objetsUtiles, platDef, produitEmplacement, progression } from '../../core/sim/regles';
import { url } from '../assets';
import { Cache, h } from '../dom';
import { composerPlat, imageObjet } from '../plat';
import { souche } from '../habillage/ticket';

interface RefSiege {
  racine: HTMLElement;
  uid: number;
  jauge: HTMLElement | null;
  coches: HTMLElement[];
}

interface RefEmplacement {
  racine: HTMLElement;
  objet: HTMLElement;
  produit: string | null;
  etat: string;
}

interface RefAssiette {
  racine: HTMLElement;
  zone: HTMLElement;
  /** Dernier état dessiné : base, tableau de garnitures (identité) et sa longueur. */
  base: string | null;
  garnitures: readonly string[] | null;
  n: number;
}

/** Construit et met à jour la vue d'une partie. Aucune logique de jeu ici. */
export class VueJeu {
  readonly el: HTMLElement;
  readonly fx: HTMLElement;
  readonly hudPieces: HTMLElement;
  readonly boutonPause: HTMLButtonElement;
  private readonly cache = new Cache();
  private readonly sieges: RefSiege[] = [];
  private readonly assiettes: RefAssiette[] = [];
  /** Références des emplacements, alignées sur p.postes (undefined : poste masqué à ce niveau). */
  private readonly emplacements: (RefEmplacement | undefined)[][] = [];
  private readonly pr: Progression = { cuisson: 0, brulure: 0 };
  private readonly restants: HTMLElement;
  private readonly coeurs: HTMLElement[] = [];
  private readonly flamme: HTMLElement;
  private readonly flammeTexte: HTMLElement;
  private readonly combo: HTMLElement;
  private piecesAffichees = 0;

  constructor(private readonly p: Partie) {
    const l = lieu(p.venue);
    this.fx = h('div', { class: 'fx' });
    this.combo = h('span', { class: 'combo-valeur', text: '×0' });
    this.hudPieces = h('span', { class: 'hud-valeur', text: '0' });
    this.restants = h('span', { class: 'hud-valeur' });
    this.boutonPause = h('button', { class: 'btn-ardoisine pause', type: 'button', 'aria-label': 'Pause' }, h('i'), h('i'));
    for (let i = 0; i < COEURS; i++) this.coeurs.push(h('img', { class: 'coeur', src: url('coeur'), alt: '' }));
    this.flamme = h('div', { class: 'coupdefeu', 'data-coupdefeu': '', role: 'button', tabindex: '0', 'aria-label': 'Coup de feu' },
      h('div', { class: 'coupdefeu-jauge' }), h('img', { src: url('flamme'), alt: '' }));
    this.flammeTexte = h('span', { class: 'coupdefeu-texte', text: 'Coup de feu' });
    this.flamme.append(this.flammeTexte);

    const hud = h('header', { class: 'hud' },
      // La réglette du passe : les compteurs y pendent comme des souches de ticket.
      souche(url('piece'), this.hudPieces, 'souche-pieces'),
      souche(url('toque'), this.restants, 'souche-clients'),
      h('div', { class: 'coeurs' }, ...this.coeurs),
      this.boutonPause,
    );

    const salle = h('div', { class: 'salle' });
    p.sieges.forEach((_, i) => {
      const racine = h('div', { class: 'siege vide', 'data-siege': String(i) });
      racine.style.setProperty('--x', `${95 + i * 177}px`);
      salle.append(racine);
      this.sieges.push({ racine, uid: -1, jauge: null, coches: [] });
    });

    const zoneAssiettes = h('div', { class: 'assiettes' });
    p.assiettes.forEach((_, i) => {
      const zone = h('div', { class: 'assiette-plat' });
      const racine = h('div', { class: 'assiette', 'data-assiette': String(i), role: 'button', tabindex: '0', 'aria-label': `Assiette ${i + 1}` },
        h('img', { class: 'assiette-fond', src: url('assiette'), alt: '' }), zone);
      zoneAssiettes.append(racine);
      this.assiettes.push({ racine, zone, base: null, garnitures: null, n: 0 });
    });

    const utiles = objetsUtiles(p.cuisine, p.niveau.plats.map((x) => x.id), p.niveau.accompagnements);
    const postes = h('div', { class: 'postes' });
    for (const poste of p.postes) {
      const refs: (RefEmplacement | undefined)[] = [];
      this.emplacements.push(refs);
      const def = p.cuisine.postes.find((x) => x.id === poste.id);
      if (!def || !def.cuissons.some((cu) => utiles.has(cu.entree))) continue;
      const emps = h('div', { class: 'emplacements' });
      poste.emplacements.forEach((_, i) => {
        const objet = h('div', { class: 'emp-objet' });
        const racine = h('div', { class: 'emp', 'data-emplacement': `${poste.id}:${i}`, role: 'button', tabindex: '0', 'aria-label': `${def.nom} ${i + 1}` },
          h('div', { class: 'emp-anneau' }), objet, h('div', { class: 'emp-fumee' }));
        emps.append(racine);
        refs[i] = { racine, objet, produit: null, etat: '' };
      });
      const carte = h('div', { class: `poste poste-${poste.id}`, 'data-poste': poste.id },
        h('img', { class: 'poste-image', src: url(def.sprite), alt: def.nom }), emps, h('span', { class: 'etiquette', text: def.nom }));
      carte.style.setProperty('--places', String(poste.emplacements.length));
      postes.append(carte);
    }

    const sources = h('div', { class: 'sources' });
    const sourcesUtiles = p.cuisine.sources.filter((s) => utiles.has(s.item));
    for (const s of sourcesUtiles) {
      const def = item(s.item);
      sources.append(h('div', { class: `source role-${def.role}`, 'data-source': s.id, role: 'button', tabindex: '0', 'aria-label': def.nom },
        h('img', { class: 'source-cagette', src: url('cagette'), alt: '' }), imageObjet(s.item, 'source-objet'), h('span', { class: 'etiquette', text: def.nom })));
    }
    sources.style.setProperty('--n', String(sourcesUtiles.length));

    const barre = h('div', { class: 'barre' },
      h('div', { class: 'poubelle', 'data-poubelle': '', role: 'button', tabindex: '0', 'aria-label': 'Poubelle' }, h('img', { src: url('poubelle'), alt: '' })),
      this.flamme,
      h('div', { class: 'combo' }, h('img', { src: url('sonnette'), alt: '' }), this.combo));

    this.el = h('div', { class: `jeu lieu-${p.venue}` },
      h('img', { class: 'jeu-fond', src: url(l.fond), alt: '' }),
      h('div', { class: 'ciel-feu' }),
      salle,
      h('img', { class: 'comptoir', src: url(l.comptoir), alt: '' }),
      zoneAssiettes,
      h('div', { class: 'cuisine' }, postes, sources),
      barre,
      hud,
      h('div', { class: 'bord-flammes' }),
      this.fx,
    );
  }

  /** Point central (coordonnées de scène) d'un élément, pour les effets. */
  centre(el: Element): { x: number; y: number } {
    const r = el.getBoundingClientRect();
    const s = this.el.getBoundingClientRect();
    const echelle = s.width / (this.el.offsetWidth || 720) || 1;
    return { x: (r.left + r.width / 2 - s.left) / echelle, y: (r.top + r.height / 2 - s.top) / echelle };
  }

  /** Centre et taille (coordonnées de scène) d'un élément. */
  boite(el: Element): { x: number; y: number; l: number; h: number } {
    const r = el.getBoundingClientRect();
    const s = this.el.getBoundingClientRect();
    const echelle = s.width / (this.el.offsetWidth || 720) || 1;
    return { x: (r.left + r.width / 2 - s.left) / echelle, y: (r.top + r.height / 2 - s.top) / echelle, l: r.width / echelle, h: r.height / echelle };
  }

  get flammeEl(): HTMLElement {
    return this.flamme;
  }

  coeur(i: number): HTMLElement | undefined {
    return this.coeurs[i];
  }

  element(selecteur: string): HTMLElement | null {
    return this.el.querySelector<HTMLElement>(selecteur);
  }

  siege(i: number): HTMLElement | undefined {
    return this.sieges[i]?.racine;
  }

  /**
   * Met la vue à jour depuis l'état. Appelée à chaque image : aucune allocation dans le cas courant
   * (boucles indexées, objets réutilisés, écritures DOM seulement quand une valeur change).
   */
  rendre(dt: number): void {
    const p = this.p;
    const c = this.cache;
    // Pièces : compteur qui rattrape la valeur réelle.
    this.piecesAffichees += (p.pieces - this.piecesAffichees) * Math.min(1, dt * 8);
    if (Math.abs(p.pieces - this.piecesAffichees) < 0.5) this.piecesAffichees = p.pieces;
    c.texte(this.hudPieces, String(Math.round(this.piecesAffichees)));
    let assis = 0;
    for (let i = 0; i < p.sieges.length; i++) {
      const cl = p.sieges[i] ?? null;
      if (cl && cl.phase !== 'part') assis++;
      this.rendreSiege(i, cl);
    }
    c.texte(this.restants, String(p.aVenir + assis));
    for (let i = 0; i < this.coeurs.length; i++) c.classe(this.coeurs[i]!, 'perdu', i >= p.coeurs);

    for (let i = 0; i < p.assiettes.length; i++) {
      const ref = this.assiettes[i];
      const a = p.assiettes[i];
      if (!ref || !a) continue;
      if (this.assietteChangee(ref, a)) {
        ref.zone.replaceChildren(composerPlat(p.cuisine, a.base, a.garnitures));
        ref.racine.classList.remove('rebond');
        void ref.racine.offsetWidth;
        if (a.base) ref.racine.classList.add('rebond');
      }
      c.classe(ref.racine, 'selection', p.selection === i);
      c.classe(ref.racine, 'pleine', a.base !== null);
    }
    const pr = this.pr;
    for (let k = 0; k < p.postes.length; k++) {
      const poste = p.postes[k]!;
      const refs = this.emplacements[k];
      if (!refs) continue;
      for (let i = 0; i < poste.emplacements.length; i++) {
        const ref = refs[i];
        const e = poste.emplacements[i];
        if (!ref || !e) continue;
        const etat = etatEmplacement(p, poste, e);
        const produit = produitEmplacement(p, poste, e);
        if (produit !== ref.produit || etat !== ref.etat) {
          ref.produit = produit;
          ref.etat = etat;
          if (produit) ref.objet.replaceChildren(imageObjet(produit));
          else ref.objet.replaceChildren();
          ref.racine.dataset['etat'] = etat;
        }
        progression(p, poste, e, pr);
        c.nombre(ref.racine, '--p', pr.cuisson);
        c.nombre(ref.racine, '--b', pr.brulure);
        c.classe(ref.racine, 'danger', etat === 'pret' && pr.brulure > 0.55);
      }
    }
    c.nombre(this.flamme, '--p', p.coupDeFeu > 0 ? p.coupDeFeu / 8 : p.flamme);
    c.classe(this.flamme, 'prete', p.flamme >= 1 && p.coupDeFeu <= 0);
    c.classe(this.el, 'en-feu', p.coupDeFeu > 0);
    c.texte(this.combo, `×${p.combo}`);
    c.classe(this.combo.parentElement as HTMLElement, 'actif', p.combo >= 2);
    c.texte(this.flammeTexte, p.coupDeFeu > 0 ? `${Math.ceil(p.coupDeFeu)} s` : p.flamme >= 1 ? 'Coup de feu !' : 'Coup de feu');
  }

  /**
   * Le moteur remplace le tableau de garnitures quand l'assiette est vidée ou reçoit une base,
   * et y ajoute sinon : comparer identité + longueur suffit, sans recalculer de clé texte.
   */
  private assietteChangee(ref: RefAssiette, a: Assiette): boolean {
    if (ref.base === a.base && ref.garnitures === a.garnitures && ref.n === a.garnitures.length) return false;
    ref.base = a.base;
    ref.garnitures = a.garnitures;
    ref.n = a.garnitures.length;
    return true;
  }

  private rendreSiege(i: number, cl: ClientEtat | null): void {
    const ref = this.sieges[i];
    if (!ref) return;
    const c = this.cache;
    if (!cl) {
      if (ref.uid !== -1) {
        ref.uid = -1;
        ref.racine.replaceChildren();
        ref.racine.className = 'siege vide';
      }
      return;
    }
    if (cl.uid !== ref.uid) this.construireSiege(ref, cl);
    c.classe(ref.racine, 'arrive', cl.phase === 'arrive');
    c.classe(ref.racine, 'part', cl.phase === 'part');
    c.classe(ref.racine, 'content', cl.phase === 'part' && cl.content);
    c.classe(ref.racine, 'fache', cl.phase === 'part' && !cl.content);
    const ratio = cl.patience / cl.patienceMax;
    c.classe(ref.racine, 'impatient', cl.phase === 'attend' && ratio < 0.3);
    if (ref.jauge) {
      c.nombre(ref.jauge, '--r', ratio);
      c.nombre(ref.jauge, '--teinte', Math.round(ratio * 120), 1);
    }
    const commande = cl.commande;
    for (let k = 0; k < ref.coches.length; k++) {
      c.classe(ref.coches[k]!, 'servi', k === 0 ? commande.platServi : commande.accServis[k - 1] === true);
    }
  }

  private construireSiege(ref: RefSiege, cl: ClientEtat): void {
    const def = clientDef(cl.type);
    const plat = platDef(this.p.cuisine, cl.commande.plat);
    ref.uid = cl.uid;
    ref.racine.className = 'siege';
    const cochePlat = h('div', { class: 'bon-plat' }, composerPlat(this.p.cuisine, plat.base, plat.garnitures, true), h('i', { class: 'coche' }));
    const acc = cl.commande.accompagnements.map((a) => h('div', { class: 'bon-acc' }, imageObjet(a), h('i', { class: 'coche' })));
    ref.jauge = h('div', { class: 'jauge' }, h('i'));
    ref.coches = [cochePlat, ...acc];
    ref.racine.replaceChildren(
      h('img', { class: 'client', src: url(def.sprite), alt: def.nom }),
      // La commande : un ticket planté sur le pique-notes, au-dessus du client.
      h('div', { class: 'bon' }, h('i', { class: 'pique', 'aria-hidden': 'true' }), h('div', { class: 'bon-nom', text: plat.nom }), h('div', { class: 'bon-contenu' }, cochePlat, ...acc), ref.jauge),
    );
  }
}
