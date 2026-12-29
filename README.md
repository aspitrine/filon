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
| `game/build.blood` | Poser, tracer un convoyeur, démonter, régler, expédier |
| `game/setup.blood` | Pipette et réglages repris d'une machine à l'autre |
| `game/undo.blood` | Annulation des poses et des démontages |
| `game/land.blood` | Île, biomes, végétation, épaves, cristaux |
| `game/player.blood` | Marche, glissade, propulseur, nage, gestes à la main |
| `game/drive.blood` | Buggy et bateau |
| `game/scene.blood` | Visée, caméra, objets à afficher |
| `game/shapes.blood` | Formes de base : pavés biseautés, tuyaux, coques, rochers, feuillage |
| `game/models.blood`, `game/nature.blood` | Machines, objets et véhicules ; plantes et animaux |
| `game/texture.blood` | Textures calculées au démarrage |
| `game/migrate.blood` | Conversion des anciennes sauvegardes |
| `web/render.js` | WebGL 2 : tri de ce qui est visible, matières, ombres, ciel, eau |
| `web/ui.js` | Interface, clavier, souris, tactile |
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

Le jeu affiche 60 images par seconde environ, pour ménager la carte graphique. Le bouton « Images » de l'écran de pause permet de suivre le rythme de l'écran (120 Hz par exemple). En pause, rien n'est redessiné.

La sauvegarde est une copie de la mémoire de la partie. Si vous changez la structure `World`, augmentez `VERSION` dans `game/world.blood` et ajoutez une conversion dans `game/migrate.blood`, sinon les parties existantes seront ignorées.
