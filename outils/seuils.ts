import { NIVEAUX } from '../src/core/content/niveaux';
import { creerPartie } from '../src/core/sim/etat';
import { jouerPartie } from '../src/core/bot/bot';
import { readFileSync, writeFileSync } from 'node:fs';

// Recalcule les seuils d'étoiles à partir d'un bot expert (réaction 0,45 s, sans amélioration).
const r5 = (x: number): number => Math.round(x / 5) * 5;
let src = readFileSync('src/core/content/niveaux.ts', 'utf8');
for (const n of NIVEAUX) {
  const vals = Array.from({ length: 12 }, (_, g) => jouerPartie(creerPartie(n, {}, n.graine * 13 + g), { reaction: 0.45 }).pieces);
  const moy = vals.reduce((s, v) => s + v, 0) / vals.length;
  const seuils = [r5(moy * 0.45), r5(moy * 0.65), r5(moy * 0.82)];
  const re = new RegExp(`(id: '${n.id}'[\\s\\S]*?etoiles: )\\[[^\\]]*\\]`);
  src = src.replace(re, `$1[${seuils.join(', ')}]`);
  console.log(n.id, Math.round(moy), seuils.join('/'));
}
writeFileSync('src/core/content/niveaux.ts', src);
