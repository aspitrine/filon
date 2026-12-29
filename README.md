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
| `game/transport.blood` | Repères de la carte, téléporteurs, ports et drones de fret |
| `game/transport_view.blood` | Modèles et affichage du transport |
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
| `web/transport.js` | Repères sur la carte et la boussole, liste des téléporteurs, fiche des ports |
| `web/main.js` | Lien avec le module Blood, son, sauvegarde |

## Commandes

| Touche | Action |
|---|---|
| ZQSD, Maj, Espace, C | Marcher, courir, sauter (maintenir : propulseur, après le palier 3), glisser ou plonger |
| E | Utiliser ; maintenir pour extraire ou fouiller ; sur un téléporteur ou un port, choisir la destination (chiffres 1 à 9) |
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
| Carte ouverte | Cliquer ou toucher pose un repère ; le reprendre permet de le colorer, de le suivre ou de le supprimer. Au clavier : flèches (Maj pour aller vite), Entrée, Suppr |
| P | Production : objets par minute, produits et consommés ; machines arrêtées, et repère vers la plus proche |

Une zone prend les bâtiments dont la case centrale est dedans, à tous les étages, jamais la base (128 cases de côté et 400 bâtiments au plus). Sa copie garde les recettes et les réglages, pas le contenu. Elle se pose en entier ou pas du tout, contre son coût ; une foreuse qui ne tombe pas au centre d'un gisement est laissée de côté et signalée. En tactile, toucher place la copie et « Poser » la confirme.

16 repères au plus, sauvegardés avec la partie. La boussole montre celui que vous suivez, même hors champ, et les trois plus proches des autres.

Le téléporteur (palier 4, 10 MW en permanence) ne mène qu'à un autre téléporteur, à pied, depuis la plate-forme. Il ne répond pas quand moins de 90 % de la demande de courant est servie, ni si la plate-forme d'arrivée est encombrée. Chacun porte le nom de sa région et un numéro, qu'une copie ne reprend pas.

Les ports de fret (palier 5, 8 MW chacun, 64 au plus) vont par deux ou plus : un port relié à un autre est un départ, que des convoyeurs remplissent de tous objets (90 au plus) ; son drone en porte 30 à la fois vers l'arrivée, qui les ressort par sa sortie. La destination se choisit dans la fiche du port ou sur la carte, qui trace les liaisons. Plusieurs départs peuvent viser la même arrivée ; une arrivée n'expédie pas. Un drone part plein, ou avec ce qu'il a après 12 s d'attente. Le vol dure 2,5 s plus une seconde tous les 24 m : environ 50 objets par minute à 300 m, moins qu'un convoyeur (180) à toute distance. Sans courant, il ralentit ou s'arrête en l'air.

Rien ne se perd ni ne se crée en route. La liaison tient à la case de l'arrivée : si l'arrivée disparaît ou si la liaison change en vol, le drone rentre avec sa cargaison et la garde à bord jusqu'à pouvoir repartir (liaison coupée : elle rejoint la réserve et ressort par la sortie). Démonter un port rend au stock de la base ce qu'il contient, et pour un départ ce que porte son drone ; annuler repose le port et sa liaison, vides. Une copie (pipette, zone, plan) n'a ni liaison ni contenu.

Les plans restent dans le navigateur, communs à toutes les parties et hors de la sauvegarde.

« Réglages », au menu principal et sur l'écran de pause, règle le volume, la sensibilité de la souris, le champ de vision et les touches ci-dessus (sauf Échap, les chiffres et la souris). Ces réglages restent dans le navigateur, hors de la partie.

Le jeu affiche 60 images par seconde environ, pour ménager la carte graphique. Le bouton « Images » des réglages permet de suivre le rythme de l'écran (120 Hz par exemple). En pause, rien n'est redessiné.

« Exporter », sur l'écran de pause, écrit la partie dans un fichier `.filon` ; « Importer », au menu principal, la reprend, sur ce navigateur ou un autre.

La page lit dans Blood la place des blocs de l'image (`g_layout`) et la taille des tables (`g_tables`). Ajouter un modèle, un objet, une recette ou un bâtiment ne demande donc pas d'y recopier de nombres ; les noms et les textes restent dans `web/ui.js`. Les capacités (48 objets, 40 bâtiments ou outils, 48 recettes) sont dans `game/data.blood`.

La sauvegarde est une copie de la mémoire de la partie. Si vous changez la structure `World`, augmentez `VERSION` dans `game/world.blood` et ajoutez une conversion dans `game/migrate.blood`, sinon les parties existantes seront ignorées.
