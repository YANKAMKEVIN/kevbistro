import { nomExport } from '../../core/save/recuperation';
import { importer, lireImport, messageRefus, TAILLE_MAX_IMPORT, texteExport } from '../../core/save/transfert';
import type { App } from '../app';
import { audio } from '../audio';
import { h } from '../dom';
import { ligneCraie } from '../habillage/craie';
import { telecharger } from './recuperation';

/** Lit le texte d'un fichier choisi par le joueur (null si la lecture échoue). */
async function lireFichier(f: File): Promise<string | null> {
  try {
    return await f.text();
  } catch {
    return null;
  }
}

/**
 * Encart des réglages « Ma partie » : exporter la partie dans un fichier, ou en importer une
 * (changer d'appareil, reprendre une copie). L'import demande confirmation et garde la partie
 * actuelle en copie de secours.
 */
export function encartTransfert(app: App, rafraichir: () => void): HTMLElement {
  const message = h('p', { class: 'recup-message', role: 'status', 'aria-live': 'polite', 'data-transfert-message': '' });
  const fichier = h('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: true, 'data-transfert-fichier': '' });

  fichier.addEventListener('change', () => {
    const f = fichier.files?.[0];
    fichier.value = '';
    if (!f) return;
    if (f.size > TAILLE_MAX_IMPORT) {
      message.textContent = messageRefus('trop-gros');
      return;
    }
    void lireFichier(f).then((texte) => {
      if (texte === null) {
        message.textContent = 'Le fichier n’a pas pu être lu.';
        return;
      }
      const lu = lireImport(texte);
      if (!lu.ok) {
        message.textContent = messageRefus(lu.raison);
        return;
      }
      const s = lu.sauvegarde;
      const etoiles = Object.values(s.niveaux).reduce((t, r) => t + r.etoiles, 0);
      const resume = `${etoiles} étoile${etoiles > 1 ? 's' : ''}, ${s.pieces} pièce${s.pieces > 1 ? 's' : ''}`;
      if (!window.confirm(`Remplacer la partie actuelle par celle du fichier (${resume}) ? La partie actuelle reste en copie de secours.`)) return;
      const ecrite = importer(app.stockage, s, texte);
      if (!ecrite) {
        message.textContent = 'L’import a échoué : le stockage du navigateur refuse l’écriture.';
        return;
      }
      app.adopter(ecrite);
      audio.jouer('etoile');
      rafraichir();
    });
  });

  return h('section', { class: 'recup transfert', 'aria-labelledby': 'transfert-titre' },
    h('h3', { id: 'transfert-titre', text: 'Ma partie' }),
    h('p', { text: 'Garde une copie de ta partie dans un fichier, ou reprends-en une (autre appareil, autre navigateur).' }),
    h('div', { class: 'recup-actions' },
      ligneCraie('Exporter', () => {
        message.textContent = telecharger(nomExport(), texteExport(app.sauvegarde))
          ? 'Fichier enregistré dans tes téléchargements.'
          : 'Ce navigateur ne permet pas d’enregistrer le fichier.';
      }, { 'data-transfert-exporter': '' }, 'petit'),
      ligneCraie('Importer', () => fichier.click(), { 'data-transfert-importer': '' }, 'petit')),
    fichier,
    message);
}
