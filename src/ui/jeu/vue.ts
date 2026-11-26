import { client as clientDef } from '../../core/content/clients';
import { item } from '../../core/content/items';
import { lieu } from '../../core/content/lieux';
import type { ClientEtat, Partie } from '../../core/sim/etat';
import { COEURS } from '../../core/sim/etat';
import { etatEmplacement, objetsUtiles, platDef, produitEmplacement, progression } from '../../core/sim/regles';
import { url } from '../assets';
import { Cache, h } from '../dom';
import { clePlat, composerPlat, imageObjet } from '../plat';

interface RefSiege {
  racine: HTMLElement;
  uid: number;
  jauge: HTMLElement | null;
  coches: HTMLElement[];
}

interface RefEmplacement {
  racine: HTMLElement;
  cle: string;
}

/** Construit et met à jour la vue d'une partie. Aucune logique de jeu ici. */
export class VueJeu {
  readonly el: HTMLElement;
  readonly fx: HTMLElement;
  readonly hudPieces: HTMLElement;
  readonly boutonPause: HTMLButtonElement;
  private readonly cache = new Cache();
  private readonly sieges: RefSiege[] = [];
  private readonly assiettes: { racine: HTMLElement; cle: string }[] = [];
  private readonly emplacements = new Map<string, RefEmplacement>();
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
    this.boutonPause = h('button', { class: 'btn-rond pause', type: 'button', 'aria-label': 'Pause' }, h('i'), h('i'));
    for (let i = 0; i < COEURS; i++) this.coeurs.push(h('img', { class: 'coeur', src: url('coeur'), alt: '' }));
    this.flamme = h('div', { class: 'coupdefeu', 'data-coupdefeu': '', role: 'button', tabindex: '0', 'aria-label': 'Coup de feu' },
      h('div', { class: 'coupdefeu-jauge' }), h('img', { src: url('flamme'), alt: '' }));
    this.flammeTexte = h('span', { class: 'coupdefeu-texte', text: 'COUP DE FEU' });
    this.flamme.append(this.flammeTexte);

    const hud = h('header', { class: 'hud' },
      h('div', { class: 'pastille pastille-pieces' }, h('img', { src: url('piece'), alt: '' }), this.hudPieces),
      h('div', { class: 'pastille pastille-clients' }, h('img', { src: url('toque'), alt: '' }), this.restants),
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
      const racine = h('div', { class: 'assiette', 'data-assiette': String(i), role: 'button', tabindex: '0', 'aria-label': `Assiette ${i + 1}` },
        h('img', { class: 'assiette-fond', src: url('assiette'), alt: '' }), h('div', { class: 'assiette-plat' }));
      zoneAssiettes.append(racine);
      this.assiettes.push({ racine, cle: '' });
    });

    const utiles = objetsUtiles(p.cuisine, p.niveau.plats.map((x) => x.id), p.niveau.accompagnements);
    const postes = h('div', { class: 'postes' });
    for (const poste of p.postes) {
      const def = p.cuisine.postes.find((x) => x.id === poste.id);
      if (!def || !def.cuissons.some((cu) => utiles.has(cu.entree))) continue;
      const emps = h('div', { class: 'emplacements' });
      poste.emplacements.forEach((_, i) => {
        const racine = h('div', { class: 'emp', 'data-emplacement': `${poste.id}:${i}`, role: 'button', tabindex: '0', 'aria-label': `${def.nom} ${i + 1}` },
          h('div', { class: 'emp-anneau' }), h('div', { class: 'emp-objet' }), h('div', { class: 'emp-fumee' }));
        emps.append(racine);
        this.emplacements.set(`${poste.id}:${i}`, { racine, cle: '' });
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
    const echelle = s.width / 720 || 1;
    return { x: (r.left + r.width / 2 - s.left) / echelle, y: (r.top + r.height / 2 - s.top) / echelle };
  }

  element(selecteur: string): HTMLElement | null {
    return this.el.querySelector<HTMLElement>(selecteur);
  }

  siege(i: number): HTMLElement | undefined {
    return this.sieges[i]?.racine;
  }

  rendre(dt: number): void {
    const p = this.p;
    const c = this.cache;
    // Pièces : compteur qui rattrape la valeur réelle.
    this.piecesAffichees += (p.pieces - this.piecesAffichees) * Math.min(1, dt * 8);
    if (Math.abs(p.pieces - this.piecesAffichees) < 0.5) this.piecesAffichees = p.pieces;
    c.texte(this.hudPieces, String(Math.round(this.piecesAffichees)));
    const assis = p.sieges.filter((x) => x && x.phase !== 'part').length;
    c.texte(this.restants, String(p.aVenir + assis));
    this.coeurs.forEach((el, i) => c.classe(el, 'perdu', i >= p.coeurs));

    p.sieges.forEach((cl, i) => this.rendreSiege(i, cl));
    p.assiettes.forEach((a, i) => {
      const ref = this.assiettes[i];
      if (!ref) return;
      const cle = clePlat(a.base, a.garnitures);
      if (cle !== ref.cle) {
        ref.cle = cle;
        const zone = ref.racine.querySelector('.assiette-plat');
        zone?.replaceChildren(composerPlat(p.cuisine, a.base, a.garnitures));
        ref.racine.classList.remove('rebond');
        void ref.racine.offsetWidth;
        if (a.base) ref.racine.classList.add('rebond');
      }
      c.classe(ref.racine, 'selection', p.selection === i);
      c.classe(ref.racine, 'pleine', a.base !== null);
    });
    for (const poste of p.postes) {
      poste.emplacements.forEach((e, i) => {
        const ref = this.emplacements.get(`${poste.id}:${i}`);
        if (!ref) return;
        const etat = etatEmplacement(p, poste, e);
        const produit = produitEmplacement(p, poste, e);
        const cle = `${produit ?? ''}|${etat}`;
        if (cle !== ref.cle) {
          ref.cle = cle;
          ref.racine.querySelector('.emp-objet')?.replaceChildren(...(produit ? [imageObjet(produit)] : []));
          ref.racine.dataset['etat'] = etat;
        }
        const pr = progression(p, poste, e);
        c.style(ref.racine, '--p', pr.cuisson.toFixed(3));
        c.style(ref.racine, '--b', pr.brulure.toFixed(3));
        c.classe(ref.racine, 'danger', etat === 'pret' && pr.brulure > 0.55);
      });
    }
    c.style(this.flamme, '--p', (p.coupDeFeu > 0 ? p.coupDeFeu / 8 : p.flamme).toFixed(3));
    c.classe(this.flamme, 'prete', p.flamme >= 1 && p.coupDeFeu <= 0);
    c.classe(this.el, 'en-feu', p.coupDeFeu > 0);
    c.texte(this.combo, `×${p.combo}`);
    c.classe(this.combo.parentElement as HTMLElement, 'actif', p.combo >= 2);
    c.texte(this.flammeTexte, p.coupDeFeu > 0 ? `${Math.ceil(p.coupDeFeu)} s` : p.flamme >= 1 ? 'COUP DE FEU !' : 'COUP DE FEU');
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
      c.style(ref.jauge, '--r', ratio.toFixed(3));
      c.style(ref.jauge, '--teinte', String(Math.round(ratio * 120)));
    }
    const servis = [cl.commande.platServi, ...cl.commande.accServis];
    ref.coches.forEach((el, k) => c.classe(el, 'servi', servis[k] === true));
  }

  private construireSiege(ref: RefSiege, cl: ClientEtat): void {
    const def = clientDef(cl.type);
    const plat = platDef(this.p.cuisine, cl.commande.plat);
    ref.uid = cl.uid;
    ref.racine.className = 'siege';
    const cochePlat = h('div', { class: 'bulle-plat' }, composerPlat(this.p.cuisine, plat.base, plat.garnitures, true), h('i', { class: 'coche' }));
    const acc = cl.commande.accompagnements.map((a) => h('div', { class: 'bulle-acc' }, imageObjet(a), h('i', { class: 'coche' })));
    ref.jauge = h('div', { class: 'jauge' }, h('i'));
    ref.coches = [cochePlat, ...acc];
    ref.racine.replaceChildren(
      h('img', { class: 'client', src: url(def.sprite), alt: def.nom }),
      h('div', { class: 'bulle' }, h('div', { class: 'bulle-nom', text: plat.nom }), h('div', { class: 'bulle-contenu' }, cochePlat, ...acc), ref.jauge),
    );
  }
}
