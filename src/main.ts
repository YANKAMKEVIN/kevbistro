import '@fontsource/lilita-one/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './styles/base.css';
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
  // ?niveau=… lance directement un service ; un identifiant inconnu ramène au titre au lieu de planter.
  const niveau = new URLSearchParams(location.search).get('niveau');
  app.aller(niveau && NIVEAUX.some((n) => n.id === niveau) ? { ecran: 'jeu', niveau } : { ecran: 'titre' });
  window.setTimeout(() => document.getElementById('chargement')?.remove(), 600);
}

void demarrer();
