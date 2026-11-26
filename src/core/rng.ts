/** Générateur pseudo-aléatoire déterministe (mulberry32), sérialisable. */
export interface Rng {
  etat: number;
}

export function creerRng(graine: number): Rng {
  return { etat: graine >>> 0 };
}

export function aleatoire(r: Rng): number {
  r.etat = (r.etat + 0x6d2b79f5) >>> 0;
  let t = r.etat;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function entre(r: Rng, min: number, max: number): number {
  return min + aleatoire(r) * (max - min);
}

export function choisir<T>(r: Rng, liste: readonly T[]): T {
  if (liste.length === 0) throw new Error('Liste vide');
  return liste[Math.floor(aleatoire(r) * liste.length)] as T;
}

export function choisirPondere<T extends { poids: number }>(r: Rng, liste: readonly T[]): T {
  const total = liste.reduce((s, x) => s + x.poids, 0);
  let v = aleatoire(r) * total;
  for (const x of liste) {
    v -= x.poids;
    if (v <= 0) return x;
  }
  return liste[liste.length - 1] as T;
}
