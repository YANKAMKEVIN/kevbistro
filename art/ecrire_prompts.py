#!/usr/bin/env python3
# Écrit les prompts de Kevbistro dans prompts/
import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "prompts"))

ADN = """PROJET : « Kevbistro », jeu vidéo 2D ORIGINAL de gestion de restaurant en rush (le « coup de feu » en cuisine), pour téléphone. Œuvre ORIGINALE : ne reprends aucun personnage, logo, style signature ni élément d'un jeu, film ou dessin animé existant.

STYLE VERROUILLÉ (identique pour toutes les images du jeu) : illustration de dessin animé 2D haut de gamme, digne d'un jeu mobile commercial de premier plan. Contours encrés nets brun chocolat (#3B2418) d'épaisseur régulière, aplats de couleurs franches avec ombrage doux en deux tons (cel-shading) et petits reflets brillants, formes rondes, généreuses et très lisibles, proportions expressives et attachantes. Nourriture appétissante, brillante, juteuse. Palette « bistrot chaleureux » : crème (#FFF4E0), rouge tomate (#E8452C), jaune moutarde (#F5B82E), vert menthe (#3DBE8B), bleu nuit (#23324F), bois caramel (#C98446). Éclairage chaud et accueillant. Aucun texte, aucune lettre, aucun chiffre, aucun logo, aucune signature, aucun filigrane."""

ALPHA = "Fond avec une VRAIE TRANSPARENCE (canal alpha), aucun décor, aucun sol, aucune ombre portée."

def planche(titre, objets, extra=""):
    lignes = "\n".join(f"{i+1}) {o}" for i, o in enumerate(objets))
    return f"""PLANCHE D'OBJETS pour l'interface du jeu ({titre}), format PAYSAGE (3:2). Exactement {len(objets)} objets disposés en une GRILLE RÉGULIÈRE de 4 colonnes × 3 lignes, dans l'ordre de lecture (gauche à droite, puis ligne suivante). Chaque objet est isolé, centré dans sa case, de taille comparable, bien séparé des autres par de l'espace vide : aucun objet ne touche un autre objet ni les bords de l'image. {extra}
{lignes}
{ALPHA}"""

def client(desc):
    return f"""PERSONNAGE CLIENT du restaurant, vu de FACE, cadré en BUSTE (de la tête à la taille), assis derrière un comptoir invisible, les deux mains posées devant lui à hauteur de la taille, regard tourné vers le joueur, expression aimable et pleine de caractère. Format CARRÉ. {desc}
Le personnage SEUL, centré, la tête avec une petite marge en haut, coupé net à la taille en bas. {ALPHA}"""

P = {}
P["_ADN"] = ADN

P["fond_toit"] = """DÉCOR DE FOND d'un niveau, format PORTRAIT (2:3). « Le Toit » : un petit bistrot installé sur les toits en zinc d'une grande ville européenne, au crépuscule. Vue de face, à hauteur d'yeux d'une personne assise. Au loin : cheminées en terre cuite, antennes, toits gris-bleu, une tour au loin, ciel dégradé rose orangé puis bleu nuit en haut avec les premières étoiles. Au premier plan : guirlandes d'ampoules chaudes qui traversent l'image, pots de géraniums, petite tonnelle de bois, ardoise de menu SANS texte, auvent rayé rouge et crème sur le bord haut. Le TIERS INFÉRIEUR de l'image est un simple mur de briques chaudes un peu dans l'ombre (il sera caché par le comptoir) : aucun personnage, aucun tabouret, aucune table au premier plan."""

P["fond_marche"] = """DÉCOR DE FOND d'un niveau, format PORTRAIT (2:3). « Le Marché flottant » : une cantine installée sur un grand bateau de bois amarré sur un canal, la nuit, au milieu d'un marché de barques. Vue de face, à hauteur d'yeux d'une personne assise. Au loin : maisons sur pilotis colorées, ponts de bois arqués, barques chargées de fruits, reflets dorés dans l'eau sombre, centaines de lanternes en papier rouges et moutarde suspendues, vapeur qui monte des marmites. Ciel bleu nuit profond avec une grosse lune ronde. Au premier plan : rideau de tissu (noren) uni SANS texte sur le bord haut, cordages, petites lanternes. Le TIERS INFÉRIEUR de l'image est un simple bordage de bois sombre (il sera caché par le comptoir) : aucun personnage au premier plan."""

P["fond_gare"] = """DÉCOR DE FOND d'un niveau, format PORTRAIT (2:3). « La Gare des Nuages » : un café-crêperie installé sur le quai d'une gare suspendue au-dessus d'une mer de nuages, à l'aube. Vue de face, à hauteur d'yeux d'une personne assise. Au loin : verrière en fer forgé vert d'eau et vitraux, une grande horloge ronde SANS chiffres, un petit tramway aérien suspendu à un câble qui glisse entre les nuages roses, montgolfières, soleil levant doré, oiseaux. Au premier plan : plantes grimpantes, lampadaires en fer forgé, auvent rayé menthe et crème sur le bord haut. Le TIERS INFÉRIEUR de l'image est un simple soubassement de carreaux de faïence crème et menthe (il sera caché par le comptoir) : aucun personnage au premier plan."""

COMPTOIR = "ÉLÉMENT DE DÉCOR : façade d'un comptoir de restaurant vue strictement de FACE, longue bande horizontale qui occupe toute la largeur de l'image, format PAYSAGE très large (3:1 si possible, sinon 3:2 avec la bande centrée). Le plateau du comptoir est vu très légèrement de dessus (fine bande en haut). {} {}"
P["comptoir_toit"] = COMPTOIR.format("Comptoir de bistrot parisien : plateau en zinc brillant au bord arrondi, façade en bois caramel à moulures avec une frise de carreaux rouge tomate et crème, petits reflets chauds des guirlandes.", "Tout ce qui n'est pas le comptoir : VRAIE TRANSPARENCE (canal alpha), aucun personnage, aucun objet posé dessus.")
P["comptoir_marche"] = COMPTOIR.format("Comptoir de cantine flottante : plateau en bois laqué rouge sombre, façade en planches de bois clair cerclées de cordages, petites lanternes rondes accrochées à la façade.", "Tout ce qui n'est pas le comptoir : VRAIE TRANSPARENCE (canal alpha), aucun personnage, aucun objet posé dessus.")
P["comptoir_gare"] = COMPTOIR.format("Comptoir de café de gare Belle Époque : plateau en marbre crème veiné, façade en bois vert d'eau avec ferronneries dorées et petits vitraux.", "Tout ce qui n'est pas le comptoir : VRAIE TRANSPARENCE (canal alpha), aucun personnage, aucun objet posé dessus.")

P["plan_travail"] = """TEXTURE DE DÉCOR, format PAYSAGE (3:2) : le plan de travail d'une cuisine de restaurant vu de dessus en légère plongée, qui remplit TOUTE l'image : grand plan en bois de boucher caramel chaleureux avec un rebord en inox brossé en haut, quelques traces de farine et de fines rayures d'usage, et derrière (bande du haut) une crédence en carreaux métro crème. Aucun objet posé, aucun ustensile, aucun personnage. Éclairage chaud et doux, couleurs pas trop saturées pour que les objets posés dessus ressortent."""

P["titre"] = """ILLUSTRATION D'ÉCRAN TITRE, format PORTRAIT (2:3). Le chef « Kev » : jeune cuisinier d'une vingtaine d'années, peau brun foncé, cheveux bouclés courts sous une toque blanche un peu de travers, grands yeux pétillants, grand sourire confiant, tablier jaune moutarde sur une veste blanche aux manches retroussées, foulard rouge tomate noué au cou. Il fait sauter un burger géant dans une poêle d'où jaillit une grande flamme orange spectaculaire (le « coup de feu »), dans une pose dynamique, au centre-bas. Autour de lui, en arc, des ingrédients qui volent : frites, tomates, fromage, nouilles, crêpe, fraises. Derrière lui, un bistrot sur les toits d'une ville au crépuscule avec guirlandes d'ampoules. Le QUART SUPÉRIEUR de l'image est un ciel calme dégradé pour accueillir un logo (laisser cette zone vide de détails importants)."""

P["carte"] = """CARTE DU MONDE illustrée pour le menu de sélection des niveaux, format PORTRAIT (2:3), vue en plongée façon carte dessinée vivante et chaleureuse. Une ville imaginaire du bas vers le haut : en BAS, des toits en zinc d'une ville avec un petit bistrot sous des guirlandes (lieu 1) ; au MILIEU, un canal sinueux bordé de lanternes rouges et un grand bateau-cantine (lieu 2) ; en HAUT, une gare de fer forgé posée sur une mer de nuages roses avec un tramway aérien (lieu 3). Un chemin en pointillés dorés serpente du bas vers le haut en reliant les trois lieux, avec de petits ronds vides (emplacements des étapes) le long du chemin. Couleurs douces pour que des boutons posés dessus ressortent. Aucun texte."""

P["chef_kev"] = f"""PORTRAIT DE DIALOGUE (buste, de la taille à la tête) du chef « Kev » : jeune cuisinier d'une vingtaine d'années, peau brun foncé, cheveux bouclés courts sous une toque blanche un peu de travers, grands yeux pétillants, grand sourire, tablier jaune moutarde sur une veste blanche, foulard rouge tomate noué au cou. Il lève le pouce avec enthousiasme. Vu de trois quarts, tourné vers la DROITE. Format CARRÉ. {ALPHA}"""

P["client_pivoine"] = client("« Mamie Pivoine » : vieille dame hérisson toute ronde, piquants gris argent, petites lunettes rondes, grand chapeau de paille orné de pivoines roses, châle violet, collier de perles, sourire malicieux.")
P["client_gus"] = client("« Gus » : chien coursier à vélo, jeune et pressé, pelage beige avec une tache brune sur l'œil, casquette rouge à l'envers, sacoche de livreur en bandoulière, blouson menthe, une oreille dressée, air essoufflé mais joyeux.")
P["client_lune"] = client("« Lune » : jeune chouette étudiante, plumage bleu nuit et crème, grands yeux dorés derrière de grosses lunettes, casque audio moutarde autour du cou, sweat à capuche crème, un carnet sous l'aile, air rêveur.")
P["client_brique"] = client("« Brique » : grand ours ouvrier du bâtiment, très costaud, pelage brun caramel, casque de chantier jaune, gilet orange fluo sur une chemise à carreaux, sourire généreux, gros appétit.")
P["client_mimi"] = client("« Mimi Paillettes » : chatte star de la chanson, pelage blanc immaculé, lunettes de soleil en cœur rose, boa de plumes rose fuchsia, boucles d'oreilles dorées, air de diva un peu exigeante, une patte élégante levée.")
P["client_tortille"] = client("« Professeur Tortille » : vieille tortue savante, peau vert olive, carapace marron, nœud papillon bordeaux, gilet de tweed, monocle doré, moustache blanche, air calme et bienveillant.")
P["client_zephyr"] = client("« Zéphyr » : renard musicien de rue, pelage roux vif, béret bleu nuit, écharpe rayée crème et rouge, une petite guitare dans le dos, clin d'œil charmeur.")
P["client_bobine"] = client("« Bobine » : lapine couturière, pelage gris clair, longues oreilles dont une pliée, mètre ruban autour du cou, pelote à épingles au poignet, tablier à fleurs, lunettes sur le front, sourire doux.")

P["planche_burger"] = planche("ingrédients du bistrot", [
    "pain à burger du BAS (base plate dorée), vue de côté légèrement plongée",
    "chapeau de pain à burger bombé doré avec graines de sésame, vue de côté légèrement plongée",
    "steak haché CRU rose et rouge, vue de côté légèrement plongée",
    "steak haché GRILLÉ juteux brun avec marques de grill, vue de côté légèrement plongée",
    "steak haché CARBONISÉ noir avec petite fumée grise, vue de côté légèrement plongée",
    "tranche de cheddar orange fondante qui coule sur les bords, vue de côté légèrement plongée",
    "feuille de salade verte frisée, vue de côté légèrement plongée",
    "deux rondelles de tomate rouge juteuses, vue de côté légèrement plongée",
    "petit tas de bâtonnets de pommes de terre CRUS pâles",
    "cornet en papier rouge et crème rempli de frites dorées croustillantes",
    "grand verre de limonade rose pétillante avec glaçons, rondelle de citron et paille rayée",
    "tas de frites CARBONISÉES noires avec petite fumée grise",
], "Les objets 1 à 8 doivent avoir la MÊME LARGEUR et la même perspective de côté pour pouvoir être EMPILÉS en burger.")

P["planche_nouilles"] = planche("ingrédients de la cantine flottante", [
    "bol en céramique bleu nuit à motifs de vagues crème, VIDE, vu de 3/4 en plongée",
    "le même bol rempli de bouillon doré fumant, vu de 3/4 en plongée",
    "nid de nouilles de blé CRUES jaune pâle",
    "portion de nouilles CUITES brillantes et ondulées",
    "œuf mollet coupé en deux, jaune coulant orange",
    "deux crevettes CRUES grises translucides",
    "deux crevettes en tempura dorées croustillantes",
    "deux crevettes tempura CARBONISÉES noires avec petite fumée grise",
    "petit tas de ciboule verte émincée",
    "brochette de poulet CRUE rose sur pique en bambou",
    "brochette de poulet GRILLÉE laquée caramel avec graines de sésame",
    "grand verre de thé glacé ambré au citron avec glaçons et feuille de menthe",
])

P["planche_crepes"] = planche("ingrédients de la crêperie de la gare", [
    "petite louche en inox remplie de pâte à crêpe crème",
    "crêpe dorée CUITE pliée en triangle, vue de 3/4 en plongée",
    "crêpe CARBONISÉE noire pliée en triangle avec petite fumée grise",
    "filet de sauce au chocolat noir brillant qui coule en spirale",
    "trois fraises fraîches dont une coupée en deux",
    "belle rosace de crème chantilly blanche",
    "rondelles de banane",
    "boule de glace à la vanille avec gousse",
    "tasse de café vide en porcelaine crème sur soucoupe",
    "tasse de café crème fumante avec dessin de cœur dans la mousse",
    "grande tasse de chocolat chaud avec guimauves roses et blanches",
    "filet de caramel doré brillant qui coule en spirale",
])

P["planche_cuisine"] = planche("équipements de cuisine, tous vus de 3/4 en légère plongée, à la même échelle", [
    "plaque de grill rectangulaire en fonte noire avec stries, posée sur un socle inox, flammes bleues dessous, VIDE",
    "friteuse en inox avec un panier grillagé, huile dorée qui frémit, VIDE",
    "distributeur de boissons rétro rouge tomate et chrome à deux robinets",
    "grande marmite en cuivre avec bouillon qui fume, sur un petit réchaud",
    "crêpière ronde en fonte noire sur socle, VIDE",
    "machine à expresso rétro crème et chrome avec manomètre sans chiffres",
    "assiette ronde blanche à liseré bleu nuit, VIDE, vue de 3/4 en plongée",
    "poubelle de cuisine en inox à pédale avec couvercle",
    "cagette en bois caramel VIDE",
    "barbecue de table rectangulaire en terre cuite avec braises rougeoyantes et grille, VIDE",
    "petite sonnette de comptoir dorée",
    "plateau de service rond en bois, VIDE",
])

P["planche_ui"] = planche("icônes d'interface brillantes et bombées, style badge de jeu mobile", [
    "pièce d'or brillante frappée d'une toque de chef",
    "petite pile de pièces d'or",
    "étoile dorée brillante et bombée",
    "étoile éteinte grise et plate",
    "cœur rouge tomate brillant",
    "flamme orange et jaune stylisée et dynamique",
    "chronomètre rond rouge tomate",
    "toque de chef blanche",
    "cadenas doré fermé",
    "cœur brisé gris",
    "éclair jaune moutarde",
    "sac de pièces d'or ficelé",
])

for nom, texte in P.items():
    with open(f"{nom}.txt", "w") as f:
        f.write(texte.strip() + "\n")
print(len(P) - 1, "prompts")
