# Filon

Jeu d'usine en 3D pour navigateur, écrit en [Blood](https://blood-lang.org) 0.0.26 et compilé en WebAssembly.

Pour jouer, ouvrez `dist/filon.html`. Pour reconstruire cette page après une modification :

```sh
./build.sh     # demande Blood, Node et wasm-ld (brew install lld)
./test.sh      # règles du jeu
```

| Fichier | Contenu |
|---|---|
| `game/data.blood` | Objets, recettes, coûts, commandes, gisements : tout l'équilibrage |
| `game/world.blood` | État de la partie, convoyeurs, machines, courant |
| `game/inputs.blood` | Ingrédients des recettes, jusqu'à quatre : réserves des machines et établi |
| `game/stats.blood` | Production et consommation par minute, raison d'arrêt des machines ; hors sauvegarde |
| `game/signs.blood` | Signaux au-dessus des machines arrêtées |
| `game/build.blood` | Poser, tracer un convoyeur, démonter, régler, expédier |
| `game/setup.blood` | Pipette et réglages repris d'une machine à l'autre |
| `game/undo.blood` | Annulation des poses et des démontages |
| `game/zone.blood` | Zones rectangulaires : démonter en bloc, copier et reposer, plans |
| `game/land.blood` | Île, biomes, végétation, épaves, cristaux |
| `game/player.blood` | Marche, glissade, propulseur, nage, gestes à la main |
| `game/drive.blood` | Buggy et bateau |
| `game/decor.blood`, `game/decor_view.blood` | Décoration et circulation : fondations ; règles, puis affichage et modèles |
| `game/power.blood` | Panneaux solaires, éoliennes et batteries : rendement du lieu, pose en altitude, réserve |
| `game/sky.blood` | Lumière du jour (fixe pour l'instant) |
| `game/scene.blood` | Visée, caméra, objets à afficher |
| `game/shapes.blood` | Formes de base : pavés biseautés, tuyaux, coques, rochers, feuillage |
| `game/models.blood`, `game/nature.blood` | Machines, objets et véhicules ; plantes et animaux |
| `game/texture.blood` | Textures calculées au démarrage |
| `game/migrate.blood` | Conversion des anciennes sauvegardes |
| `web/render.js` | WebGL 2 : tri de ce qui est visible, matières, ombres, ciel, eau |
| `web/ui.js` | Interface, clavier, souris, tactile |
| `web/settings.js` | Réglages : volume, souris, champ de vision, touches |
| `web/main.js` | Lien avec le module Blood, son, sauvegarde |

## Commandes

| Touche | Action |
|---|---|
| ZQSD, Maj, Espace, C | Marcher, courir, sauter (maintenir : propulseur, après le palier 3), glisser ou plonger |
| E | Utiliser ; maintenir pour extraire ou fouiller |
| A | Menu de construction ; 1 à 9 : barre rapide |
| Molette ou R | Tourner ; pendant un tracé de convoyeur, orienter la dernière case |
| T | Hauteur d'un convoyeur : sol, 1er étage, 2e étage |
| F | Démonter (maintenir le clic) ; dans un véhicule, le ranger |
| Clic molette | Pipette : reprend le bâtiment visé, son orientation et sa recette |
| G, H | Copier les réglages de la machine visée, les coller sur une machine du même type |
| N | Zone : choisir deux coins, puis F démonte tout ce qu'elle contient, G le copie |
| L | Plans : enregistrer la zone ou la copie sous un nom, la reposer, la renommer, la supprimer |
| H pendant une zone | Reposer la dernière copie ; molette ou R la tourne, clic pour poser |
| Ctrl+Z ou ⌘Z | Annuler les 20 dernières poses et démontages ; un tracé, une zone ou un démontage maintenu compte pour un |
| Tab, M, V | Inventaire, carte, drone |
| P | Production : objets par minute, produits et consommés ; machines arrêtées, et repère vers la plus proche |

Une zone prend les bâtiments dont la case centrale est dedans, à tous les étages, jamais la base (128 cases de côté et 400 bâtiments au plus). Sa copie garde les recettes et les réglages, pas le contenu. Elle se pose en entier ou pas du tout, contre son coût ; une foreuse qui ne tombe pas au centre d'un gisement est laissée de côté et signalée. En tactile, toucher place la copie et « Poser » la confirme.

Les plans restent dans le navigateur, communs à toutes les parties et hors de la sauvegarde.

## Décoration et circulation

Le menu de construction (A) les réunit sous « Décoration ».

- **Fondation** (palier 2, 1 béton la dalle) : choisir deux coins, ou glisser, pour daller un rectangle de 32 cases de côté au plus. Les bâtiments se posent dessus. Les gisements, l'eau et les pentes restent nus. F sur une dalle nue l'enlève, et la pipette la reprend. Les fondations ne comptent pas dans la limite de 4 000 bâtiments, et les zones et les plans les emportent.
- **Passerelle** (palier 1, une plaque et une tige la case) : un plancher au premier ou au deuxième étage, choisi avec la touche de hauteur. Au premier, elle passe au-dessus des convoyeurs ; au deuxième, au-dessus des machines. Les garde-corps se posent seuls sur les bords sans voisin ; on les franchit d'un saut.
- **Escalier** (palier 1, deux plaques et deux tiges la marche) : monte d'un étage dans le sens de l'outil. Une, deux ou trois marches à la file forment une même volée, de plus en plus douce. Les véhicules s'y arrêtent.
- **Mur** (palier 2, 2 bétons la case) : se raccorde à ses voisins, droit, en angle, en T ou en croix ; isolé, il se tourne comme une machine. Il arrête le marcheur et les véhicules, et une passerelle du premier étage peut passer au-dessus.
- **Panneau** (palier 1, deux plaques et une tige) : affiche des deux côtés l'objet choisi en l'ouvrant (E). La pipette, C / V, les zones et les plans reprennent ce choix.

« Réglages », au menu principal et sur l'écran de pause, règle le volume, la sensibilité de la souris, le champ de vision et les touches ci-dessus (sauf Échap, les chiffres et la souris). Ces réglages restent dans le navigateur, hors de la partie.

Le jeu affiche 60 images par seconde environ, pour ménager la carte graphique. Le bouton « Images » des réglages permet de suivre le rythme de l'écran (120 Hz par exemple). En pause, rien n'est redessiné.

« Exporter », sur l'écran de pause, écrit la partie dans un fichier `.filon` ; « Importer », au menu principal, la reprend, sur ce navigateur ou un autre.

La page lit dans Blood la place des blocs de l'image (`g_layout`) et la taille des tables (`g_tables`). Ajouter un modèle, un objet, une recette ou un bâtiment ne demande donc pas d'y recopier de nombres ; les noms et les textes restent dans `web/ui.js`. Les capacités (48 objets, 40 bâtiments ou outils, 48 recettes) sont dans `game/data.blood`.

La sauvegarde est une copie de la mémoire de la partie. Si vous changez la structure `World`, augmentez `VERSION` dans `game/world.blood` et ajoutez une conversion dans `game/migrate.blood`, sinon les parties existantes seront ignorées.
