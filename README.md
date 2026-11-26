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

## Comment ça se joue

- Touche une **cagette** : l'ingrédient part au bon endroit (le steak cru sur le grill, le pain sur une assiette, le cheddar sur le burger en cours).
- Touche un produit **cuit** sur un poste : il rejoint l'assiette, ou il est servi directement s'il s'agit d'un accompagnement (frites, boissons, brochettes).
- Touche une **assiette** terminée : elle est servie au client qui l'attend. Une assiette qui ne correspond à personne est sélectionnée ; touche la **poubelle** pour la jeter.
- Chaque client a une jauge de patience. Plus tu sers vite, plus le pourboire est gros. Les clients servis d'affilée font monter le **combo**.
- Trois clients partis fâchés et le bistrot ferme.
- **Coup de feu** : chaque client servi remplit la flamme. Pleine, elle déclenche 8 secondes où la cuisson va deux fois plus vite, la patience est gelée et les pourboires doublent.

## Direction artistique

Dessin animé 2D premium : contours encrés brun chocolat, cel-shading doux, formes rondes. Palette « bistrot chaleureux » : crème `#FFF4E0`, tomate `#E8452C`, moutarde `#F5B82E`, menthe `#3DBE8B`, nuit `#23324F`, bois `#C98446`. Titres en Lilita One, interface en Nunito (polices embarquées, aucun appel réseau).

Les illustrations sont générées avec Codex (`art/generer.sh`) à partir des prompts de `art/prompts/` (écrits par `art/ecrire_prompts.py`, style verrouillé dans `art/prompts/_ADN.txt`), puis traitées par `python3 outils/assets.py <dossier des PNG>` (détourage, découpe des planches, WebP). Musique et bruitages sont synthétisés en direct avec la Web Audio API.

## Architecture

```
src/core/            logique pure, sans DOM, entièrement testée
  types.ts           types partagés
  content/           données : objets, cuisines, clients, lieux, 15 niveaux, améliorations
  sim/               moteur déterministe : état, règles, actions du joueur, avance du temps, score
  bot/               bot cuisinier (tests, parcours automatisé, mode démo)
  save/              sauvegarde versionnée (migrations, somme de contrôle, copie de secours) et progression
src/ui/              interface DOM
  app.ts             scène 720×1400 mise à l'échelle, routeur d'écrans
  jeu/               vue de la cuisine, effets, tutoriel
  screens/           titre, carte, partie, résultat, boutique, réglages
  audio.ts           sons et musique procédurale
src/styles/          CSS (jetons de couleur, boutons, écrans, cuisine)
tests/               tests Vitest (moteur, contenu, sauvegarde, progression, campagne complète par le bot)
e2e/                 parcours Playwright : tutoriel, boutique, puis les 15 services joués au doigt
outils/              pipeline d'images, captures, calibrage des étoiles
```

Le moteur avance à pas fixe (1/60 s) et ne connaît que des **actions** (`source`, `emplacement`, `assiette`, `poubelle`, `coupDeFeu`). L'interface traduit les touchers en actions et les **événements** du moteur en sons et effets. Le bot produit les mêmes actions : les tests jouent donc exactement le jeu que joue le joueur.

## Qualité

```bash
npm run typecheck  # TypeScript strict (noUncheckedIndexedAccess)
npm run lint       # ESLint, fichiers limités à 450 lignes
npm test           # Vitest : moteur, contenu, sauvegarde, progression, campagne complète
npm run e2e        # Playwright : parcours complet dans le navigateur (mobile Pixel 7)
npm run ci         # tout d'un coup
```

La CI GitHub Actions (`.github/workflows/ci.yml`) bloque toute fusion si l'un de ces contrôles échoue.

Les seuils d'étoiles sont calibrés sur un bot expert (`npx tsx outils/seuils.ts`) : 3 étoiles demandent environ 82 % de sa recette.

## Performance mobile

- Rendu DOM avec mises à jour différentielles (aucune écriture si la valeur n'a pas changé).
- Animations uniquement en `transform` et `opacity`, `contain: layout paint` sur la scène.
- Images WebP dimensionnées à leur taille d'affichage, préchargées et décodées avant le jeu.
- Pause automatique quand l'onglet passe en arrière-plan, `prefers-reduced-motion` respecté.

## Sauvegarde

`src/core/save/sauvegarde.ts` : schéma versionné (v2), migrations successives (le format v1 du prototype est migré), validation stricte de chaque champ, somme de contrôle FNV-1a, copie de secours automatique, repli en mémoire si le stockage est interdit.
