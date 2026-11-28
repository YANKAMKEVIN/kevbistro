/**
 * Faux Web Audio pour les tests : enregistre chaque nœud créé, ses connexions, ses départs et
 * arrêts, sans produire de son. Suffisant pour vérifier quels sons jouent et quand.
 */

class Param {
  value = 0;
  readonly valeurs: number[] = [];
  setValueAtTime(v: number): this { this.valeurs.push(v); this.value = v; return this; }
  linearRampToValueAtTime(v: number): this { this.valeurs.push(v); return this; }
  exponentialRampToValueAtTime(v: number): this { this.valeurs.push(v); return this; }
}

export class Noeud {
  cible: Noeud | null = null;
  constructor(readonly ctx: FauxContexte, readonly genre: string) {}
  connect<T extends Noeud>(n: T): T { this.cible = n; return n; }
  disconnect(): void { this.cible = null; }
}

export class Gain extends Noeud {
  readonly gain = new Param();
  constructor(ctx: FauxContexte) { super(ctx, 'gain'); }
}

export class Oscillateur extends Noeud {
  type: OscillatorType = 'sine';
  readonly frequency = new Param();
  debut: number | null = null;
  fin: number | null = null;
  constructor(ctx: FauxContexte) { super(ctx, 'oscillateur'); }
  start(t = 0): void { this.debut = t; }
  stop(t = 0): void { this.fin = t; }
  /** Fréquence de départ (avant glissando). */
  get freq(): number { return this.frequency.valeurs[0] ?? this.frequency.value; }
}

export class SourceTampon extends Noeud {
  buffer: Tampon | null = null;
  debut: number | null = null;
  duree: number | null = null;
  decalage = 0;
  constructor(ctx: FauxContexte) { super(ctx, 'tampon'); }
  start(t = 0, decalage = 0, duree?: number): void { this.debut = t; this.decalage = decalage; this.duree = duree ?? null; }
}

export class Filtre extends Noeud {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new Param();
  readonly Q = new Param();
  constructor(ctx: FauxContexte) { super(ctx, 'filtre'); }
}

export class Tampon {
  private readonly donnees: Float32Array;
  constructor(readonly numberOfChannels: number, readonly length: number, readonly sampleRate: number) {
    this.donnees = new Float32Array(length);
  }
  get duration(): number { return this.length / this.sampleRate; }
  getChannelData(): Float32Array { return this.donnees; }
}

export class FauxContexte {
  static instances: FauxContexte[] = [];
  currentTime = 0;
  state: AudioContextState = 'running';
  readonly sampleRate = 44_100;
  readonly destination = new Noeud(this, 'destination');
  readonly gains: Gain[] = [];
  readonly oscillateurs: Oscillateur[] = [];
  readonly sources: SourceTampon[] = [];
  readonly tampons: Tampon[] = [];
  suspensions = 0;
  reprises = 0;

  constructor() { FauxContexte.instances.push(this); }

  createGain(): Gain { const g = new Gain(this); this.gains.push(g); return g; }
  createOscillator(): Oscillateur { const o = new Oscillateur(this); this.oscillateurs.push(o); return o; }
  createBufferSource(): SourceTampon { const s = new SourceTampon(this); this.sources.push(s); return s; }
  createBiquadFilter(): Filtre { return new Filtre(this); }
  createBuffer(canaux: number, n: number, taux: number): Tampon { const t = new Tampon(canaux, n, taux); this.tampons.push(t); return t; }
  suspend(): Promise<void> { this.suspensions++; this.state = 'suspended'; return Promise.resolve(); }
  resume(): Promise<void> { this.reprises++; this.state = 'running'; return Promise.resolve(); }

  /** Le gain maître (premier créé) et le bus de musique (second), tels que les crée `deverrouiller`. */
  get maitre(): Gain | undefined { return this.gains[0]; }
  get busMusique(): Gain | undefined { return this.gains[1]; }

  /** Vrai si le nœud aboutit au bus de musique. */
  estMusique(n: Noeud): boolean {
    for (let c: Noeud | null = n; c; c = c.cible) if (c === this.busMusique) return true;
    return false;
  }

  /** Nombre total de sons démarrés (oscillateurs + extraits de bruit). */
  get departs(): number {
    return this.oscillateurs.filter((o) => o.debut !== null).length + this.sources.filter((s) => s.debut !== null).length;
  }

  bruitages(): Oscillateur[] { return this.oscillateurs.filter((o) => !this.estMusique(o)); }
  notesMusique(): Oscillateur[] { return this.oscillateurs.filter((o) => this.estMusique(o)); }

  oublier(): void {
    this.oscillateurs.length = 0;
    this.sources.length = 0;
  }
}

/** Installe le faux contexte sur window ; renvoie une fonction qui le retire. */
export function installerFauxAudio(): () => void {
  FauxContexte.instances = [];
  const w = window as unknown as { AudioContext?: unknown };
  const avant = w.AudioContext;
  w.AudioContext = FauxContexte;
  return () => { w.AudioContext = avant; };
}
