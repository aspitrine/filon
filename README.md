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
| `game/build.blood` | Poser, tracer un convoyeur, démonter, régler, expédier |
| `game/logistics.blood` | Mouvement sur les convoyeurs, convoyeur rapide, coffre, répartiteur à filtre, remplacement sur place |
| `game/land.blood` | Île, biomes, végétation, épaves, cristaux |
| `game/player.blood` | Marche, glissade, propulseur, nage, gestes à la main |
| `game/drive.blood` | Buggy et bateau |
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
| Tab, M, V | Inventaire, carte, drone |

Un coffre garde jusqu'à 200 objets d'un seul type : il les reçoit par trois côtés et les ressort par l'avant. Ouvrez-le pour tout prendre ; le démonter rend aussi son contenu.

Le convoyeur rapide, au palier 5, va deux fois plus vite, amélioration de l'épave comprise. Il se trace comme l'autre, et ses élévateurs et croisements ne ralentissent pas la ligne. Posé sur un convoyeur normal, il le remplace sur place : orientation et objets restent, et l'ancien est rendu.

La foreuse avancée, au palier 5 aussi, sort deux fois plus de minerai du même gisement et consomme 12 MW au lieu de 5. Posée sur une foreuse, elle la remplace : elle garde son orientation, et les matériaux de l'ancienne sont rendus.

Le répartiteur à filtre reçoit par l'arrière. À gauche, devant et à droite, on choisit un objet, « tout le reste » ou « rien » ; un objet sans sortie attend et bloque la ligne. Pour tracer depuis l'une de ses sorties, tournez l'outil vers elle avant de cliquer dessus.

« Réglages », au menu principal et sur l'écran de pause, règle le volume, la sensibilité de la souris, le champ de vision et les touches ci-dessus (sauf Échap, les chiffres et la souris). Ces réglages restent dans le navigateur, hors de la partie.

Le jeu affiche 60 images par seconde environ, pour ménager la carte graphique. Le bouton « Images » des réglages permet de suivre le rythme de l'écran (120 Hz par exemple). En pause, rien n'est redessiné.

« Exporter », sur l'écran de pause, écrit la partie dans un fichier `.filon` ; « Importer », au menu principal, la reprend, sur ce navigateur ou un autre.

La page lit dans Blood la place des blocs de l'image (`g_layout`) et la taille des tables (`g_tables`). Ajouter un modèle, un objet, une recette ou un bâtiment ne demande donc pas d'y recopier de nombres ; les noms et les textes restent dans `web/ui.js`. Les capacités (48 objets, 40 bâtiments ou outils, 48 recettes) sont dans `game/data.blood`.

La sauvegarde est une copie de la mémoire de la partie. Si vous changez la structure `World`, augmentez `VERSION` dans `game/world.blood` et ajoutez une conversion dans `game/migrate.blood`, sinon les parties existantes seront ignorées.
