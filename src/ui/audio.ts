/** Sons et musique entièrement synthétisés (Web Audio), aucun fichier audio. */

export type Son =
  | 'pose' | 'grille' | 'cuit' | 'brule' | 'servi' | 'piece' | 'colere' | 'erreur'
  | 'poubelle' | 'coupDeFeu' | 'flamme' | 'clic' | 'etoile' | 'victoire' | 'defaite' | 'arrivee' | 'achat';

const NOTES: Record<string, number> = {};
['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].forEach((n, i) => {
  for (let o = 1; o <= 6; o++) NOTES[`${n}${o}`] = 440 * 2 ** ((i - 9) / 12 + (o - 4));
});
const f = (n: string): number => NOTES[n] ?? 440;

/** Grilles d'accords (jazz manouche / bistrot) par lieu. */
const GRILLES: Record<string, string[][]> = {
  toit: [['D3', 'F3', 'A3', 'C4'], ['G2', 'B2', 'D3', 'F3'], ['C3', 'E3', 'G3', 'B3'], ['A2', 'C#3', 'E3', 'G3']],
  marche: [['A2', 'C3', 'E3', 'G3'], ['F2', 'A2', 'C3', 'E3'], ['D3', 'F3', 'A3', 'C4'], ['E2', 'G#2', 'B2', 'D3']],
  gare: [['F3', 'A3', 'C4', 'E4'], ['D3', 'F3', 'A3', 'C4'], ['G2', 'B2', 'D3', 'F3'], ['C3', 'E3', 'G3', 'B3']],
};

export class Audio {
  private ctx: AudioContext | null = null;
  private maitre: GainNode | null = null;
  private busMusique: GainNode | null = null;
  private minuteur: number | null = null;
  private pas = 0;
  private lieu = 'toit';
  private tempo = 110;
  private intense = false;
  /** Bruit blanc partagé (2 s) : chaque bruitage en lit un extrait au lieu d'allouer un nouveau tampon. */
  private tamponBruit: AudioBuffer | null = null;
  sons = true;
  musique = true;

  /** À appeler après un geste de l'utilisateur. */
  deverrouiller(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.maitre = this.ctx.createGain();
    this.maitre.gain.value = 0.6;
    this.maitre.connect(this.ctx.destination);
    this.busMusique = this.ctx.createGain();
    this.busMusique.gain.value = 0.32;
    this.busMusique.connect(this.maitre);
  }

  suspendre(oui: boolean): void {
    if (!this.ctx) return;
    void (oui ? this.ctx.suspend() : this.ctx.resume());
  }

  private ton(freq: number, duree: number, o: { type?: OscillatorType; vol?: number; glisse?: number; delai?: number; bus?: AudioNode } = {}): void {
    if (!this.ctx || !this.maitre) return;
    const t = this.ctx.currentTime + (o.delai ?? 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.glisse) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.glisse), t + duree);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.3, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(g).connect(o.bus ?? this.maitre);
    osc.start(t);
    osc.stop(t + duree + 0.02);
  }

  private bruit(duree: number, o: { vol?: number; freq?: number; q?: number; delai?: number; type?: BiquadFilterType } = {}): void {
    if (!this.ctx || !this.maitre) return;
    const t = this.ctx.currentTime + (o.delai ?? 0);
    const buf = this.bruitBlanc(this.ctx);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filtre = this.ctx.createBiquadFilter();
    filtre.type = o.type ?? 'bandpass';
    filtre.frequency.value = o.freq ?? 2000;
    filtre.Q.value = o.q ?? 1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    src.connect(filtre).connect(g).connect(this.maitre);
    // Extrait pris à un endroit au hasard du tampon pour que deux bruits successifs ne sonnent pas pareil.
    const d = Math.min(duree, buf.duration);
    src.start(t, Math.random() * Math.max(0, buf.duration - d), d);
  }

  private bruitBlanc(ctx: AudioContext): AudioBuffer {
    if (this.tamponBruit && this.tamponBruit.sampleRate === ctx.sampleRate) return this.tamponBruit;
    const n = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.tamponBruit = buf;
    return buf;
  }

  /** `combo` : pour les pièces, la note monte d'un ton par client servi d'affilée (jusqu'à une quinte). */
  jouer(s: Son, combo = 1): void {
    if (!this.sons || !this.ctx) return;
    const monte = 2 ** (Math.min(Math.max(combo - 1, 0), 4) * 2 / 12);
    switch (s) {
      case 'clic': this.ton(f('E5'), 0.06, { type: 'triangle', vol: 0.18 }); break;
      case 'pose': this.ton(f('G4'), 0.08, { type: 'triangle', vol: 0.25, glisse: 1.5 }); this.bruit(0.05, { freq: 3000, vol: 0.08 }); break;
      case 'grille': this.bruit(0.5, { freq: 5000, q: 0.6, vol: 0.12, type: 'highpass' }); break;
      case 'cuit': this.ton(f('A5'), 0.12, { type: 'sine', vol: 0.2 }); this.ton(f('E6'), 0.18, { type: 'sine', vol: 0.15, delai: 0.07 }); break;
      case 'brule': this.ton(f('C3'), 0.4, { type: 'sawtooth', vol: 0.12, glisse: 0.6 }); this.bruit(0.4, { freq: 800, vol: 0.12 }); break;
      case 'servi': this.ton(f('C5'), 0.1, { type: 'triangle', vol: 0.25 }); this.ton(f('G5'), 0.16, { type: 'triangle', vol: 0.22, delai: 0.06 }); break;
      case 'piece':
        this.ton(f('B5') * monte, 0.08, { type: 'square', vol: 0.09 });
        this.ton(f('E6') * monte, 0.3, { type: 'square', vol: 0.08, delai: 0.07 });
        this.ton(4186 * monte, 0.5, { type: 'sine', vol: 0.06, delai: 0.07 });
        break;
      case 'colere': this.ton(f('A2'), 0.35, { type: 'sawtooth', vol: 0.16, glisse: 0.7 }); this.ton(f('D#3'), 0.35, { type: 'sawtooth', vol: 0.1, glisse: 0.7 }); break;
      case 'erreur': this.ton(f('D3'), 0.12, { type: 'square', vol: 0.08 }); break;
      case 'poubelle': this.bruit(0.25, { freq: 400, vol: 0.25, type: 'lowpass' }); this.ton(f('E3'), 0.15, { type: 'triangle', vol: 0.15, glisse: 0.5 }); break;
      case 'coupDeFeu':
        this.bruit(1.2, { freq: 600, q: 0.4, vol: 0.35, type: 'lowpass' });
        ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => this.ton(f(n), 0.25, { type: 'sawtooth', vol: 0.1, delai: i * 0.06 }));
        break;
      case 'flamme': ['G4', 'B4', 'D5'].forEach((n, i) => this.ton(f(n), 0.2, { type: 'triangle', vol: 0.15, delai: i * 0.05 })); break;
      case 'etoile': this.ton(f('E6'), 0.4, { type: 'sine', vol: 0.2 }); this.ton(f('B6'), 0.5, { type: 'sine', vol: 0.1, delai: 0.05 }); break;
      case 'victoire': ['C5', 'E5', 'G5', 'C6', 'G5', 'C6'].forEach((n, i) => this.ton(f(n), 0.3, { type: 'triangle', vol: 0.18, delai: i * 0.11 })); break;
      case 'defaite': ['G4', 'F#4', 'F4', 'E4'].forEach((n, i) => this.ton(f(n), 0.45, { type: 'triangle', vol: 0.18, delai: i * 0.22 })); break;
      case 'arrivee': this.ton(f('A5'), 0.5, { type: 'sine', vol: 0.12 }); this.ton(f('E6'), 0.6, { type: 'sine', vol: 0.06, delai: 0.01 }); break;
      case 'achat': ['E5', 'A5', 'C#6'].forEach((n, i) => this.ton(f(n), 0.2, { type: 'square', vol: 0.07, delai: i * 0.07 })); break;
    }
  }

  /** Musique de fond procédurale (contrebasse en walking bass, accords swing, petit charleston). */
  lancerMusique(lieu: string, tempo: number): void {
    this.lieu = lieu;
    this.tempo = tempo;
    if (this.minuteur !== null || !this.ctx) return;
    this.pas = 0;
    const tick = (): void => {
      this.jouerPas();
      const croche = 60 / (this.tempo * (this.intense ? 1.18 : 1)) / 2;
      this.minuteur = window.setTimeout(tick, croche * 1000);
    };
    tick();
  }

  arreterMusique(): void {
    if (this.minuteur !== null) window.clearTimeout(this.minuteur);
    this.minuteur = null;
  }

  intensite(oui: boolean): void {
    this.intense = oui;
  }

  private jouerPas(): void {
    // Contexte suspendu (onglet caché) : son horloge est figée, programmer des notes les empilerait
    // toutes au même instant et elles partiraient d'un coup au retour.
    if (!this.musique || !this.ctx || !this.busMusique || this.ctx.state !== 'running') {
      this.pas++;
      return;
    }
    const bus = this.busMusique;
    const grille = GRILLES[this.lieu] ?? GRILLES['toit']!;
    const mesure = Math.floor(this.pas / 8) % grille.length;
    const accord = grille[mesure]!;
    const temps = this.pas % 8;
    const croche = 60 / this.tempo / 2;
    if (temps % 2 === 0) {
      const basse = accord[[0, 1, 2, 1][temps / 2] ?? 0]!;
      this.ton(f(basse) / 2, croche * 1.8, { type: 'triangle', vol: 0.32, bus });
    }
    if (temps === 2 || temps === 6) accord.forEach((n) => this.ton(f(n), croche * 0.9, { type: 'square', vol: 0.025, bus }));
    if (temps === 3 || temps === 7) accord.slice(1).forEach((n) => this.ton(f(n) * 2, croche * 0.5, { type: 'triangle', vol: 0.03, bus }));
    if (this.intense || temps % 2 === 1) this.bruit(0.04, { freq: 8000, vol: this.intense ? 0.05 : 0.03, type: 'highpass' });
    if (this.pas % 16 === 12) {
      const mel = accord[3]!;
      this.ton(f(mel) * 2, croche * 2, { type: 'sine', vol: 0.05, bus });
    }
    this.pas++;
  }
}

export const audio = new Audio();
