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
| `game/land.blood` | Île, biomes, végétation, épaves, cristaux |
| `game/player.blood` | Marche, glissade, propulseur, nage, gestes à la main |
| `game/drive.blood` | Buggy et bateau |
| `game/power.blood` | Panneaux solaires, éoliennes et batteries : rendement du lieu, pose en altitude, réserve |
| `game/sky.blood` | Heure du jour, course du soleil et de la lune, lumière du jour |
| `game/atmosphere.blood` | Couleurs du ciel et de la lumière selon l'heure, pour les shaders |
| `game/lights.blood` | Lampes à poser, phares, choix des lumières les plus proches |
| `game/weather.blood` | Météo par biome : épisodes, voile du ciel, effet sur l'énergie |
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
| Ctrl+Z ou ⌘Z | Annuler les 20 dernières poses et démontages ; un tracé ou un démontage maintenu compte pour un |
| Tab, M, V | Inventaire, carte, drone |
| P | Production : objets par minute, produits et consommés ; machines arrêtées, et repère vers la plus proche |

## Jour et nuit

Un jour dure vingt minutes de jeu, dont un peu plus de cinq de nuit. Les panneaux solaires ne produisent rien la nuit ; des batteries, des éoliennes ou une centrale prennent le relais. L'heure s'affiche sous la boussole. Le réglage « Jour et nuit : toujours le jour » ne change que l'image.

Les lampes (palier 1, deux plaques et deux tiges) s'allument seules à la tombée du jour et ne consomment qu'alors. Le buggy et le bateau allument leurs phares quand on les conduit de nuit. L'image ne reçoit que la lumière des seize lampes les plus proches ; les autres gardent leur verre allumé.

## Météo

Il pleut parfois sur le marais, il neige sur les montagnes et le sable se lève dans le désert. Chaque biome a ses épisodes, réglés sur l'heure de jeu : un par tranche de cinq minutes, d'une à deux minutes et demie, qui s'installe en douceur. Sous le mauvais temps, un panneau solaire donne jusqu'à moitié moins et une éolienne jusqu'à un tiers de plus. Le réglage « mouvements réduits » du système montre moins de particules, et plus lentes.

« Réglages », au menu principal et sur l'écran de pause, règle le volume, la sensibilité de la souris, le champ de vision, le cycle du jour et les touches ci-dessus (sauf Échap, les chiffres et la souris). Ces réglages restent dans le navigateur, hors de la partie.

Le jeu affiche 60 images par seconde environ, pour ménager la carte graphique. Le bouton « Images » des réglages permet de suivre le rythme de l'écran (120 Hz par exemple). En pause, rien n'est redessiné.

« Exporter », sur l'écran de pause, écrit la partie dans un fichier `.filon` ; « Importer », au menu principal, la reprend, sur ce navigateur ou un autre.

La page lit dans Blood la place des blocs de l'image (`g_layout`) et la taille des tables (`g_tables`). Ajouter un modèle, un objet, une recette ou un bâtiment ne demande donc pas d'y recopier de nombres ; les noms et les textes restent dans `web/ui.js`. Les capacités (48 objets, 40 bâtiments ou outils, 48 recettes) sont dans `game/data.blood`.

La sauvegarde est une copie de la mémoire de la partie. Si vous changez la structure `World`, augmentez `VERSION` dans `game/world.blood` et ajoutez une conversion dans `game/migrate.blood`, sinon les parties existantes seront ignorées.
