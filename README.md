# Kevbistro : le coup de feu

Jeu original de gestion de restaurant en rush, pensé pour le téléphone (portrait, au doigt) et jouable sur ordinateur.

Grille, frits, monte et sers les habitués dans trois lieux : **Le Toit** (burgers sous les guirlandes), **Le Marché flottant** (bols de nouilles sur un bateau-cantine) et **La Gare des Nuages** (crêpes au-dessus des nuages). Quinze services, des améliorations à acheter, et une mécanique signature : **le Coup de feu**.

## Jouer

En ligne : https://yankamkevin.github.io/kevbistro/ (publié automatiquement par la CI quand tous les contrôles passent).

```bash
npm install
npm run dev        # http://localhost:5173
```

Paramètres d'URL utiles : `?niveau=gare-3` (lancer un service), `?vitesse=4` (accélérer le temps), `?demo` (le bot joue tout seul).

## Appli Android

APK installable (Capacitor), plein écran et en portrait, icône et écran de démarrage tirés de l’illustration du titre (le chef Kev, sa poêle en flammes et le burger qui saute). L’APK se télécharge depuis le téléphone : <https://github.com/yankamkevin/kevbistro/releases/latest/download/kevbistro.apk> (l’ouvrir, puis autoriser l’installation).

- Bouton retour, comme Échap : en service il met en pause (dans la pause, il reprend), sur la carte, la boutique ou les réglages il suit le bouton Retour ; au titre, il quitte l’appli. La présentation d’un service reste ouverte (on lit les recettes avant « C’est parti ! »).
- Quand l’appli passe derrière, le son se coupe et le service attend en pause au retour.
- Tout est embarqué, polices comprises : l’appli marche hors ligne.

La CI (`.github/workflows/android.yml`) construit l’APK, le fait jouer au doigt sur un émulateur Android (`e2e/android.mjs` : réglages, premier service, clients servis au doigt, pause, arrière-plan, portrait imposé) puis le publie dans les Releases à chaque fusion. Signature : secrets `ANDROID_KEYSTORE_BASE64` et `ANDROID_KEYSTORE_PASSWORD`, créés par `bash mobile/creer-cle.sh`.

## Appli iOS

Le même jeu existe en appli iPhone et iPad (Capacitor), construite et lancée sur un simulateur iPhone à chaque PR (`.github/workflows/ios.yml`, `e2e/ios.mjs`).

- **Usages d'iOS** : plein écran sans barre d'état, indicateur d'accueil discret (un premier glisser du bas ne quitte pas la partie par mégarde), interface hors de l'encoche et de la barre d'accueil (`env(safe-area-inset-*)`), pas de rebond de la page. Le **glisser depuis le bord gauche** fait ce que fait le bouton retour d'Android ; l'appli ne se ferme jamais d'elle-même (règle de l'App Store). En arrière-plan, la partie se met en pause.
- **Icône et démarrage** : `npm run mobile:icones-ios` (même source que l'icône Android).
- **Version** : `npm run mobile:ios` reprend la version de `package.json` (et le numéro de build, comme le versionCode d'Android).

```bash
npm run mobile:ios      # jeu construit -> ios/ (Mac avec Xcode pour la suite)
open ios/App/App.xcodeproj
```

**Ce qu'il reste à faire de ton côté (Kevin)** : sans compte Apple Developer (99 $ par an), l'appli n'est pas signée ; elle tourne sur le simulateur mais ne s'installe ni sur un vrai iPhone, ni sur TestFlight, ni sur l'App Store. Avec le compte, il faudra créer l'identifiant `dev.kevin.kevbistro` dans App Store Connect et ajouter aux secrets du dépôt le certificat de distribution et une clé d'API App Store Connect ; la CI pourra alors publier sur TestFlight.

## Du titre au premier burger

- **Accueil à un seul ticket** : « Passer en cuisine », planté sur le pique-notes (il lance tout de suite le prochain service, rappelé sous les pointillés : « Premier service », puis « Le Toit · Service 2 »). Carte, Boutique et Réglages sont des lignes de craie sur l'ardoise, discrètes. Le ticket principal fait au moins 240 × 52 px et reste entre 72 et 79 % de la hauteur de l'écran, sous le pouce.
- **Deux touchers avant de jouer** : le ticket principal, puis « Ouvrir le service » sur l'ardoise du jour.
- **Premier geste guidé** : au premier service, une main fantôme montre où toucher (pain, steak, steak doré, assiette), la cible reste éclairée dans un rond et le reste s'assombrit. La main ne prend aucun toucher. Dès le premier client servi, elle s'efface et ne revient plus (drapeau `guideFait` de la sauvegarde) ; le chef Kev donne encore deux conseils, sans main.
- **Bilan** : huit titres de victoire qui tournent, une phrase qui nomme la performance (« Sans faute : 6 clients servis, aucun n'est parti fâché. »), les éléments qui arrivent en file toutes les 300 ms et la prochaine récompense en dernier (« Plus que 5 étoiles pour ouvrir Le Marché flottant. »). Un échec est court, dit pourquoi (« 3 clients sont partis fâchés… ») et se relance en un toucher.

## Comment ça se joue

- Touche une **cagette** : l'ingrédient part au bon endroit (le steak cru sur le grill, le pain sur une assiette, le cheddar sur le burger en cours).
- Touche un produit **cuit** sur un poste : il rejoint l'assiette, ou il est servi directement s'il s'agit d'un accompagnement (frites, boissons, brochettes).
- Touche une **assiette** terminée : elle est servie au client qui l'attend. Une assiette qui ne correspond à personne est sélectionnée ; touche la **poubelle** pour la jeter.
- Chaque client a une jauge de patience. Plus tu sers vite, plus le pourboire est gros. Les clients servis d'affilée font monter le **combo**.
- Trois clients partis fâchés et le bistrot ferme.
- **Coup de feu** : chaque client servi remplit la flamme. Pleine, elle déclenche 8 secondes où la cuisson va deux fois plus vite, la patience est gelée et les pourboires doublent.

## Direction artistique

Illustrations en dessin animé 2D premium (contours encrés, cel-shading doux, formes rondes). L'interface, elle, est fabriquée avec ce dont parle le jeu : **l'ardoise du jour et la nappe vichy**.

- **Matières** (tout en CSS, `src/styles/matieres.css`) : l'ardoise encadrée de bois pour les menus, la nappe vichy pour la table (et le tour de la scène), le papier de ticket au bord dentelé.
- **Lettrage** : titres en Lobster (`src/polices/lobster/`, woff2 latin et latin étendu, licence OFL à côté), interface et chiffres en Nunito. Polices embarquées, aucun appel réseau.
- **Boutons** : le ticket de commande pour l'action principale (`habillage/ticket.ts`), une ligne d'ardoise soulignée à la craie pour le reste (`habillage/craie.ts`).
- **Vocabulaire** : on ne « joue » pas, on **passe en cuisine**, puis on **ouvre le service** ; le bilan est l'addition.
- **Mouvement** : le ticket se balance sur son pique-notes (un courant d'air toutes les six secondes), le trait de craie s'écrit à l'apparition. Coupés sous `prefers-reduced-motion`.
- **Service** : les commandes arrivent sur des tickets plantés sur un pique-notes, les compteurs sont des souches de ticket pendues à la réglette du passe, la consigne du chef est une ardoise.

Palette : rouge vichy `#C0392B`, nappe `#F7F1E3`, ardoise `#2B2B2B`, moutarde `#F2A81D` (plus la menthe `#3DBE8B` pour « cuit à point »). Sur l'ardoise, on écrit à la craie (blanche, moutarde ou rouge clair) : le rouge vichy pur n'y serait pas lisible.

Le rouge vichy est la **seule couleur d'action** : c'est celle du verbe des tickets (4,9:1 sur le papier). Aucune information ne tient à la couleur seule : un steak cuit porte une coche, un steak qui va brûler un « ! », une jauge raccourcit en changeant de teinte, un palier acheté porte un point. Les couleurs qui portent une règle restent distinctes en protanopie, deutéranopie et tritanopie (ΔE d'au moins 20, `tests/palette.test.ts`).

Les illustrations sont générées avec Codex (`art/generer.sh`) à partir des prompts de `art/prompts/` (écrits par `art/ecrire_prompts.py`, style verrouillé dans `art/prompts/_ADN.txt`), puis traitées par `python3 outils/assets.py <dossier des PNG>` (détourage, découpe des planches, WebP). Musique et bruitages sont synthétisés en direct avec la Web Audio API.

## Architecture

```
src/core/            logique pure, sans DOM, entièrement testée
  types.ts           types partagés
  content/           données : objets, cuisines, clients, lieux, 15 niveaux, améliorations
  sim/               moteur déterministe : état, règles, actions du joueur, avance du temps, score
  guide/             guide du premier service : quoi dire et quelle action désigner selon l'état de la partie
  praise/            mots du bilan : titres de victoire, phrase de performance, prochaine récompense
  bot/               bot cuisinier (tests, parcours automatisé, mode démo)
  save/              sauvegarde versionnée (migrations, somme de contrôle, copie de secours) et progression
src/ui/              interface DOM
  app.ts             scène 720×1400 mise à l'échelle (1440×810 en paysage pour le titre et le service), routeur d'écrans
  habillage/         composants d'identité : ardoise (panneaux, titres), craie (trait, ligne de menu), ticket (bouton, pique-notes, souche)
  jeu/               vue de la cuisine, effets, tutoriel (ardoise du chef, halo, main fantôme)
  screens/           titre, carte, partie, résultat, boutique, réglages
  audio.ts           sons et musique procédurale
src/styles/          CSS (jetons de couleur, matières, boutons, écrans, cuisine, police)
src/polices/         Lobster embarquée (woff2) et sa licence OFL
tests/               tests Vitest (moteur, clients, recettes, économie, sauvegarde, progression, bot, guide, bilan, palette, interface jsdom)
e2e/                 Playwright : tutoriel, les 15 services joués au doigt, tous les écrans et cas limites, grille de qualité
outils/              pipeline d'images, captures, calibrage des étoiles
```

Le moteur avance à pas fixe (1/60 s) et ne connaît que des **actions** (`source`, `emplacement`, `assiette`, `poubelle`, `coupDeFeu`). L'interface traduit les touchers en actions et les **événements** du moteur en sons et effets. Le bot produit les mêmes actions : les tests jouent donc exactement le jeu que joue le joueur.

## Qualité

```bash
npm run typecheck  # TypeScript strict (noUncheckedIndexedAccess)
npm run lint       # ESLint, fichiers limités à 400 lignes
npm test           # Vitest : 395 tests (moteur, clients, recettes, économie, progression, sauvegarde, récupération et transfert, bot, guide du premier service,
                   # mots du bilan, palette et daltonisme, habillage (ardoise, craie, ticket), audio sur faux Web Audio, interface et clavier jsdom)
npm run bot        # le bot joue toute la campagne en headless, 5 graines par niveau, invariants vérifiés
npm run e2e        # Playwright (Pixel 7) : campagne, tous les écrans, pause, onglet caché, stockage cassé,
                   # sauvegarde mise de côté, sons, tactile réel (CDP) et mesure de performance
npm run ci         # tout d'un coup
```

La CI GitHub Actions (`.github/workflows/ci.yml`) bloque toute fusion si l'un de ces contrôles échoue.

Le port du serveur e2e se règle avec `PORT_E2E` (4173 par défaut). Le serveur n'est jamais réutilisé, et `e2e/verif-serveur.ts` vérifie avant le premier test que la page servie est bien Kevbistro (machine partagée).

- **Grille de qualité** (`e2e/grille.spec.ts`, sur 412 × 915 et 360 × 640) : taille et position du bouton principal (au moins 240 × 52 px, centre entre 72 et 79 % de la hauteur), deux touchers avant de jouer, premier geste en moins de 10 s, main fantôme posée sur le pain puis effacée une fois le premier client servi en ne suivant qu'elle (et absente au lancement suivant), toucher « à travers » la main, contraste de tous les textes affichés (au moins 4,5:1, alpha et opacité composés, `e2e/mesures.ts`), cibles d'au moins 48 px (44 pour les cases de la cuisine), bilan en file toutes les 300 ms (sans délai en mouvement réduit), échec relancé en un toucher.
- **Clavier** (`e2e/clavier.spec.ts`) : tout le jeu se pilote sans souris. Tab/Maj+Tab, Entrée ou Espace sur chaque poste de cuisine, **Échap ou P** pour la pause (Échap dans la pause : reprendre), Échap = Retour sur la carte, la boutique et les réglages. Les fenêtres (fiche du service, pause) gardent le focus (Tab ne part plus dans la cuisine derrière) et le rendent en se fermant ; le focus suit l'écran affiché. Au doigt, aucun anneau de focus n'est imposé (`src/ui/modeClavier.ts`). Un service entier est joué au clavier en CI.
- **Identité** (`tests/habillage.test.ts`, `e2e/identite.spec.ts`) : le verbe et les entrées du menu, Lobster chargée depuis le dépôt (aucune requête extérieure), les matières (papier, nappe, ardoise), le balancement du ticket et son arrêt en mouvement réduit, le focus clavier des tickets et des lignes de craie.
- **Cibles au doigt** (`e2e/cibles.spec.ts`) : chaque bouton offre au moins 48 px CSS touchables (44 pour les cases de la cuisine sur les plus petits téléphones), mesuré par le test de visée du navigateur, sur Pixel 7 et sur les petits téléphones (360 × 800, iPhone SE 375 × 667, 360 × 640) : titre, carte, boutique, fiche du service, cuisine, pause, résultat, réglages. Les zones de toucher grandissent avec la réduction de la scène (`--cible` = 48 px CSS divisés par l'échelle) sans changer le dessin ; seules les lignes des réglages s'allongent un peu sous 400 px de large.
- **Tactile réel** (`e2e/tactile.spec.ts`) : un service complet, du titre au résultat, joué par de vrais événements tactiles (`Input.dispatchTouchEvent`) ; le navigateur fait lui-même le test de visée, donc une cible couverte par un voile ferait échouer le test. Vérifie aussi l'absence de zoom et de défilement, et le double toucher rapide.
- **Sons** (`tests/audio.test.ts`, `e2e/audio.spec.ts`) : quels sons jouent, coupure respectée (zéro son), rien n'est programmé onglet caché et aucune rafale au retour.
- **Performance** (`e2e/perf.spec.ts`) : 5 s au cœur du service le plus chargé (`gare-5`), bot actif ; images par seconde, temps JS par image (moyenne, p95), temps script + style + mise en page, croissance du DOM. Seuils larges anti-régression ; chiffres dans `rapport-perf/perf.json`, publiés en artefact et dans le résumé de la CI. Mesure locale : 60 images/s, 0,13 ms de JS par image en moyenne (p95 0,8 ms).

Les seuils d'étoiles sont calibrés sur un bot expert (`npx tsx outils/seuils.ts`) : 3 étoiles demandent environ 82 % de sa recette.

## Performance mobile

- Rendu DOM avec mises à jour différentielles (aucune écriture si la valeur n'a pas changé).
- Aucune allocation par image dans la boucle : file d'événements vidée en place, objets réutilisés, boucles indexées, jauges arrondies avant d'écrire le style.
- Rien n'est recalculé en pause ; la musique ne programme aucune note quand le contexte audio est suspendu ; un seul tampon de bruit partagé.
- Animations uniquement en `transform` et `opacity` (jauges comprises), `contain: layout paint` sur la scène.
- Rendu DOM et non canvas : pas de tampon à dimensionner selon `devicePixelRatio`, le navigateur rastérise à la densité de l'écran.
- Images WebP dimensionnées à leur taille d'affichage, préchargées et décodées avant le jeu.
- Pause automatique quand l'onglet passe en arrière-plan, `prefers-reduced-motion` respecté.

## Sauvegarde

`src/core/save/sauvegarde.ts` : schéma versionné (v3), migrations successives (le format v1 du prototype est migré ; la v2 gagne le drapeau `guideFait`, acquis d'office pour qui avait déjà terminé un service), validation stricte de chaque champ, somme de contrôle FNV-1a, copie de secours automatique, repli en mémoire si le stockage est interdit. Une sauvegarde illisible (corrompue ou d'une version future) n'est jamais écrasée sans copie : elle est mise de côté sous `kevbistro.sauvegarde.illisible`.

Le joueur en est averti (pastille sur le bouton Réglages) et, depuis les réglages (`src/core/save/recuperation.ts`), peut :
- la **restaurer** si son contenu se relit malgré une somme de contrôle fausse (la partie actuelle devient la copie de secours) ;
- l'**exporter** dans un fichier `kevbistro-sauvegarde-AAAA-MM-JJ.json` (seul choix pour une sauvegarde d'une version future ou trop abîmée) ;
- l'**oublier**, après confirmation.

Encart **Ma partie** (`src/core/save/transfert.ts`) : **exporter** la partie actuelle dans un fichier, ou en **importer** une (changer d'appareil ou de navigateur, reprendre une sauvegarde exportée). Le fichier est entièrement relu et validé avant toute écriture ; l'import demande confirmation (étoiles et pièces du fichier affichées) et la partie actuelle devient la copie de secours. Fichier vide, trop gros (> 512 Ko), illisible ou d'une version plus récente : refusé avec un message, rien ne change.

## À décider par Kevin

- **Protection de la branche `main`** (réglage GitHub) : rendre la CI obligatoire avant fusion.
- **Téléphone couché dans le navigateur** : la scène reste en portrait, réduite à 0,29 sur un Pixel 7 couché (illisible). L'appli Android impose le portrait ; pour le site, au choix : laisser ainsi, afficher « Tourne ton téléphone », ou composer une scène paysage.
- **Bouton retour d'Android sur le bilan d'un service** : il ne fait rien (l'écran n'a pas de bouton Retour). Le faire aller à la carte ?

