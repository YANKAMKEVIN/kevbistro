import './styles/polices.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './styles/base.css';
import './styles/matieres.css';
import './styles/boutons.css';
import './styles/ui.css';
import './styles/ecrans.css';
import './styles/jeu.css';
import { NIVEAUX } from './core/content/niveaux';
import { App } from './ui/app';
import { precharger } from './ui/assets';
import { stockageNavigateur } from './ui/stockage';
import { ecranTitre } from './ui/screens/titre';
import { ecranCarte } from './ui/screens/carte';
import { ecranJeu } from './ui/screens/jeu';
import { ecranResultat } from './ui/screens/resultat';
import { ecranBoutique } from './ui/screens/boutique';
import { ecranReglages } from './ui/screens/reglages';
import { exposerCrochets } from './ui/crochets';
import { audio } from './ui/audio';
import { modaleOuverte } from './ui/modale';
import { controleurActif } from './ui/screens/jeu';
import { initNatif } from './native/natif';

/** Même effet qu'Échap : la touche part de l'élément qui a le focus, comme une vraie frappe. */
function echap(): void {
  const cible = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  cible.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
}

async function demarrer(): Promise<void> {
  const racine = document.getElementById('app');
  if (!racine) return;
  const barre = document.getElementById('chargement-barre');
  await precharger((r) => barre?.style.setProperty('--progres', String(r)));
  document.getElementById('chargement')?.classList.add('fini');
  const app = new App(racine, stockageNavigateur());
  app.routeur.titre = ecranTitre;
  app.routeur.carte = ecranCarte;
  app.routeur.jeu = ecranJeu;
  app.routeur.resultat = ecranResultat;
  app.routeur.boutique = ecranBoutique;
  app.routeur.reglages = ecranReglages;
  exposerCrochets(app);
  // Appli Android : bouton retour et mise en arrière-plan (sans effet dans le navigateur).
  initNatif({
    etatRetour: () => ({ ecran: app.route.ecran, fenetre: modaleOuverte() }),
    retour: echap,
    veille: (cachee) => {
      audio.suspendre(cachee);
      // La WebView n'envoie pas toujours visibilitychange : le service en cours attend en pause au retour.
      if (cachee && controleurActif?.enCours() && !modaleOuverte()) echap();
    },
  });
  // ?niveau=… lance directement un service ; un identifiant inconnu ramène au titre au lieu de planter.
  const niveau = new URLSearchParams(location.search).get('niveau');
  app.aller(niveau && NIVEAUX.some((n) => n.id === niveau) ? { ecran: 'jeu', niveau } : { ecran: 'titre' });
  window.setTimeout(() => document.getElementById('chargement')?.remove(), 600);
}

void demarrer();
