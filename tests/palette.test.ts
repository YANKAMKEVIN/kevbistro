import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIEUX } from '../src/core/content/lieux';
import { type Deficiency, contrast, deltaE, hex, simulate } from './support/vision';

const lire = (chemin: string): string => readFileSync(new URL(chemin, import.meta.url), 'utf8');
const base = lire('../src/styles/base.css');
const ui = lire('../src/styles/ui.css');
const jeu = lire('../src/styles/jeu.css');
const ecrans = lire('../src/styles/ecrans.css');
const boutons = lire('../src/styles/boutons.css');

const jeton = (nom: string) => {
  const m = base.match(new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${nom}`);
  return hex(m[1]!);
};
const BLANC = hex('#ffffff');
/** Anneau de cuisson en cours (jaune), codé en dur dans jeu.css. */
const CUISSON = hex('#ffd25a');
const DALTONISMES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('la planche : rouge vichy, nappe, ardoise, moutarde', () => {
    expect(jeton('vichy')).toEqual(hex('#c0392b'));
    expect(jeton('nappe')).toEqual(hex('#f7f1e3'));
    expect(jeton('ardoise')).toEqual(hex('#2b2b2b'));
    expect(jeton('moutarde')).toEqual(hex('#f2a81d'));
  });

  it('le texte blanc tient sur la couleur d’action', () => {
    expect(contrast(BLANC, jeton('vichy'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(BLANC, jeton('ardoise'))).toBeGreaterThanOrEqual(4.5);
  });

  it('l’encre d’ardoise tient sur le papier, la nappe et les pastilles colorées', () => {
    for (const fond of ['nappe', 'papier', 'papier-ombre', 'menthe', 'moutarde'] as const) {
      expect(contrast(jeton('encre'), jeton(fond)), `encre sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const fond of ['nappe', 'papier'] as const) {
      expect(contrast(jeton('encre-douce'), jeton(fond)), `encre douce sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(jeton('vichy'), jeton(fond)), `rouge vichy sur ${fond}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(jeton('vichy-fonce'), jeton(fond)), `vichy foncé sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('la craie tient sur l’ardoise : blanche, douce, moutarde et rouge', () => {
    for (const craie of ['craie', 'craie-douce', 'moutarde', 'craie-rouge'] as const) {
      expect(contrast(jeton(craie), jeton('ardoise')), `${craie} sur ardoise`).toBeGreaterThanOrEqual(4.5);
    }
    // Le rouge vichy pur, lui, ne se lit pas sur l'ardoise : on y écrit à la craie rouge.
    expect(contrast(jeton('vichy'), jeton('ardoise'))).toBeLessThan(4.5);
    expect(boutons + ecrans + jeu + ui).not.toMatch(/\.(ardoise|btn-craie|tuto-ardoise|menu-pause)[^{}]*\{[^}]*color: var\(--vichy\)/);
  });

  it('papier crème plutôt que blanc pur, ardoise plutôt que noir pur', () => {
    expect(base).not.toMatch(/--(nappe|papier|craie):\s*#fff(fff)?\s*;/i);
    expect(base).not.toMatch(/--(encre|ardoise):\s*#000(000)?\s*;/i);
  });

  it('aucun texte blanc sur menthe ou sur moutarde (2,4:1 et 2,0:1)', () => {
    expect(contrast(BLANC, jeton('menthe'))).toBeLessThan(4.5);
    expect(contrast(BLANC, jeton('moutarde'))).toBeLessThan(4.5);
    expect(boutons + ui).not.toMatch(/\.btn-vert|\.btn-moutarde/);
    expect(ecrans).toMatch(/\.badge-max \{[^}]*color: var\(--encre\)/);
    expect(jeu).toMatch(/\.combo\.actif \.combo-valeur \{[^}]*color: var\(--encre\)/);
  });
});

describe('palette : une seule couleur d’action', () => {
  it('deux formes de bouton seulement : le ticket (verbe en rouge vichy) et la ligne de craie', () => {
    const formes = new Set([...boutons.matchAll(/^\.btn-([a-z]+)[ .:{]/gm)].map((m) => m[1]));
    expect([...formes].sort()).toEqual(['ardoisine', 'craie', 'ticket']);
    expect(boutons).toMatch(/\.ticket-verbe \{[^}]*color: var\(--vichy\)/);
    expect(boutons).toMatch(/\.btn-craie \{[^}]*color: var\(--craie\)/);
  });

  it('le Toit porte le même rouge vichy que les tickets', () => {
    expect(hex(LIEUX[0]!.couleur)).toEqual(jeton('vichy'));
    expect(hex(LIEUX[1]!.couleur)).toEqual(jeton('moutarde'));
  });
});

describe('palette : daltonisme (ΔE ≥ 10 entre deux couleurs qui portent une règle)', () => {
  const paires: ReadonlyArray<readonly [string, ReturnType<typeof hex>, ReturnType<typeof hex>]> = [
    ['cuit à point (menthe) / va brûler (rouge vichy)', jeton('menthe'), jeton('vichy')],
    ['en cuisson (jaune) / cuit à point (menthe)', CUISSON, jeton('menthe')],
    ['en cuisson (jaune) / va brûler (rouge vichy)', CUISSON, jeton('vichy')],
    ['brûlé (anneau sombre) / cuit à point', hex('#3a2a22'), jeton('menthe')],
    ['palier acquis (moutarde) / à acheter (ardoise nue)', jeton('moutarde'), jeton('ardoise')],
    ['Le Toit / Le Marché', hex(LIEUX[0]!.couleur), hex(LIEUX[1]!.couleur)],
    ['Le Marché / La Gare', hex(LIEUX[1]!.couleur), hex(LIEUX[2]!.couleur)],
    ['Le Toit / La Gare', hex(LIEUX[0]!.couleur), hex(LIEUX[2]!.couleur)],
  ];
  for (const [nom, a, b] of paires) {
    it(nom, () => {
      for (const d of DALTONISMES) expect(deltaE(simulate(a, d), simulate(b, d)), d).toBeGreaterThanOrEqual(10);
    });
  }

  it('la jauge de patience (du vert au rouge) reste lisible, et sa longueur dit la même chose', () => {
    const hsl = (teinte: number): ReturnType<typeof hex> => {
      // hsl(teinte 70% 48%), comme dans jeu.css
      const [s, l] = [0.7, 0.48];
      const a = s * Math.min(l, 1 - l);
      const f = (n: number): number => { const k = (n + teinte / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
      return [f(0), f(8), f(4)];
    };
    for (const d of DALTONISMES) expect(deltaE(simulate(hsl(120), d), simulate(hsl(0), d)), d).toBeGreaterThanOrEqual(10);
    expect(jeu).toMatch(/\.jauge i \{[^}]*transform: translateX\(calc\(\(var\(--r, 1\) - 1\) \* 100%\)\)/);
  });
});

describe('palette : jamais la couleur seule', () => {
  it('la cuisson porte un signe : coche quand c’est prêt, « ! » quand ça va brûler', () => {
    expect(jeu).toMatch(/\.emp\[data-etat='pret'\]::after \{[^}]*url\("data:image\/svg\+xml/);
    expect(jeu).toMatch(/\.emp\.danger::after \{ content: '!'/);
  });

  it('un palier d’amélioration acquis est marqué d’un point, une commande servie d’une coche', () => {
    expect(ecrans).toMatch(/\.pips i\.on::after \{/);
    expect(jeu).toMatch(/\.coche::after \{/);
  });
});
