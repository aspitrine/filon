# Filon

Jeu d'usine en 3D pour navigateur, écrit en [Blood](https://blood-lang.org) 0.0.26 et compilé en WebAssembly.

Pour jouer, ouvrez `dist/filon.html`. Pour reconstruire cette page après une modification :

```sh
./build.sh     # demande Blood, Node et wasm-ld (brew install lld)
./test.sh      # règles du jeu
```

Pour mesurer les usines de 76 et 3 900 bâtiments dans Chrome, installez Playwright hors du dépôt avec `npm i --prefix /tmp/filon-bench playwright-core`.
Lancez `NODE_PATH=/tmp/filon-bench/node_modules node bench/run.cjs` pour obtenir les médianes et 95es centiles en ms, les tailles en octets et les pertes d’instances (code de sortie 1 si une instance manque).

| Fichier | Contenu |
|---|---|
| `game/data.blood` | Objets, recettes, coûts, commandes, gisements : tout l'équilibrage |
| `game/world.blood` | État de la partie, convoyeurs, machines, courant |
| `game/inputs.blood` | Ingrédients des recettes, jusqu'à quatre : réserves des machines et établi |
| `game/stats.blood` | Production et consommation par minute, raison d'arrêt des machines ; hors sauvegarde |
| `game/signs.blood` | Signaux au-dessus des machines arrêtées |
| `game/build.blood` | Poser, tracer un convoyeur, démonter, régler, expédier |
| `game/story.blood` | La suite de l'histoire : expéditions, vols de la fusée, station, commandes sans fin et améliorations |
| `game/story_models.blood`, `game/story_tests.blood` | Modèles des minerais de biome, des machines et de la station ; leurs règles |
| `game/tempo.blood` | Vitesse réglable des machines : débit, courant, modules d'accélération |
| `game/setup.blood` | Pipette et réglages repris d'une machine à l'autre |
| `game/undo.blood` | Annulation des poses et des démontages |
| `game/zone.blood` | Zones rectangulaires : démonter en bloc, copier et reposer, plans |
| `game/logistics.blood` | Mouvement sur les convoyeurs, convoyeur rapide, coffre, répartiteur à filtre, remplacement sur place |
| `game/land.blood` | Île, biomes, végétation, épaves, cristaux |
| `game/cave.blood`, `game/cave_view.blood`, `game/cave_tests.blood` | Grottes, modèles, éclairage et tests |
| `game/player.blood` | Marche, glissade, propulseur, nage, gestes à la main |
| `game/drive.blood` | Buggy et bateau |
| `game/decor.blood`, `game/decor_view.blood` | Décoration et circulation : fondations ; règles, puis affichage et modèles |
| `game/transport.blood` | Repères de la carte, téléporteurs, ports et drones de fret |
| `game/transport_view.blood` | Modèles et affichage du transport |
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
| `web/sound.js` | Son, entièrement synthétisé : gestes, moteur, musique et ambiance de chaque biome |
| `web/main.js` | Lien avec le module Blood, sauvegarde |
| `web/gamepad.js` | Manettes : lecture, boutons affichés, navigation dans les menus |
| `web/pwa.js`, `web/sw.js`, `web/manifest.webmanifest` | Installation, mode hors ligne, mises à jour |
| `web/transport.js` | Repères sur la carte et la boussole, liste des téléporteurs, fiche des ports |

## iPad et hors ligne

`./build.sh` produit aussi `dist/pwa/`, la version installable. `./serve.sh` la sert sur `http://localhost:8080/` pour l'essayer. Pour l'héberger, servez le contenu de ce dossier en HTTPS, sans quoi ni l'installation ni le mode hors ligne ne marchent ; `Dockerfile` et `nginx.conf` le font derrière un proxy HTTPS. `dist/pwa/` doit être reconstruit avant l'image Docker, qui ne fait que le copier.

Sur iPad, ouvrez l'adresse dans Safari, puis Partager, « Sur l'écran d'accueil ». Le jeu se lance ensuite sans réseau. Quand une nouvelle version est en ligne, le menu principal propose la mise à jour. La sauvegarde reste sur l'appareil : passez par Exporter et Importer pour changer d'appareil.

## Commandes

| Touche | Action |
|---|---|
| ZQSD, Maj, Espace, C | Marcher, courir, sauter (maintenir : propulseur, après le palier 3), glisser ou plonger |
| E | Utiliser, entrer dans une grotte ou en sortir ; maintenir pour extraire ou fouiller ; sur un téléporteur ou un port, choisir la destination (chiffres 1 à 9) |
| A | Menu de construction ; 1 à 9 : barre rapide |
| Molette ou R | Tourner ; pendant un tracé de convoyeur, orienter la dernière case |
| T | Hauteur des convoyeurs, coffres et répartiteurs : sol, 1er étage, 2e étage |
| F | Démonter (maintenir le clic) ; dans un véhicule, le ranger |
| Clic molette | Pipette : reprend le bâtiment visé, son orientation, sa recette ou ses filtres |
| G, H | Copier les réglages de la machine visée, les coller sur une machine du même type (filtres compris, par rapport à son orientation) |
| N | Zone : choisir deux coins, puis F démonte tout ce qu'elle contient, G le copie |
| L | Plans : enregistrer la zone ou la copie sous un nom, la reposer, la renommer, la supprimer |
| H pendant une zone | Reposer la dernière copie ; molette ou R la tourne, clic pour poser |
| Ctrl+Z ou ⌘Z | Annuler les 20 dernières poses et démontages ; un tracé, une zone ou un démontage maintenu compte pour un |
| Tab, K, M, V | Inventaire, recettes et ingrédients, carte, drone |
| Carte ouverte | Cliquer ou toucher pose un repère ; le reprendre permet de le colorer, de le suivre ou de le supprimer. Au clavier : flèches (Maj pour aller vite), Entrée, Suppr |
| P | Production : objets par minute, produits et consommés ; machines arrêtées, et repère vers la plus proche |

Une zone prend les bâtiments dont la case centrale est dedans, à tous les étages, jamais la base (128 cases de côté et 400 bâtiments au plus). Sa copie garde les recettes et les réglages, pas le contenu. Elle se pose en entier ou pas du tout, contre son coût ; une foreuse qui ne tombe pas au centre d'un gisement est laissée de côté et signalée. En tactile, toucher place la copie et « Poser » la confirme.

16 repères au plus, sauvegardés avec la partie. La boussole montre celui que vous suivez, même hors champ, et les trois plus proches des autres.

Le téléporteur (palier 4, 10 MW en permanence) ne mène qu'à un autre téléporteur, à pied, depuis la plate-forme. Il ne répond pas quand moins de 90 % de la demande de courant est servie, ni si la plate-forme d'arrivée est encombrée. Chacun porte le nom de sa région et un numéro, qu'une copie ne reprend pas.

Les ports de fret se débloquent au palier 5. Construisez deux ports, puis ouvrez celui du départ et choisissez son arrivée dans la liste ou sur la carte. Branchez les convoyeurs qui apportent les objets au départ et un convoyeur sur la sortie de l’arrivée. Plusieurs départs peuvent desservir la même arrivée. Une arrivée ne peut pas expédier. La limite est de 64 ports.

Dans la fiche du départ, choisissez **1 à 4 drones**. Chaque port consomme 8 MW, plus 8 MW par drone supplémentaire au départ. Les drones chargent à tour de rôle dans la réserve commune de 90 objets. Chacun part avec 30 objets ou, après 12 s d’attente, avec ce qui est disponible. Un trajet prend 2,5 s plus une seconde par tranche de 36 m. Comptez aussi 3 s pour charger et 3 s pour décharger. À 300 m, un drone peut ainsi livrer environ 65 objets par minute. Si le courant manque, les vols ralentissent ou s’arrêtent.

Réduire la flotte laisse les drones en vol finir leur livraison puis rentrer. Si l’arrivée disparaît ou change, les drones rapportent leur cargaison. Couper la liaison ramène la flotte à un drone et les objets ressortent par la sortie. Démonter un port rend sa réserve et toutes ses cargaisons au stock de la base. Annuler repose le port vide avec sa liaison et un drone. Une copie (pipette, zone, plan) ne reprend ni la liaison ni le contenu.

Les plans restent dans le navigateur, communs à toutes les parties et hors de la sauvegarde.

Un coffre garde jusqu'à 200 objets d'un seul type : il les reçoit par trois côtés et les ressort par l'avant. Ouvrez-le pour tout prendre ; le démonter rend aussi son contenu.

Le convoyeur rapide, au palier 5, va deux fois plus vite, amélioration de l'épave comprise. Il se trace comme l'autre, et ses élévateurs et croisements ne ralentissent pas la ligne. Posé sur un convoyeur normal, il le remplace sur place : orientation et objets restent, et l'ancien est rendu.

La foreuse avancée, au palier 5 aussi, sort deux fois plus de minerai du même gisement et consomme 12 MW au lieu de 5. Posée sur une foreuse, elle la remplace : elle garde son orientation, et les matériaux de l'ancienne sont rendus.

Ouvrez une foreuse, une fonderie, un constructeur, une assembleuse ou une façonneuse avec **E** pour régler sa **vitesse**, de 1 à 250 %. La fiche montre le débit, le courant et les modules avant d'appliquer. Jusqu'à 100 %, le réglage est gratuit et fait baisser la consommation. Au-delà, il faut un **module d'accélération** par tranche de 50 % entamée, trois au plus, pris dans l'inventaire et rendus dès qu'on ralentit ou qu'on démonte. Le courant monte plus vite que le débit : une fonderie passe de 4 à 13,4 MW à 250 %. Un module demande 2 circuits et 1 stator, à l'assembleuse ou au terminal, après le palier 6.

La vitesse se copie avec la recette : G et H, pipette, zones et plans. Coller ou poser une copie prend les modules nécessaires, ou ne fait rien s'il en manque ; la pipette, elle, pose la machine à la vitesse que permettent les modules restants.

Ouvrez un répartiteur avec **E**. **Auto** distribue à tour de rôle entre les sorties libres, comme dans les anciennes parties. En mode **Souple** ou **Strict**, réglez les poids de gauche, tout droit et droite dans le sens d’arrivée de chaque objet, puis cliquez sur **Appliquer**. Par exemple, 0 / 1 / 3 ferme la gauche et envoie un objet sur quatre tout droit et trois à droite. En mode Souple, les sorties ouvertes récupèrent le surplus si une branche est bloquée. En mode Strict, l’objet attend que la sortie prévue se libère. Les poids se copient avec G et H, la pipette et les plans.

Le répartiteur à filtre reçoit par l'arrière. À gauche, devant et à droite, on choisit un objet, « tout le reste » ou « rien » ; un objet sans sortie attend et bloque la ligne. Pour tracer depuis l'une de ses sorties, tournez l'outil vers elle avant de cliquer dessus.

Chaque biome a son minerai, sur des gisements riches : quartz au désert (silice, verre, puis circuits avec du câble), pétrole au marais (plastique, carburant), bauxite en montagne (aluminium), résine en forêt géante (caoutchouc).

La centrale à carburant, au septième palier, donne 200 MW contre 75 à celle à charbon, et une unité de carburant y dure 8 s.

La façonneuse réunit jusqu'à quatre ingrédients (ordinateur, moteur de fusée). Tant qu'il lui manque quelque chose, elle garde le surplus des autres (999 au plus), pour qu'un convoyeur mélangé ne se bloque pas.

La sixième commande fait partir la fusée et ouvre la suite : les paliers 7 à 10 assemblent une station en orbite, un lancement par palier. La fusée revient se poser après 40 secondes, et la station grandit dans le ciel, visible depuis le sol. Une partie d'avant, déjà arrivée au sixième palier, reprend au septième.

Après le dixième palier, les commandes continuent sans fin : trois objets avancés, tirés du numéro de la commande, en quantités croissantes (jusqu'à vingt fois). Chacune vaut une amélioration, à choisir au terminal de la base : vitesse des machines, des convoyeurs ou des véhicules, rendement des foreuses, production et réserve d'énergie, propulseur. Une fois tout au maximum, les commandes restent ouvertes pour le score.

### Manette

Les manettes Xbox, PlayStation et Switch Pro sont reconnues ; l'aide affiche leurs propres boutons. Le jeu suit le dernier appareil utilisé : tactile, manette ou clavier. Noms Xbox ci-dessous, à lire selon la position du bouton :

| Bouton | Action |
|---|---|
| Stick gauche, stick droit | Marcher ou déplacer le drone, regarder (en vue drone : tourner et zoomer) |
| A, B, X, Y | Sauter (poser en vue drone), glisser ou annuler l'outil, utiliser (maintenir pour extraire), construire |
| RT, LT | Poser ou démonter (maintenir), annuler ou pipette ; en véhicule, accélérer et freiner |
| LB, RB | Changer d'outil, ou d'onglet dans les menus |
| Croix ↑ → ↓ ← | Hauteur, tourner, pipette (en véhicule : le ranger), défaire |
| LB + croix ↑ ↓ ← → | Zone, plans, copier les réglages, les coller |
| L3, R3 | Courir, vue drone |
| Vue, Menu | Carte, pause |

Sensibilité, zone morte et inversion verticale se règlent dans les réglages.

## Grottes

Cherchez les porches éclairés dans quatre régions. Au nord, les monts gelés abritent la grotte de glace. À l’est, le désert cache la cathédrale de sel. À l’ouest, les racines des arbres géants descendent dans la grotte de la forêt. Au sud, le marais recouvre une galerie inondée. À moins de 30 m, un point jaune apparaît sur la carte. À pied, appuyez sur E près du porche pour entrer. La lampe frontale s’allume automatiquement. Dans chaque salle, approchez des trois cristaux pour les ramasser, chacun fournit 3 MW de plus à la base.

Maintenez E près d’une géode violette pour récupérer 60 unités du minerai local (bauxite, quartz, résine ou pétrole) ou près d’une foreuse abandonnée pour en tirer 12 circuits. Ces réserves ne se renouvellent pas. Chaque salle abrite aussi un filon bleu de **cobalt** exploitable à volonté (2 minerais par extraction), exclusif aux grottes : fondu en lingot puis assemblé en **cellule au cobalt**, il alimente une centrale à charbon (25 s) ou à carburant (24 s) bien plus longtemps que son combustible habituel. Aucune commande ne demande de visiter une grotte.

Dans la galerie inondée, la rive descend en pente douce. Plongez avec C pour atteindre les cristaux et les réserves du fond. Remontez avec Espace. À bout de souffle, vous regagnez la base avec vos trouvailles.

Sous terre, la boussole indique le porche de sortie à l’ouest. Appuyez sur E pour remonter. L’usine continue de tourner et la partie reprend sur place après sauvegarde. La carte, la construction, le drone, les véhicules et les téléporteurs restent à la surface.

## Jour et nuit

Un jour dure vingt minutes de jeu, dont un peu plus de cinq de nuit. Les panneaux solaires ne produisent rien la nuit ; des batteries, des éoliennes ou une centrale prennent le relais. L'heure s'affiche sous la boussole. Le réglage « Jour et nuit : toujours le jour » ne change que l'image.

Les lampes (palier 1, deux plaques et deux tiges) s'allument seules à la tombée du jour et ne consomment qu'alors. Le buggy et le bateau allument leurs phares quand on les conduit de nuit. L'image ne reçoit que la lumière des seize lampes les plus proches ; les autres gardent leur verre allumé.

## Météo

Il pleut parfois sur le marais, il neige sur les montagnes et le sable se lève dans le désert. Chaque biome a ses épisodes, réglés sur l'heure de jeu : un par tranche de cinq minutes, d'une à deux minutes et demie, qui s'installe en douceur. Sous le mauvais temps, un panneau solaire donne jusqu'à moitié moins et une éolienne jusqu'à un tiers de plus. Le réglage « mouvements réduits » du système montre moins de particules, et plus lentes.

## Décoration et circulation

Le menu de construction (A) les réunit sous « Décoration ».

- **Fondation** (palier 2, 1 béton la dalle) : choisir deux coins, ou glisser, pour daller un rectangle de 32 cases de côté au plus. Les bâtiments se posent dessus. Les gisements, l'eau et les pentes restent nus. F sur une dalle nue l'enlève, et la pipette la reprend. Les fondations ne comptent pas dans la limite de 4 000 bâtiments, et les zones et les plans les emportent.
- **Passerelle** (palier 1, une plaque et une tige la case) : un plancher au premier ou au deuxième étage, choisi avec la touche de hauteur. Au premier, elle passe au-dessus des convoyeurs ; au deuxième, au-dessus des machines. Les garde-corps se posent seuls sur les bords sans voisin ; on les franchit d'un saut.
- **Escalier** (palier 1, deux plaques et deux tiges la marche) : monte d'un étage dans le sens de l'outil. Une, deux ou trois marches à la file forment une même volée, de plus en plus douce. Les véhicules s'y arrêtent.
- **Mur** (palier 2, 2 bétons la case) : se raccorde à ses voisins, droit, en angle, en T ou en croix ; isolé, il se tourne comme une machine. Il arrête le marcheur et les véhicules, et une passerelle du premier étage peut passer au-dessus.
- **Panneau** (palier 1, deux plaques et une tige) : affiche des deux côtés l'objet choisi en l'ouvrant (E). La pipette, G / H, les zones et les plans reprennent ce choix.

## Réglages et sauvegarde

« Réglages », au menu principal et sur l'écran de pause, règle le volume (général, musique et ambiance), la sensibilité de la souris, le champ de vision, le cycle du jour et les touches ci-dessus (sauf Échap, les chiffres et la souris). Ces réglages restent dans le navigateur, hors de la partie.

Le jeu affiche 60 images par seconde environ, pour ménager la carte graphique. Le bouton « Images » des réglages permet de suivre le rythme de l'écran (120 Hz par exemple). En pause, rien n'est redessiné.

« Exporter », sur l'écran de pause, écrit la partie dans un fichier `.filon` ; « Importer », au menu principal, la reprend, sur ce navigateur ou un autre.

La page lit dans Blood la place des blocs de l'image (`g_layout`) et la taille des tables (`g_tables`). Ajouter un modèle, un objet, une recette ou un bâtiment ne demande donc pas d'y recopier de nombres ; les noms et les textes restent dans `web/ui.js`. Les capacités (48 objets, 40 bâtiments ou outils, 48 recettes) sont dans `game/data.blood`.

La sauvegarde est une copie de la mémoire de la partie. Si vous changez la structure `World`, augmentez `VERSION` dans `game/world.blood` et ajoutez une conversion dans `game/migrate.blood`, sinon les parties existantes seront ignorées.
