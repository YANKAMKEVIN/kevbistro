import type { Stockage } from '../core/save/sauvegarde';
import { stockageMemoire } from '../core/save/sauvegarde';

/** localStorage si disponible (navigation privée, iframe…), sinon mémoire. */
export function stockageNavigateur(): Stockage {
  try {
    const cle = '__kevbistro_test__';
    localStorage.setItem(cle, '1');
    localStorage.removeItem(cle);
    return localStorage;
  } catch {
    return stockageMemoire();
  }
}
