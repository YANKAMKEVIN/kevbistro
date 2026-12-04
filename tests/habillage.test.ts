// @vitest-environment jsdom
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jouerPartie } from '../src/core/bot/bot';
import { enregistrerBilan } from '../src/core/save/progression';
import { ecrire, sauvegardeNeuve, stockageMemoire } from '../src/core/save/sauvegarde';
import type { Sauvegarde } from '../src/core/save/sauvegarde';
import { bilan } from '../src/core/sim/score';
import { creerPartie } from '../src/core/sim/etat';
import { niveau } from '../src/core/content/niveaux';
import { App } from '../src/ui/app';
import { h } from '../src/ui/dom';
import { ardoise, ligneCarte, titreArdoise } from '../src/ui/habillage/ardoise';
import { ligneCraie, traitCraie } from '../src/ui/habillage/craie';
import { piqueNotes, souche, ticket } from '../src/ui/habillage/ticket';
import { ecranBoutique } from '../src/ui/screens/boutique';
import { ecranCarte } from '../src/ui/screens/carte';
import { ecranReglages } from '../src/ui/screens/reglages';
import { ecranResultat } from '../src/ui/screens/resultat';
import { ecranTitre, VERBE } from '../src/ui/screens/titre';

/** Chemin d'un fichier du dépôt (les tests tournent depuis sa racine). */
const chemin = (relatif: string): string => resolve(process.cwd(), 'tests', relatif);
const lire = (relatif: string): string => readFileSync(chemin(relatif), 'utf8');
const STYLES = ['base', 'matieres', 'boutons', 'ui', 'ecrans', 'jeu', 'polices'] as const;
const css = Object.fromEntries(STYLES.map((n) => [n, lire(`../src/styles/${n}.css`)])) as Record<(typeof STYLES)[number], string>;
const tout = Object.values(css).join('\n');

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function demarrer(s: Sauvegarde = sauvegardeNeuve()): App {
  const st = stockageMemoire();
  ecrire(st, s);
  const racine = h('div');
  document.body.append(racine);
  const a = new App(racine, st);
  a.routeur.titre = ecranTitre;
  a.routeur.carte = ecranCarte;
  a.routeur.boutique = ecranBoutique;
  a.routeur.reglages = ecranReglages;
  a.routeur.resultat = ecranResultat;
  a.routeur.jeu = () => ({ el: h('div', { class: 'faux-jeu' }) });
  return a;
}
const courant = (a: App): HTMLElement => a.scene.querySelector<HTMLElement>(`[data-ecran="${a.route.ecran}"]:not(.sortie)`)!;
const entamee = (): Sauvegarde => enregistrerBilan(sauvegardeNeuve(), bilan(jouerPartie(creerPartie(niveau('toit-1')))));

describe('habillage : le ticket de commande', () => {
  it('un vrai bouton : le verbe, puis le détail sous les pointillés', () => {
    const fn = vi.fn();
    const b = ticket('Ouvrir le service', fn, { 'data-commencer': '' }, { classe: 'principal', detail: 'Le Toit · Service 2', classeDetail: 'vise' });
    expect(b.tagName).toBe('BUTTON');
    expect(b.type).toBe('button');
    expect(b.className).toBe('btn btn-ticket principal');
    expect(b.querySelector('.ticket-verbe')!.textContent).toBe('Ouvrir le service');
    expect(b.querySelector('.ticket-detail.vise')!.textContent).toBe('Le Toit · Service 2');
    expect(b.hasAttribute('data-commencer')).toBe(true);
    b.click();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('sans détail : le verbe seul, sans ligne vide', () => {
    const b = ticket('Voir la carte', () => {});
    expect(b.children).toHaveLength(1);
    expect(b.textContent).toBe('Voir la carte');
  });

  it('le pique-notes est décoratif : la tige est cachée des lecteurs d’écran, le bouton reste atteignable', () => {
    const b = ticket('Reprendre', () => {});
    const p = piqueNotes(b, 'titre-pique');
    expect(p.className).toBe('pique-notes titre-pique');
    expect(p.querySelector('.pique')!.getAttribute('aria-hidden')).toBe('true');
    expect(p.querySelector('.pique-balance > button')).toBe(b);
    expect(b.closest('[aria-hidden], [inert]')).toBeNull();
  });

  it('une souche de ticket porte un compteur : icône muette, valeur lisible', () => {
    const valeur = h('span', { class: 'hud-valeur', text: '12' });
    const s = souche('piece.webp', valeur, 'souche-pieces');
    expect(s.className).toBe('souche souche-pieces');
    expect(s.querySelector('img')!.getAttribute('alt')).toBe('');
    expect(s.textContent).toBe('12');
  });
});

describe('habillage : l’ardoise et la craie', () => {
  it('une ligne de craie est un vrai bouton, son trait est décoratif', () => {
    const fn = vi.fn();
    const b = ligneCraie('Réglages', fn, { 'data-x': '' }, 'petit danger');
    expect(b.tagName).toBe('BUTTON');
    expect(b.type).toBe('button');
    expect(b.className).toBe('btn btn-craie petit danger');
    expect(b.textContent).toBe('Réglages');
    const trait = b.querySelector('svg.trait-craie')!;
    expect(trait.getAttribute('aria-hidden')).toBe('true');
    expect(trait.getAttribute('focusable')).toBe('false');
    b.click();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('le trait de craie se trace sur toute sa longueur (pathLength 1, pointillé de 1 animé en CSS)', () => {
    const t = traitCraie();
    expect(t.querySelector('path')!.getAttribute('pathLength')).toBe('1');
    expect(t.getAttribute('preserveAspectRatio')).toBe('none');
    expect(traitCraie(1).querySelector('path')!.getAttribute('d')).not.toBe(t.querySelector('path')!.getAttribute('d'));
    expect(css.matieres).toMatch(/\.trait-craie path \{[^}]*stroke-dasharray: 1;[^}]*animation: craie-ecrit/);
    expect(css.matieres).toMatch(/@keyframes craie-ecrit \{ from \{ stroke-dashoffset: 1; \} \}/);
  });

  it('titre d’ardoise : la balise demandée, le texte, puis le trait', () => {
    const t = titreArdoise('h2', 'Pause', { id: 'x' });
    expect(t.tagName).toBe('H2');
    expect(t.id).toBe('x');
    expect(t.textContent).toBe('Pause');
    expect(t.lastElementChild!.getAttribute('class')).toBe('trait-craie');
    const a = ardoise({ class: 'menu-pause', 'data-y': '1' }, t);
    expect(a.className).toBe('ardoise menu-pause');
    expect(a.getAttribute('data-y')).toBe('1');
  });

  it('ligne de carte : libellé, points de conduite (CSS), valeur', () => {
    const l = ligneCarte('Clients servis', '6', 'toque.webp');
    expect(l.tagName).toBe('LI');
    expect(l.querySelector('span')!.textContent).toBe('Clients servis');
    expect(l.querySelector('b')!.textContent).toBe('6');
    expect(l.querySelector('img')!.getAttribute('alt')).toBe('');
    expect(css.matieres).toMatch(/\.ligne-carte::before \{[^}]*border-bottom: 4px dotted currentColor/);
  });
});

describe('vocabulaire : on ne « joue » pas au Kevbistro', () => {
  it('le verbe du titre est « Passer en cuisine », sur un ticket planté sur le pique-notes', () => {
    expect(VERBE).toBe('Passer en cuisine');
    const a = demarrer();
    a.aller({ ecran: 'titre' });
    const jouer = courant(a).querySelector<HTMLButtonElement>('[data-jouer]')!;
    expect(jouer.querySelector('.ticket-verbe')!.textContent).toBe(VERBE);
    expect(jouer.classList.contains('btn-ticket')).toBe(true);
    expect(jouer.closest('.pique-notes')).not.toBeNull();
    expect(jouer.closest('.nappe')).not.toBeNull();
  });

  it('les entrées du menu sont des lignes de craie écrites sur une ardoise', () => {
    const a = demarrer(entamee());
    a.aller({ ecran: 'titre' });
    const lignes = [...courant(a).querySelectorAll<HTMLButtonElement>('.titre-bas button')];
    expect(lignes.map((b) => b.textContent)).toEqual(['Carte', 'Boutique', 'Réglages']);
    for (const b of lignes) {
      expect(b.classList.contains('btn-craie')).toBe(true);
      expect(b.closest('.ardoise')).not.toBeNull();
      expect(b.querySelector('.trait-craie')).not.toBeNull();
    }
    expect(courant(a).querySelector('nav.titre-bas')!.getAttribute('aria-label')).toBe('Menu');
  });

  it('l’enseigne porte le nom du jeu en titre de page, lisible d’un seul tenant', () => {
    const a = demarrer();
    a.aller({ ecran: 'titre' });
    const h1 = courant(a).querySelector('h1.enseigne-nom')!;
    expect(h1.getAttribute('aria-label')).toBe('Kevbistro');
    expect(h1.textContent).toBe('Kevbistro');
    expect(h1.closest('.ardoise')).not.toBeNull();
  });

  it('aucun bouton ne dit « Jouer » : titre, carte, boutique, réglages, addition', () => {
    const a = demarrer(entamee());
    const b = bilan(jouerPartie(creerPartie(niveau('toit-1'))));
    const routes = [{ ecran: 'titre' }, { ecran: 'carte' }, { ecran: 'boutique' }, { ecran: 'reglages', retour: { ecran: 'titre' } }, { ecran: 'resultat', bilan: b, coupsDeFeu: 0 }] as const;
    for (const r of routes) {
      a.aller(r);
      const libelles = [...courant(a).querySelectorAll('button')].map((x) => x.textContent ?? '');
      expect(libelles.filter((t) => /^jouer\b/i.test(t.trim())), r.ecran).toEqual([]);
    }
  });

  it('l’addition : un ticket de caisse planté, « Service suivant » puis des lignes de craie', () => {
    const a = demarrer(entamee());
    const b = bilan(jouerPartie(creerPartie(niveau('toit-1'))));
    a.aller({ ecran: 'resultat', bilan: b, coupsDeFeu: 0 });
    const e = courant(a);
    expect(e.querySelector('.pique-notes .addition.papier h1[data-titre-bilan]')).not.toBeNull();
    expect(e.querySelector('[data-suivant] .ticket-verbe')!.textContent).toBe('Service suivant');
    expect(e.querySelector('[data-suivant] .ticket-detail')!.textContent).toBe('Le Toit · Service 2');
    expect([...e.querySelectorAll('.resultat-discrets .btn-craie')].map((x) => x.textContent)).toEqual(['Rejouer', 'Boutique']);
    expect(e.querySelectorAll('.resultat-stats .ligne-carte')).toHaveLength(5);
  });

  it('réglages : chaque case cochée à la craie reste un interrupteur nommé', () => {
    const a = demarrer();
    a.aller({ ecran: 'reglages', retour: { ecran: 'titre' } });
    const e = courant(a);
    expect(e.querySelector('.ardoise h1.ardoise-titre')!.textContent).toBe('Réglages');
    for (const label of e.querySelectorAll('label.reglage')) {
      const b = label.querySelector('button')!;
      expect(b.getAttribute('role')).toBe('switch');
      expect(['true', 'false']).toContain(b.getAttribute('aria-checked'));
      expect(label.querySelector('span')!.textContent).not.toBe('');
    }
    expect(e.querySelectorAll('label.reglage')).toHaveLength(3);
  });

  it('boutique : l’étiquette de prix dit ce qu’elle achète, l’onglet ouvert est souligné et annoncé', () => {
    const a = demarrer({ ...entamee(), pieces: 500 });
    a.aller({ ecran: 'boutique' });
    const e = courant(a);
    const prix = e.querySelector('[data-acheter="toit_friteuse"]')!;
    expect(prix.classList.contains('btn-ticket')).toBe(true);
    expect(prix.getAttribute('aria-label')).toMatch(/^Acheter .+ : \d+ pièces$/);
    const ouvert = e.querySelector('.onglet.actif')!;
    expect(ouvert.getAttribute('aria-pressed')).toBe('true');
    expect(ouvert.querySelector('.trait-craie')).not.toBeNull();
    expect(e.querySelectorAll('.onglet[aria-pressed="false"] .trait-craie')).toHaveLength(0);
  });
});

describe('mouvement signature : coupé sous prefers-reduced-motion', () => {
  const reduit = [...tout.matchAll(/@media \(prefers-reduced-motion: reduce\) \{((?:[^{}]|\{[^{}]*\})*)\}/g)].map((m) => m[1]).join('\n');

  it('le ticket se balance sur le pique-notes, en transform seulement', () => {
    expect(css.matieres).toMatch(/\.pique-balance \{[^}]*animation: ticket-balance [\d.]+s ease-in-out infinite;/);
    const cles = css.matieres.match(/@keyframes ticket-balance \{(.*)\}\s*$/m)![1]!;
    expect(new Set(cles.match(/[a-z-]+(?=:)/g))).toEqual(new Set(['transform']));
    // Le ticket repose plus de la moitié du cycle : il reste facile à toucher.
    expect(cles).toMatch(/0%, 58%, 100% \{ transform: rotate\(0deg\); \}/);
  });

  it('balancement des tickets, des bons de commande et trait de craie : arrêtés', () => {
    expect(reduit).toMatch(/\.pique-balance, \.bon \{ animation: none !important; \}/);
    expect(reduit).toMatch(/\.trait-craie path \{ animation: none !important; stroke-dashoffset: 0; \}/);
    // Filet général : toute autre animation est ramenée à une seule passe instantanée.
    expect(reduit).toMatch(/animation-iteration-count: 1 !important/);
  });

  it('aucune animation d’habillage n’anime autre chose que transform, opacity ou le tracé du trait', () => {
    for (const nom of ['ticket-balance', 'addition-balance', 'bon-balance', 'bon-pop', 'bon-fin', 'enseigne-pose', 'craie-ecrit', 'ardoise-tuto']) {
      const m = tout.match(new RegExp(`@keyframes ${nom} \\{(.*)\\}\\s*$`, 'm'));
      expect(m, nom).not.toBeNull();
      const props = new Set(m![1]!.match(/[a-z-]+(?=:)/g));
      for (const p of props) expect(['transform', 'opacity', 'stroke-dashoffset'], `${nom} : ${p}`).toContain(p);
    }
  });
});

describe('composants génériques retirés', () => {
  it('plus de bouton bonbon, de pastille arrondie, de carte de menu ni de bulle crème', () => {
    expect(tout).not.toMatch(/\.btn-rouge|\.btn-creme|\.btn-rond|\.pastille|\.carte-menu|\.bulle|\.tuto-bulle|\.logo-ruban/);
    const sources = ['titre', 'carte', 'boutique', 'reglages', 'resultat', 'jeu', 'recuperation', 'transfert'].map((n) => lire(`../src/ui/screens/${n}.ts`)).join('\n')
      + lire('../src/ui/jeu/vue.ts') + lire('../src/ui/jeu/tutoriel.ts');
    expect(sources).not.toMatch(/btn-rouge|btn-creme|btn-rond|pastille|carte-menu|'bulle|tuto-bulle/);
  });

  it('aucun filtre de flou, aucun backdrop-filter en plein écran', () => {
    expect(css.ecrans + css.ui + css.base + css.matieres + css.boutons).not.toMatch(/blur\(|backdrop-filter/);
  });

  it('plus de pilule : aucun rayon de 99 px dans l’habillage des menus et du HUD', () => {
    expect(css.ui + css.boutons + css.ecrans + css.matieres).not.toMatch(/border-radius: 99px/);
    expect(css.jeu).not.toMatch(/\.(hud|etiquette|souche|bon|coupdefeu|combo-valeur|tuto-ardoise)[^{]*\{[^}]*border-radius: (99|[2-9]\d)px/);
  });
});

describe('lettrage : Lobster embarquée', () => {
  it('Lobster pour les titres, en woff2 latin et latin étendu seulement, licence OFL à côté', () => {
    expect(css.base).toMatch(/--titre: 'Lobster'/);
    const fichiers = readdirSync(chemin('../src/polices/lobster/')).sort();
    expect(fichiers).toEqual(['OFL.txt', 'lobster-latin-400-normal.woff2', 'lobster-latin-ext-400-normal.woff2']);
    expect(lire('../src/polices/lobster/OFL.txt')).toMatch(/SIL Open Font License, Version 1\.1/);
    const urls = [...css.polices.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]!);
    expect(urls).toHaveLength(2);
    for (const u of urls) {
      expect(u).toMatch(/^\.\.\/polices\/lobster\/lobster-latin(-ext)?-400-normal\.woff2$/);
      expect(existsSync(chemin(`../src/styles/${u}`))).toBe(true);
    }
    expect(tout + lire('../index.html') + lire('../src/main.ts')).not.toMatch(/fonts\.googleapis|fonts\.gstatic|Lilita/);
  });

  it('le titre du jeu, les titres d’ardoise et le verbe des tickets sont en Lobster ; les chiffres restent en Nunito', () => {
    expect(css.ecrans).toMatch(/\.enseigne-nom \{[^}]*var\(--titre\)/);
    expect(css.matieres).toMatch(/\.ardoise-titre \{[^}]*var\(--titre\)/);
    expect(css.boutons).toMatch(/\.ticket-verbe \{[^}]*var\(--titre\)/);
    expect(css.ui).toMatch(/\.hud-valeur \{[^}]*var\(--texte\)/);
  });
});
