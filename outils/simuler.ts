import { NIVEAUX } from '../src/core/content/niveaux';
import { creerPartie } from '../src/core/sim/etat';
import { jouerPartie } from '../src/core/bot/bot';
import { bilan } from '../src/core/sim/score';

const reaction = Number(process.argv[2] ?? 0.45);
for (const n of NIVEAUX) {
  const res = [1, 2, 3, 4, 5].map((g) => bilan(jouerPartie(creerPartie(n, {}, n.graine * 7 + g), { reaction })));
  const pieces = res.map((r) => r.pieces);
  console.log(n.id.padEnd(9), 'pièces', pieces.join(','), 'perdus', res.map((r) => r.perdus).join(','), 'étoiles', res.map((r) => r.etoiles).join(''), 'seuils', n.etoiles.join('/'));
}
