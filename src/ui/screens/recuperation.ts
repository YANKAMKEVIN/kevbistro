import { diagnosticMisDeCote, nomExport, oublier, restaurer, resume } from '../../core/save/recuperation';
import type { App } from '../app';
import { audio } from '../audio';
import { h } from '../dom';
import { ligneCraie } from '../habillage/craie';

/** Propose au navigateur d'enregistrer `texte` dans un fichier. Renvoie faux si c'est impossible. */
export function telecharger(nom: string, texte: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
    const a = h('a', { href: url, download: nom, hidden: true });
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/**
 * Encart des réglages : une ancienne sauvegarde a été mise de côté. Le joueur peut la restaurer
 * (si elle est relisible), l'exporter dans un fichier, ou l'oublier. Renvoie null s'il n'y a rien.
 */
export function encartRecuperation(app: App, rafraichir: () => void): HTMLElement | null {
  const d = diagnosticMisDeCote(app.stockage);
  if (d.etat === 'absente') {
    app.misDeCote = false;
    return null;
  }
  const message = h('p', { class: 'recup-message', role: 'status', 'aria-live': 'polite' });
  const actions = h('div', { class: 'recup-actions' });
  if (d.etat === 'reparable') {
    actions.append(ligneCraie('Restaurer', () => {
      if (!window.confirm('Remplacer la partie actuelle par la sauvegarde mise de côté ? La partie actuelle reste en copie de secours.')) return;
      const s = restaurer(app.stockage);
      if (!s) {
        message.textContent = 'La restauration a échoué : le stockage du navigateur refuse l’écriture.';
        return;
      }
      app.adopter(s);
      app.misDeCote = false;
      audio.jouer('etoile');
      rafraichir();
    }, { 'data-recup-restaurer': '' }, 'petit'));
  }
  actions.append(ligneCraie('Exporter', () => {
    message.textContent = telecharger(nomExport(), d.texte)
      ? 'Fichier enregistré dans tes téléchargements.'
      : 'Ce navigateur ne permet pas d’enregistrer le fichier.';
  }, { 'data-recup-exporter': '' }, 'petit'));
  actions.append(ligneCraie('Oublier', () => {
    if (!window.confirm('Supprimer définitivement la sauvegarde mise de côté ?')) return;
    oublier(app.stockage);
    app.misDeCote = false;
    rafraichir();
  }, { 'data-recup-oublier': '' }, 'petit danger'));
  return h('section', { class: 'recup', 'data-recup': d.etat, 'aria-labelledby': 'recup-titre' },
    h('h3', { id: 'recup-titre', text: 'Sauvegarde mise de côté' }),
    h('p', { text: resume(d) }),
    actions,
    message);
}
