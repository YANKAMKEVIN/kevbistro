// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { niveau, NIVEAUX } from '../src/core/content/niveaux';
import { prochaineAction, jouerPartie } from '../src/core/bot/bot';
import { appliquer } from '../src/core/sim/actions';
import { consommerEvenements, creerPartie } from '../src/core/sim/etat';
import type { Evenement } from '../src/core/sim/etat';
import { bilan } from '../src/core/sim/score';
import { avancer } from '../src/core/sim/tick';
import { charger, CLE_PRINCIPALE, ecrire, sauvegardeNeuve, stockageMemoire } from '../src/core/save/sauvegarde';
import { enregistrerBilan } from '../src/core/save/progression';
import { Cache, h } from '../src/ui/dom';
import { stockageNavigateur } from '../src/ui/stockage';
import { VueJeu } from '../src/ui/jeu/vue';
import { App } from '../src/ui/app';
import { ecranTitre } from '../src/ui/screens/titre';
import { ecranCarte } from '../src/ui/screens/carte';
import { ecranBoutique } from '../src/ui/screens/boutique';
import { ecranReglages } from '../src/ui/screens/reglages';
import { ecranResultat } from '../src/ui/screens/resultat';
import { TITRES_VICTOIRE } from '../src/core/praise/praise';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('Cache DOM', () => {
  it('n’écrit un texte, un style ou une classe que s’il change', () => {
    const c = new Cache();
    const el = h('div');
    const setProperty = vi.spyOn(el.style, 'setProperty');
    const toggle = vi.spyOn(el.classList, 'toggle');
    for (let i = 0; i < 5; i++) {
      c.texte(el, 'a');
      c.style(el, '--x', '1');
      c.classe(el, 'on', true);
    }
    expect(el.textContent).toBe('a');
    expect(setProperty).toHaveBeenCalledTimes(1);
    expect(toggle).toHaveBeenCalledTimes(1);
    c.classe(el, 'on', false);
    expect(el.classList.contains('on')).toBe(false);
  });

  it('nombre arrondit et ignore les variations sous le pas', () => {
    const c = new Cache();
    const el = h('div');
    const setProperty = vi.spyOn(el.style, 'setProperty');
    c.nombre(el, '--p', 0.5);
    c.nombre(el, '--p', 0.5012);
    c.nombre(el, '--p', 0.4991);
    expect(setProperty).toHaveBeenCalledTimes(1);
    c.nombre(el, '--p', 0.51);
    expect(setProperty).toHaveBeenCalledTimes(2);
    expect(el.style.getPropertyValue('--p')).toBe('0.51');
  });

  it('les tables sont propres à chaque élément', () => {
    const c = new Cache();
    const a = h('div');
    const b = h('div');
    c.texte(a, 'x');
    c.texte(b, 'x');
    expect(b.textContent).toBe('x');
  });
});

describe('stockage du navigateur', () => {
  it('utilise localStorage quand il fonctionne', () => {
    expect(stockageNavigateur()).toBe(localStorage);
  });

  it('se replie sur la mémoire si localStorage est interdit (navigation privée)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('interdit', 'SecurityError'); });
    const st = stockageNavigateur();
    expect(st).not.toBe(localStorage);
    vi.restoreAllMocks();
    st.setItem('a', '1');
    expect(st.getItem('a')).toBe('1');
  });
});

describe('événements du moteur', () => {
  it('consommerEvenements traite toute la file puis la vide, sans changer de tableau', () => {
    const p = creerPartie(niveau('toit-2'));
    const file = p.evenements;
    p.evenements.push({ type: 'poubelle' }, { type: 'coupDeFeu' });
    const vus: Evenement['type'][] = [];
    const n = consommerEvenements(p, (e) => {
      vus.push(e.type);
      if (e.type === 'poubelle') p.evenements.push({ type: 'fin' });
    });
    expect(n).toBe(3);
    expect(vus).toEqual(['poubelle', 'coupDeFeu', 'fin']);
    expect(p.evenements).toBe(file);
    expect(p.evenements).toHaveLength(0);
  });
});

describe('vue de la cuisine', () => {
  for (const id of ['toit-4', 'marche-5', 'gare-5']) {
    it(`${id} : suit une partie complète jouée par le bot`, () => {
      const p = creerPartie(niveau(id));
      const vue = new VueJeu(p);
      document.body.append(vue.el);
      let attente = 0;
      let rendus = 0;
      while (!p.fin) {
        attente -= 1 / 30;
        if (attente <= 0) {
          const a = prochaineAction(p);
          if (a) { appliquer(p, a); attente = 0.5; }
        }
        avancer(p, 1 / 30);
        consommerEvenements(p, () => undefined);
        vue.rendre(1 / 30);
        rendus++;
        // L'assiette affichée correspond toujours à l'état du moteur.
        p.assiettes.forEach((a, i) => {
          const el = vue.el.querySelector(`[data-assiette="${i}"]`)!;
          expect(el.classList.contains('pleine')).toBe(a.base !== null);
          expect(el.querySelectorAll('.assiette-plat img').length > 0).toBe(a.base !== null);
        });
      }
      for (let i = 0; i < 120; i++) vue.rendre(1 / 30); // le compteur rattrape la valeur réelle
      expect(rendus).toBeGreaterThan(100);
      expect(vue.hudPieces.textContent).toBe(String(p.pieces));
      expect(vue.el.querySelectorAll('.coeur.perdu')).toHaveLength(3 - p.coeurs);
      expect(vue.el.querySelectorAll('.siege:not(.vide)')).toHaveLength(0);
    }, 30_000); // partie complète (des milliers d'images rendues dans jsdom) : 1 à 5 s selon la charge de la machine
  }

  it('n’affiche que les postes et les sources utiles au niveau', () => {
    const vue = new VueJeu(creerPartie(niveau('toit-1')));
    expect(vue.el.querySelector('[data-poste="friteuse"]')).toBeNull();
    expect(vue.el.querySelector('[data-source="src_patates"]')).toBeNull();
    expect(vue.el.querySelector('[data-poste="grill"]')).not.toBeNull();
    expect(vue.el.querySelectorAll('[data-emplacement^="grill:"]')).toHaveLength(2);
  });

  it('les améliorations se voient : places supplémentaires et assiette en plus', () => {
    const vue = new VueJeu(creerPartie(niveau('toit-1'), { toit_grill_place: 2, toit_assiette: 1 }));
    expect(vue.el.querySelectorAll('[data-emplacement^="grill:"]')).toHaveLength(4);
    expect(vue.el.querySelectorAll('[data-assiette]')).toHaveLength(4);
  });

  it('chaque cible du bot existe dans la vue (le parcours au doigt est toujours possible)', () => {
    for (const n of NIVEAUX) {
      const p = creerPartie(n);
      const vue = new VueJeu(p);
      const cibles = new Set<string>();
      let attente = 0;
      while (!p.fin && p.temps < 900) {
        attente -= 0.05;
        if (attente <= 0) {
          const a = prochaineAction(p);
          if (a) {
            cibles.add(a.type === 'source' ? `[data-source="${a.id}"]` : a.type === 'emplacement' ? `[data-emplacement="${a.poste}:${a.index}"]`
              : a.type === 'assiette' ? `[data-assiette="${a.index}"]` : a.type === 'poubelle' ? '[data-poubelle]' : '[data-coupdefeu]');
            appliquer(p, a);
            attente = 0.5;
          }
        }
        avancer(p, 0.05);
        p.evenements.length = 0;
      }
      for (const c of cibles) expect(vue.el.querySelector(c), `${n.id} : ${c}`).not.toBeNull();
    }
  });
});

describe('écrans de menu', () => {
  function app(sauvegarde = sauvegardeNeuve()): { app: App; st: ReturnType<typeof stockageMemoire> } {
    const st = stockageMemoire();
    ecrire(st, sauvegarde);
    const racine = h('div');
    document.body.append(racine);
    const a = new App(racine, st);
    a.routeur.titre = ecranTitre;
    a.routeur.carte = ecranCarte;
    a.routeur.boutique = ecranBoutique;
    a.routeur.reglages = ecranReglages;
    a.routeur.resultat = ecranResultat;
    a.routeur.jeu = () => ({ el: h('div', { class: 'faux-jeu' }) });
    return { app: a, st };
  }
  const courant = (a: App): HTMLElement => a.scene.querySelector<HTMLElement>(`[data-ecran="${a.route.ecran}"]:not(.sortie)`)!;
  const cliquer = (el: Element | null): void => {
    expect(el).not.toBeNull();
    (el as HTMLElement).click();
  };

  it('titre d’une partie neuve : « Passer en cuisine » lance le tutoriel', () => {
    const { app: a } = app();
    a.aller({ ecran: 'titre' });
    const jouer = courant(a).querySelector('[data-jouer]')!;
    expect(jouer.querySelector('.ticket-verbe')!.textContent).toBe('Passer en cuisine');
    expect(jouer.querySelector('.ticket-detail')!.textContent).toBe('Premier service');
    cliquer(jouer);
    expect(a.route).toEqual({ ecran: 'jeu', niveau: 'toit-1' });
  });

  it('titre : un seul bouton d’action, les autres sont discrets', () => {
    const { app: neuf } = app();
    neuf.aller({ ecran: 'titre' });
    const libelle = (b: Element): string => (b.querySelector('.ticket-verbe') ?? b).textContent ?? '';
    expect([...courant(neuf).querySelectorAll('button')].map(libelle)).toEqual(['Passer en cuisine', 'Réglages']);
    const s = enregistrerBilan(sauvegardeNeuve(), bilan(jouerPartie(creerPartie(niveau('toit-1')))));
    const { app: a } = app(s);
    a.aller({ ecran: 'titre' });
    const boutons = [...courant(a).querySelectorAll('button')];
    expect(boutons.map(libelle)).toEqual(['Passer en cuisine', 'Carte', 'Boutique', 'Réglages']);
    expect(boutons.filter((b) => b.classList.contains('btn-ticket'))).toHaveLength(1);
    expect(boutons.filter((b) => b.classList.contains('principal'))).toEqual([courant(a).querySelector('[data-jouer]')]);
    expect(courant(a).querySelector('.titre-prochain')!.textContent).toBe('Le Toit · Service 2');
  });

  it('titre d’une partie entamée : « Passer en cuisine » lance tout de suite le prochain service', () => {
    const s = enregistrerBilan(sauvegardeNeuve(), bilan(jouerPartie(creerPartie(niveau('toit-1')))));
    const { app: a } = app(s);
    a.aller({ ecran: 'titre' });
    cliquer(courant(a).querySelector('[data-jouer]'));
    expect(a.route).toEqual({ ecran: 'jeu', niveau: 'toit-2' });
  });

  it('titre d’une partie entamée : le bouton discret « Carte » mène à la carte sur le bon niveau', () => {
    const s = enregistrerBilan(sauvegardeNeuve(), bilan(jouerPartie(creerPartie(niveau('toit-1')))));
    const { app: a } = app(s);
    a.aller({ ecran: 'titre' });
    cliquer(courant(a).querySelector('[data-ouvrir-carte]'));
    expect(a.route).toEqual({ ecran: 'carte', focus: 'toit-2' });
    const carte = courant(a);
    expect(carte.querySelector<HTMLButtonElement>('[data-niveau="toit-2"]')!.disabled).toBe(false);
    expect(carte.querySelector<HTMLButtonElement>('[data-niveau="toit-3"]')!.disabled).toBe(true);
    expect(carte.querySelectorAll('.etape')).toHaveLength(15);
    cliquer(carte.querySelector('[data-niveau="toit-2"]'));
    expect(a.route).toEqual({ ecran: 'jeu', niveau: 'toit-2' });
  });

  it('réglages : chaque interrupteur est sauvegardé et survit au rechargement', () => {
    const { app: a, st } = app();
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    for (const cle of ['musique', 'sons', 'vibrations'] as const) {
      const b = courant(a).querySelector(`[data-reglage="${cle}"]`)!;
      expect(b.getAttribute('aria-checked')).toBe('true');
      cliquer(b);
      expect(b.getAttribute('aria-checked')).toBe('false');
    }
    expect(charger(st).sauvegarde.reglages).toEqual({ musique: false, sons: false, vibrations: false });
    cliquer(courant(a).querySelector('[data-retour]'));
    expect(a.route.ecran).toBe('titre');
  });

  it('réglages : effacer la partie demande confirmation', () => {
    const s = { ...sauvegardeNeuve(), pieces: 500, tutorielVu: true };
    const { app: a, st } = app(s);
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    const effacer = [...courant(a).querySelectorAll('button')].find((b) => b.textContent?.includes('Effacer'))!;
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    cliquer(effacer);
    expect(charger(st).sauvegarde.pieces).toBe(500);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    cliquer(effacer);
    expect(charger(st).sauvegarde.pieces).toBe(0);
    expect(a.route.ecran).toBe('titre');
  });

  it('boutique : acheter débite les pièces, met à jour l’affichage, puis MAX', () => {
    const { app: a, st } = app({ ...sauvegardeNeuve(), pieces: 1000, tutorielVu: true });
    a.aller({ ecran: 'boutique' });
    cliquer(courant(a).querySelector('[data-acheter="toit_friteuse"]'));
    expect(a.sauvegarde.pieces).toBe(920);
    expect(charger(st).sauvegarde.ameliorations['toit_friteuse']).toBe(1);
    expect(courant(a).querySelector('[data-acheter="toit_friteuse"]')).toBeNull();
    expect(courant(a).textContent).toContain('MAX');
    // Les onglets des lieux verrouillés sont désactivés.
    expect(courant(a).querySelector<HTMLButtonElement>('[data-onglet="gare"]')!.disabled).toBe(true);
    cliquer(courant(a).querySelector('[data-carte]'));
    expect(a.route.ecran).toBe('carte');
  });

  it('boutique : trop cher, rien ne change', () => {
    const { app: a } = app({ ...sauvegardeNeuve(), pieces: 10, tutorielVu: true });
    a.aller({ ecran: 'boutique' });
    const b = courant(a).querySelector('[data-acheter="toit_friteuse"]')!;
    expect(b.classList.contains('trop-cher')).toBe(true);
    cliquer(b);
    expect(a.sauvegarde.pieces).toBe(10);
  });

  it('résultat : propose « Service suivant » après une réussite, « Carte » après un échec', () => {
    const p = jouerPartie(creerPartie(niveau('toit-1')));
    const b = bilan(p);
    const { app: a } = app(enregistrerBilan(sauvegardeNeuve(), b));
    a.aller({ ecran: 'resultat', bilan: b, coupsDeFeu: 0 });
    expect(courant(a).querySelector('[data-resultat]')!.getAttribute('data-resultat')).toBe(String(b.etoiles));
    cliquer(courant(a).querySelector('[data-suivant]'));
    expect(a.route).toEqual({ ecran: 'jeu', niveau: 'toit-2' });

    const rate = { ...b, niveauId: 'toit-2', etoiles: 0, reussi: false };
    a.aller({ ecran: 'resultat', bilan: rate, coupsDeFeu: 0 });
    expect(courant(a).querySelector('[data-suivant]')).toBeNull();
    expect(courant(a).querySelector('.conseil')).not.toBeNull();
    // L'échec se relance en un toucher : « Rejouer » est le bouton d'action, la carte reste à portée.
    const action = courant(a).querySelector('.resultat-actions .principal')!;
    expect(action.hasAttribute('data-rejouer')).toBe(true);
    expect(courant(a).querySelectorAll('.resultat-actions .btn-ticket')).toHaveLength(1);
    cliquer(courant(a).querySelector('[data-carte]'));
    expect(a.route.ecran).toBe('carte');
    a.aller({ ecran: 'resultat', bilan: rate, coupsDeFeu: 0 });
    cliquer(courant(a).querySelector('[data-rejouer]'));
    expect(a.route).toEqual({ ecran: 'jeu', niveau: 'toit-2' });
  });

  it('résultat : le bilan arrive en file, la prochaine récompense en dernier', () => {
    const b = bilan(jouerPartie(creerPartie(niveau('toit-1'))));
    const { app: a } = app(enregistrerBilan(sauvegardeNeuve(), b));
    a.aller({ ecran: 'resultat', bilan: b, coupsDeFeu: 0 });
    const rang = (el: Element): number => Number((el as HTMLElement).style.getPropertyValue('--i'));
    const file = [...courant(a).querySelectorAll('.en-file')];
    const rangs = file.map(rang);
    expect(rangs).toEqual([...rangs].sort((x, y) => x - y));
    expect(new Set(rangs)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]));
    const dernier = file.at(-1)!;
    expect(dernier.hasAttribute('data-prochain')).toBe(true);
    expect(rang(dernier)).toBe(Math.max(...rangs));
    expect(dernier.textContent).toMatch(/étoile/);
    expect(TITRES_VICTOIRE).toContain(courant(a).querySelector('[data-titre-bilan]')!.textContent);
    expect(courant(a).querySelector('[data-phrase]')!.textContent).toContain(`${b.servis} clients servis`);
    // Les boutons ne sont pas dans la file : la célébration ne bloque jamais la main.
    expect(courant(a).querySelector('.resultat-actions .en-file')).toBeNull();
    expect(courant(a).querySelectorAll('.resultat-actions .btn-ticket')).toHaveLength(1);

    // Un échec est court : pas d'étoiles ni de tableau, la raison d'abord.
    const ferme = { ...b, etoiles: 0, reussi: false, perdus: 3 };
    a.aller({ ecran: 'resultat', bilan: ferme, coupsDeFeu: 0 });
    expect(courant(a).querySelector('[data-titre-bilan]')!.textContent).toBe('Le bistrot a fermé…');
    expect(courant(a).querySelector('[data-phrase]')!.textContent).toContain('3 clients sont partis fâchés');
    expect(courant(a).querySelector('.resultat-stats')).toBeNull();
    expect(courant(a).querySelector('.resultat-etoiles')).toBeNull();
  });

  it('l’application démarre même si la sauvegarde stockée est corrompue', () => {
    const st = stockageMemoire();
    st.setItem(CLE_PRINCIPALE, '{"somme":"00000000","donnees":"{}"}');
    const a = new App(h('div'), st);
    expect(a.sauvegarde.pieces).toBe(0);
    expect(a.sauvegarde.tutorielVu).toBe(false);
  });

  it('un écran inconnu est signalé clairement', () => {
    const a = new App(h('div'), stockageMemoire());
    expect(() => a.aller({ ecran: 'titre' })).toThrow(/Écran inconnu/);
  });
});
