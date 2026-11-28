// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Audio } from '../src/ui/audio';
import type { Son } from '../src/ui/audio';
import { FauxContexte, installerFauxAudio } from './faux-audio';

const TOUS: Son[] = ['pose', 'grille', 'cuit', 'brule', 'servi', 'piece', 'colere', 'erreur', 'poubelle', 'coupDeFeu', 'flamme', 'clic', 'etoile', 'victoire', 'defaite', 'arrivee', 'achat'];
const note = (n: number): number => 440 * 2 ** (n / 12);
const DO5 = note(3);
const SOL5 = note(10);
const SI5 = note(14);

let retirer: () => void;
beforeEach(() => {
  retirer = installerFauxAudio();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  retirer();
});

function pret(): { a: Audio; ctx: FauxContexte } {
  const a = new Audio();
  a.deverrouiller();
  const ctx = FauxContexte.instances.at(-1)!;
  return { a, ctx };
}

/** Avance l'horloge du faux contexte et les minuteurs ensemble. */
function avancer(ctx: FauxContexte, secondes: number, pas = 0.05): void {
  for (let t = 0; t < secondes - 1e-9; t += pas) {
    if (ctx.state === 'running') ctx.currentTime += pas;
    vi.advanceTimersByTime(pas * 1000);
  }
}

describe('Audio : déverrouillage', () => {
  it('aucun contexte ni son avant le premier geste du joueur', () => {
    const a = new Audio();
    a.jouer('servi');
    a.lancerMusique('toit', 110);
    vi.advanceTimersByTime(5000);
    expect(FauxContexte.instances).toHaveLength(0);
  });

  it('un seul contexte, même après plusieurs gestes ; les suivants le relancent', () => {
    const { a, ctx } = pret();
    a.deverrouiller();
    a.deverrouiller();
    expect(FauxContexte.instances).toHaveLength(1);
    expect(ctx.reprises).toBe(2);
    expect(ctx.maitre?.cible).toBe(ctx.destination);
    expect(ctx.busMusique?.cible).toBe(ctx.maitre);
  });

  it('navigateur sans Web Audio : aucune exception', () => {
    retirer();
    const w = window as unknown as { AudioContext?: unknown };
    const avant = w.AudioContext;
    w.AudioContext = undefined;
    const a = new Audio();
    expect(() => { a.deverrouiller(); a.jouer('servi'); a.lancerMusique('toit', 110); a.suspendre(true); }).not.toThrow();
    w.AudioContext = avant;
  });
});

describe('Audio : quels sons jouent', () => {
  it('« servi » : deux notes, do puis sol, la seconde légèrement décalée', () => {
    const { a, ctx } = pret();
    ctx.currentTime = 10;
    a.jouer('servi');
    const [n1, n2] = ctx.oscillateurs;
    expect(ctx.oscillateurs).toHaveLength(2);
    expect(n1!.freq).toBeCloseTo(DO5, 1);
    expect(n2!.freq).toBeCloseTo(SOL5, 1);
    expect(n1!.debut).toBeCloseTo(10);
    expect(n2!.debut).toBeCloseTo(10.06);
    expect(ctx.estMusique(n1!)).toBe(false);
  });

  it('« pièce » : la note monte avec le combo, plafonnée à une quinte', () => {
    const freqs = [1, 2, 3, 5, 12].map((combo) => {
      const { a, ctx } = pret();
      a.jouer('piece', combo);
      return ctx.oscillateurs[0]!.freq;
    });
    expect(freqs[0]).toBeCloseTo(SI5, 1);
    expect(freqs[1]! / freqs[0]!).toBeCloseTo(2 ** (2 / 12), 4);
    expect(freqs[2]! / freqs[0]!).toBeCloseTo(2 ** (4 / 12), 4);
    expect(freqs[3]! / freqs[0]!).toBeCloseTo(2 ** (8 / 12), 4);
    expect(freqs[4]).toBeCloseTo(freqs[3]!, 4);
  });

  it.each(TOUS)('« %s » produit au moins un son, et chaque son s’arrête de lui-même', (son) => {
    const { a, ctx } = pret();
    ctx.currentTime = 3;
    a.jouer(son);
    expect(ctx.departs).toBeGreaterThan(0);
    for (const o of ctx.oscillateurs) {
      expect(o.debut).toBeGreaterThanOrEqual(3);
      expect(o.fin, 'oscillateur jamais arrêté').not.toBeNull();
      expect(o.fin!).toBeGreaterThan(o.debut!);
      expect(o.fin! - o.debut!).toBeLessThan(2);
    }
    for (const s of ctx.sources) {
      expect(s.duree, 'bruit sans durée').not.toBeNull();
      expect(s.decalage + s.duree!).toBeLessThanOrEqual(s.buffer!.duration + 1e-9);
    }
  });

  it('les bruits partagent un seul tampon, quel que soit leur nombre', () => {
    const { a, ctx } = pret();
    for (let i = 0; i < 50; i++) { a.jouer('grille'); a.jouer('poubelle'); a.jouer('brule'); }
    expect(ctx.sources).toHaveLength(150);
    expect(ctx.tampons).toHaveLength(1);
    expect(new Set(ctx.sources.map((s) => s.buffer)).size).toBe(1);
  });
});

describe('Audio : coupure du son', () => {
  it('bruitages coupés : aucun son, pour aucun type', () => {
    const { a, ctx } = pret();
    a.sons = false;
    for (const s of TOUS) a.jouer(s, 3);
    expect(ctx.departs).toBe(0);
  });

  it('bruitages coupés : la musique continue', () => {
    const { a, ctx } = pret();
    a.sons = false;
    a.lancerMusique('toit', 110);
    avancer(ctx, 2);
    expect(ctx.notesMusique().length).toBeGreaterThan(0);
    expect(ctx.bruitages()).toHaveLength(0);
    a.arreterMusique();
  });

  it('musique coupée : plus aucune note, puis elle reprend quand on la rallume', () => {
    const { a, ctx } = pret();
    a.musique = false;
    a.lancerMusique('marche', 120);
    avancer(ctx, 3);
    expect(ctx.departs).toBe(0);
    a.musique = true;
    avancer(ctx, 1);
    expect(ctx.notesMusique().length).toBeGreaterThan(0);
    a.arreterMusique();
  });

  it('musique coupée : les bruitages jouent toujours', () => {
    const { a, ctx } = pret();
    a.musique = false;
    a.jouer('servi');
    expect(ctx.bruitages()).toHaveLength(2);
  });
});

describe('Audio : musique et onglet caché', () => {
  it('lancer la musique deux fois ne la double pas', () => {
    const une = pret();
    une.a.lancerMusique('toit', 110);
    avancer(une.ctx, 4);
    une.a.arreterMusique();
    const deux = pret();
    deux.a.lancerMusique('toit', 110);
    deux.a.lancerMusique('toit', 110);
    deux.a.lancerMusique('gare', 110);
    avancer(deux.ctx, 4);
    deux.a.arreterMusique();
    expect(deux.ctx.departs).toBe(une.ctx.departs);
  });

  it('arrêter la musique arrête vraiment la programmation', () => {
    const { a, ctx } = pret();
    a.lancerMusique('toit', 110);
    avancer(ctx, 1);
    a.arreterMusique();
    ctx.oublier();
    avancer(ctx, 5);
    expect(ctx.departs).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('onglet caché : contexte suspendu, aucune note programmée pendant l’absence', () => {
    const { a, ctx } = pret();
    a.lancerMusique('toit', 110);
    avancer(ctx, 1);
    a.suspendre(true);
    expect(ctx.state).toBe('suspended');
    ctx.oublier();
    avancer(ctx, 30);
    expect(ctx.departs).toBe(0);
    a.arreterMusique();
  });

  it('retour d’onglet : rien ne s’est accumulé, la musique repart au rythme normal', () => {
    const { a, ctx } = pret();
    a.lancerMusique('toit', 110);
    avancer(ctx, 2);
    const parSeconde = ctx.departs / 2;
    a.suspendre(true);
    avancer(ctx, 60);
    a.suspendre(false);
    expect(ctx.state).toBe('running');
    const reprise = ctx.currentTime;
    avancer(ctx, 0.3);
    // Pas de rafale : tout ce qui sonne dans les 300 ms qui suivent le retour (y compris des notes
    // qui auraient été programmées pendant l'absence) reste au débit normal.
    const dansFenetre = [...ctx.oscillateurs, ...ctx.sources].filter((n) => n.debut !== null && n.debut >= reprise - 1e-9 && n.debut < reprise + 0.3);
    expect(dansFenetre.length).toBeLessThanOrEqual(Math.ceil(parSeconde * 0.3) + 6);
    // Et sur une seconde complète, le même débit qu'avant l'absence.
    ctx.oublier();
    avancer(ctx, 2);
    expect(ctx.departs / 2).toBeCloseTo(parSeconde, -1);
    a.arreterMusique();
  });

  it('un seul minuteur de musique à la fois, même après plusieurs allers-retours d’onglet', () => {
    const { a, ctx } = pret();
    a.lancerMusique('toit', 110);
    for (let i = 0; i < 10; i++) {
      a.suspendre(true);
      avancer(ctx, 0.5);
      a.suspendre(false);
      avancer(ctx, 0.5);
    }
    expect(vi.getTimerCount()).toBe(1);
    a.arreterMusique();
  });

  it('coup de feu : le tempo accélère et le charleston joue sur chaque croche', () => {
    const calme = pret();
    calme.a.lancerMusique('toit', 110);
    avancer(calme.ctx, 4);
    calme.a.arreterMusique();
    const intense = pret();
    intense.a.intensite(true);
    intense.a.lancerMusique('toit', 110);
    avancer(intense.ctx, 4);
    intense.a.arreterMusique();
    expect(intense.ctx.sources.length).toBeGreaterThan(calme.ctx.sources.length * 1.8);
  });
});
